import re


SPECIALIST_REASON = "This HR matter needs confidential review by an HR specialist."

SENSITIVE_INTENTS = {
    "payroll_and_compensation",
    "workplace_relations",
}

# Typos are only tolerated in words at least this long; shorter words differ by one
# letter too easily (for example "fired" and "hired").
_MIN_TYPO_LENGTH = 7


def _word(stem: str, *forms: str, prefix: bool = True) -> tuple[str, frozenset[str], bool]:
    """A keyword word: a token matches when it starts with ``stem`` (covering inflections
    such as terminate/terminated/termination), equals a listed form, or is one typo away
    from a listed form. ``prefix=False`` requires an exact match for short, common words."""
    return stem, frozenset(forms) | {stem}, prefix


# Each term is a sequence of words that must appear consecutively in the query.
ESCALATION_TERMS = (
    (_word("harass", "harassed", "harassing", "harassment", "harasser"),),
    (_word("bully", "bullied", "bullies", "bullying"),),
    (_word("discriminat", "discriminate", "discriminated", "discriminating", "discrimination", "discriminatory"),),
    (_word("retaliat", "retaliate", "retaliated", "retaliating", "retaliation", "retaliatory"),),
    (_word("terminat", "terminate", "terminated", "terminating", "termination"),),
    (_word("fired", prefix=False),),
    (_word("dismiss", "dismissed", "dismissal"),),
    (_word("layoff", "layoffs"),),
    (_word("laid", prefix=False), _word("off", prefix=False)),
    (_word("workplace"), _word("violen", "violence", "violent")),
    (_word("safety"), _word("incident", "incidents")),
    (_word("medical"), _word("condition", "conditions")),
    (_word("disabilit", "disability", "disabilities"), _word("accommodat", "accommodate", "accommodation", "accommodations")),
    (_word("legal"), _word("claim", "claims")),
    (_word("payroll"), _word("error", "errors")),
    (_word("salary", "salaries"), _word("is", prefix=False), _word("wrong", prefix=False)),
)


def _edit_distance(a: str, b: str) -> int:
    """Insertions, deletions, substitutions and adjacent swaps needed to turn a into b."""
    previous2: list[int] = []
    previous = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        current = [i] + [0] * len(b)
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            current[j] = min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                current[j] = min(current[j], previous2[j - 2] + 1)
        previous2, previous = previous, current
    return previous[-1]


def _allowed_typos(form: str) -> int:
    # Long words tolerate two typos; they rarely collide with unrelated words.
    if len(form) >= 12:
        return 2
    return 1 if len(form) >= _MIN_TYPO_LENGTH else 0


def _token_matches(token: str, word: tuple[str, frozenset[str], bool]) -> bool:
    stem, forms, prefix = word
    if token in forms or (prefix and token.startswith(stem)):
        return True
    # A prefix stem such as "terminat" is a fragment, not a word, so it is not used for
    # typo matching; otherwise "terminal" would match it.
    typo_forms = forms - {stem} if prefix else forms
    for form in typo_forms:
        allowed = _allowed_typos(form)
        if allowed and abs(len(token) - len(form)) <= allowed and _edit_distance(token, form) <= allowed:
            return True
    return False


def find_escalation_term(employee_query: str) -> str | None:
    """Return the matched query text for the first sensitive term, or None."""
    tokens = re.findall(r"[a-z]+", employee_query.casefold())
    for term in ESCALATION_TERMS:
        size = len(term)
        for start in range(len(tokens) - size + 1):
            window = tokens[start:start + size]
            if all(_token_matches(token, word) for token, word in zip(window, term)):
                return " ".join(window)
    return None


CONTACT_HR_MESSAGE = "Please contact HR or Admin Team"
ADMIN_DATA_UNAVAILABLE_MESSAGE = "Data not available. Please contact Admin."


def decide_escalation(
        intent: str | dict,
        employee_query: str,
):
    if isinstance(intent, dict):
        intent = intent.get("intent", "")

    if str(intent).casefold() in SENSITIVE_INTENTS or find_escalation_term(employee_query):
        return {
            "decision": "ESCALATE",
            "reason": SPECIALIST_REASON,
        }

    return {
        "decision": "HANDLE_AUTOMATICALLY",
        "reason": "No sensitive HR topic requiring immediate specialist review was detected.",
    }
