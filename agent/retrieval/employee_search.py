import argparse
import csv
import json
import logging
import re
from functools import lru_cache
from pathlib import Path

import pandas as pd


logger = logging.getLogger(__name__)
ROOT_DIR = Path(__file__).resolve().parents[2]
RAW_DATA_DIR = ROOT_DIR / "data" / "raw" / "Employee_Dataset" / "AssistIQ_20K_Employee_Dataset"
PROCESSED_DIR = ROOT_DIR / "data" / "processed"
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
EMBEDDING_DIMENSION = 384
EMBEDDING_BATCH_SIZE = 256
UPSERT_SQL = """
INSERT INTO employee_profiles (employee_code, profile, document, embedding)
VALUES (%s, %s::jsonb, %s, %s)
ON CONFLICT (employee_code) DO UPDATE SET
    profile = EXCLUDED.profile,
    document = EXCLUDED.document,
    embedding = EXCLUDED.embedding,
    updated_at = NOW()
"""

ORG_COLUMNS = [
    "L1_business_unit",
    "L2_service_line",
    "L3_sub_service_line",
    "L4_functional_area",
]


def _require_columns(frame: pd.DataFrame, filename: str, columns: list[str]) -> None:
    missing = sorted(set(columns) - set(frame.columns))
    if missing:
        raise ValueError(f"{filename} is missing required columns: {', '.join(missing)}")


def _require_references(values: pd.Series, valid_values: set[str], relationship: str) -> None:
    references = values.dropna().astype(str).str.strip()
    references = references[references.ne("")]
    unmatched = sorted(set(references) - valid_values)
    if unmatched:
        raise ValueError(f"{relationship} has {len(unmatched)} unmatched reference(s)")


def _group_descriptions(frame: pd.DataFrame, key: str, formatter) -> dict[str, str]:
    grouped: dict[str, list[str]] = {}
    for row in frame.to_dict("records"):
        description = formatter(row)
        if description:
            grouped.setdefault(str(row[key]), []).append(description)
    return {employee_code: "; ".join(items) for employee_code, items in grouped.items()}


def _format_skill(row: dict) -> str:
    skill = str(row.get("skill_name", "")).strip()
    if not skill:
        return ""
    details = []
    proficiency = str(row.get("proficiency", "")).strip()
    experience = str(row.get("experience_years", "")).strip()
    if proficiency:
        details.append(proficiency)
    if experience:
        details.append(f"{experience} years")
    suffix = f" ({', '.join(details)})" if details else ""
    return f"{skill}{suffix}"


def _format_project(row: dict) -> str:
    project = str(row.get("project_name", "")).strip()
    if not project:
        return ""
    details = []
    allocation = str(row.get("allocation_percentage", "")).strip()
    status = str(row.get("allocation_status", "")).strip()
    if allocation:
        details.append(f"{allocation}% allocation")
    if status:
        details.append(status)
    suffix = f" ({', '.join(details)})" if details else ""
    return f"{project}{suffix}"


def _profile_document(row: dict) -> str:
    fields = [
        ("Designation", row.get("designation")),
        ("Grade", row.get("grade")),
        ("Primary skill", row.get("primary_skill")),
        ("Skills", row.get("skill_details")),
        ("Experience", f"{row.get('total_experience_years')} years"),
        ("Department", row.get("department")),
        ("Functional area", row.get("functional_area")),
        ("Business unit", row.get("L1_business_unit")),
        ("Service line", row.get("L2_service_line")),
        ("Sub-service line", row.get("L3_sub_service_line")),
        ("Org function", row.get("L4_functional_area")),
        ("Location", f"{row.get('location')}, {row.get('country')}"),
        ("Employment type", row.get("employment_type")),
        ("Employment status", row.get("employment_status")),
        ("Manager", "yes" if row.get("is_manager") else "no"),
        ("Projects", row.get("project_details")),
    ]
    parts = [f"Employee profile for code {row.get('employee_code')}."]
    parts.extend(f"{label}: {value}." for label, value in fields if pd.notna(value) and str(value).strip())
    return " ".join(parts)


def prepare_employee_profiles(data_dir: Path = RAW_DATA_DIR) -> pd.DataFrame:
    data_dir = Path(data_dir)
    filenames = {
        "employees": "employee_master_20000.csv",
        "skills": "employee_skills.csv",
        "allocations": "employee_project_allocations.csv",
        "managers": "manager_directory.csv",
        "hierarchy": "organization_hierarchy.csv",
        "designations": "designation_master.csv",
        "locations": "location_master.csv",
    }
    tables = {name: pd.read_csv(data_dir / filename) for name, filename in filenames.items()}

    _require_columns(tables["employees"], filenames["employees"], [
        "employee_code", "employee_name", "designation", "grade", "date_of_joining", "employment_type",
        "employment_status", "country", "location", *ORG_COLUMNS, "department",
        "functional_area", "primary_skill", "total_experience_years", "reporting_manager_code",
        "resource_manager_code", "functional_manager_code",
    ])
    _require_columns(tables["skills"], filenames["skills"], [
        "employee_code", "skill_name", "proficiency", "experience_years",
    ])
    _require_columns(tables["allocations"], filenames["allocations"], [
        "employee_code", "project_name", "allocation_percentage", "allocation_status",
    ])
    _require_columns(tables["managers"], filenames["managers"], ["employee_code"])
    _require_columns(tables["hierarchy"], filenames["hierarchy"], ORG_COLUMNS)
    _require_columns(tables["designations"], filenames["designations"], [
        "designation", "grade", "job_level_order",
    ])
    _require_columns(tables["locations"], filenames["locations"], ["country", "city"])

    employees = tables["employees"].copy()
    employee_codes = employees["employee_code"].dropna().astype(str).str.strip()
    if employee_codes.eq("").any() or employee_codes.duplicated().any():
        raise ValueError("employee_master_20000.csv must have unique, non-empty employee_code values")
    valid_employee_codes = set(employee_codes)

    _require_references(tables["skills"]["employee_code"], valid_employee_codes, "employee_skills.employee_code")
    _require_references(
        tables["allocations"]["employee_code"], valid_employee_codes,
        "employee_project_allocations.employee_code",
    )

    manager_codes = set(tables["managers"]["employee_code"].dropna().astype(str).str.strip())
    _require_references(tables["managers"]["employee_code"], valid_employee_codes, "manager_directory.employee_code")
    for column in ("reporting_manager_code", "resource_manager_code", "functional_manager_code"):
        _require_references(employees[column], manager_codes, f"employee_master_20000.{column}")

    hierarchy_keys = set(
        tables["hierarchy"][ORG_COLUMNS].fillna("").astype(str).itertuples(index=False, name=None)
    )
    employee_hierarchies = employees[ORG_COLUMNS].fillna("").astype(str).itertuples(index=False, name=None)
    if any(hierarchy not in hierarchy_keys for hierarchy in employee_hierarchies):
        raise ValueError("employee_master_20000.csv contains organization tuples absent from organization_hierarchy.csv")

    designation_table = tables["designations"].drop_duplicates(["designation", "grade"])
    profiles = employees.merge(
        designation_table[["designation", "grade", "job_level_order"]],
        on=["designation", "grade"],
        how="left",
        validate="many_to_one",
        indicator="_designation_match",
    )
    if profiles["_designation_match"].ne("both").any():
        raise ValueError("employee_master_20000.csv contains designation/grade pairs absent from designation_master.csv")
    profiles = profiles.drop(columns="_designation_match")

    location_table = tables["locations"].drop_duplicates(["country", "city"]).rename(columns={"city": "location"})
    profiles = profiles.merge(
        location_table.assign(_location_match=True),
        on=["country", "location"],
        how="left",
        validate="many_to_one",
    )
    if profiles["_location_match"].isna().any():
        raise ValueError("employee_master_20000.csv contains country/location pairs absent from location_master.csv")
    profiles = profiles.drop(columns="_location_match")

    skills_by_employee = _group_descriptions(tables["skills"], "employee_code", _format_skill)
    projects_by_employee = _group_descriptions(tables["allocations"], "employee_code", _format_project)
    profiles["skill_details"] = profiles["employee_code"].astype(str).map(skills_by_employee).fillna("")
    profiles["project_details"] = profiles["employee_code"].astype(str).map(projects_by_employee).fillna("")
    profiles["is_manager"] = profiles["employee_code"].astype(str).isin(manager_codes)
    manager_names = employees.set_index("employee_code")["employee_name"].to_dict()
    for manager_type in ("reporting", "resource", "functional"):
        manager_code = f"{manager_type}_manager_code"
        profiles[f"{manager_type}_manager_name"] = profiles[manager_code].map(manager_names).fillna("")

    output_columns = [
        "employee_code", "employee_name", "designation", "grade", "date_of_joining", "job_level_order",
        "employment_type", "employment_status", "country", "location", *ORG_COLUMNS,
        "department", "functional_area", "primary_skill", "skill_details",
        "total_experience_years", "project_details", "is_manager",
        "reporting_manager_code", "reporting_manager_name",
        "resource_manager_code", "resource_manager_name",
        "functional_manager_code", "functional_manager_name",
    ]
    profiles = profiles[output_columns].copy()
    profiles["document"] = profiles.to_dict("records")
    profiles["document"] = profiles["document"].map(_profile_document)
    return profiles


def _database_url(database_url: str | None = None) -> str:
    if database_url:
        return database_url

    from backend.backend.config import settings

    configured_url = settings.employee_database_url
    if configured_url is None:
        raise RuntimeError("Set EMPLOYEE_DATABASE_URL in backend/backend/.env before using employee search")
    return configured_url.get_secret_value()


def _connect(database_url: str | None = None):
    import psycopg
    from pgvector.psycopg import register_vector

    connection = psycopg.connect(_database_url(database_url))
    register_vector(connection)
    return connection


def initialize_employee_database(database_url: str | None = None) -> None:
    import psycopg
    from pgvector.psycopg import register_vector

    statements = [
        f"""CREATE TABLE IF NOT EXISTS employee_profiles (
            employee_code TEXT PRIMARY KEY,
            profile JSONB NOT NULL,
            document TEXT NOT NULL,
            embedding vector({EMBEDDING_DIMENSION}) NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""",
    ]
    with psycopg.connect(_database_url(database_url)) as connection:
        with connection.cursor() as cursor:
            cursor.execute("CREATE EXTENSION IF NOT EXISTS vector")
        register_vector(connection)
        with connection.cursor() as cursor:
            for statement in statements:
                cursor.execute(statement)


def _json_profile(row: dict) -> str:
    normalized = json.loads(pd.Series(row).to_json())
    return json.dumps(normalized, separators=(",", ":"))


def ingest_employee_profiles(
    data_dir: Path = RAW_DATA_DIR,
    database_url: str | None = None,
    replace: bool = False,
    model=None,
) -> int:
    from sentence_transformers import SentenceTransformer

    profiles = prepare_employee_profiles(data_dir)
    if profiles.empty:
        raise ValueError("No employee profiles were found to ingest")

    initialize_employee_database(database_url)
    if model is None:
        model = SentenceTransformer(MODEL_NAME)

    total = len(profiles)
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            if replace:
                cursor.execute("DROP INDEX IF EXISTS employee_profiles_embedding_hnsw_idx")
                cursor.execute("TRUNCATE TABLE employee_profiles")

            cursor.execute("SELECT employee_code, document FROM employee_profiles")
            existing_documents = dict(cursor.fetchall())
            existing_document_column = profiles["employee_code"].astype(str).map(existing_documents)
            changed_mask = existing_document_column.ne(profiles["document"])

            unchanged = profiles.loc[~changed_mask]
            for start in range(0, len(unchanged), EMBEDDING_BATCH_SIZE):
                batch = unchanged.iloc[start:start + EMBEDDING_BATCH_SIZE]
                payload = [
                    (_json_profile(row), str(row["employee_code"]))
                    for row in batch.to_dict("records")
                ]
                cursor.executemany(
                    "UPDATE employee_profiles SET profile = %s::jsonb, updated_at = NOW() "
                    "WHERE employee_code = %s",
                    payload,
                )

            changed = profiles.loc[changed_mask]
            for start in range(0, len(changed), EMBEDDING_BATCH_SIZE):
                batch = changed.iloc[start:start + EMBEDDING_BATCH_SIZE]
                rows = batch.to_dict("records")
                embeddings = model.encode(
                    [row["document"] for row in rows],
                    show_progress_bar=False,
                    batch_size=64,
                    normalize_embeddings=True,
                )
                payload = [
                    (
                        str(row["employee_code"]),
                        _json_profile(row),
                        row["document"],
                        embedding.tolist(),
                    )
                    for row, embedding in zip(rows, embeddings)
                ]
                cursor.executemany(UPSERT_SQL, payload)
                print(f"Ingested {min(start + len(batch), len(changed))} of {len(changed)} changed profiles")

            cursor.execute(
                "CREATE INDEX IF NOT EXISTS employee_profiles_embedding_hnsw_idx "
                "ON employee_profiles USING hnsw (embedding vector_cosine_ops)"
            )

    return total


def get_employee_by_id(employee_code: str, database_url: str | None = None) -> dict | None:
    employee_code = employee_code.strip().upper()
    if not employee_code:
        raise ValueError("employee_code cannot be empty")

    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT profile FROM employee_profiles WHERE employee_code = %s",
                (employee_code,),
            )
            row = cursor.fetchone()

    if row is None:
        return None
    profile = row[0]
    return json.loads(profile) if isinstance(profile, str) else profile


def search_employees_by_experience(query: str, database_url: str | None = None) -> str | None:
    normalized = " ".join(query.casefold().split())
    if not re.search(r"\bemployees?\b", normalized) or not re.search(r"\b(?:experience|experiance|exp)\b", normalized):
        return None
    if re.search(r"\bprimary\s+skills?\b", normalized):
        return None

    experience_match = re.search(
        r"\b(?:experience|experiance|exp)\s*(?:of\s*)?(?:more than|greater than|over|above)\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)?\b",
        normalized,
    )
    count_match = re.search(r"\b(\d+)\s+employees?\b", normalized)
    limit = min(int(count_match.group(1)), 50) if count_match else 10
    if not experience_match or limit < 1:
        return "Specify total experience greater than a number of years."

    remainder = normalized
    spans = [experience_match.span()]
    if count_match:
        spans.append(count_match.span())
    for start, end in sorted(spans, reverse=True):
        remainder = remainder[:start] + " " + remainder[end:]
    allowed_words = {
        "i", "we", "want", "wanted", "need", "would", "like", "to", "the", "a", "an",
        "name", "names", "list", "show", "find", "give", "provide", "search", "identify",
        "tell", "me", "of", "for", "employees", "employee", "whose", "who", "and", "have",
        "has", "having", "with", "are", "is", "please", "can", "you", "get", "any", "top",
        "their", "that", "details", "total", "years", "yrs",
    }
    if any(word not in allowed_words for word in re.findall(r"[a-z0-9]+", remainder)):
        return "This search supports total experience only. Please remove other conditions."

    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT profile->>'employee_name', profile->>'total_experience_years' FROM employee_profiles "
                "WHERE NULLIF(profile->>'total_experience_years', '')::numeric > %s "
                "ORDER BY profile->>'employee_name', employee_code LIMIT %s",
                (experience_match.group(1), limit),
            )
            employees = cursor.fetchall()
    description = f"Total experience: more than {experience_match.group(1)} years. Showing up to {limit}."
    if not employees:
        return f"No employees found. {description}"
    return description + "\n" + "\n".join(
        f"{index}. {name} ({experience} years)" for index, (name, experience) in enumerate(employees, 1)
    )


def search_employees_by_primary_skills(query: str, database_url: str | None = None) -> str | None:
    normalized = " ".join(query.casefold().split())
    if not re.search(r"\b(?:employees?|people|staff)\b", normalized) or not re.search(r"\bprimary\s+skills?\b", normalized):
        return None

    skill_match = re.search(
        r"\bprimary\s+skills?\s*(?:is|are|as|in|of|:)?\s*(.*?)"
        r"(?=\s+(?:(?:and\s+)?(?:have|has|having|with|who|whose|experience|experiance|experiace))\b|[?.!]|$)",
        normalized,
    )
    experience_match = re.search(
        r"\b(?:experience|experiance|experiace)\s*(?:of\s*)?(?:more than|greater than|over|above)\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)?\b",
        normalized,
    )
    count_match = re.search(r"\b(\d+)\s+(?:employees?|people|staff)\b", normalized)
    limit = min(int(count_match.group(1)), 50) if count_match else 10
    if not skill_match or not skill_match.group(1).strip() or limit < 1:
        return "Specify the primary skills and number of employees to find."
    if re.search(r"\b(?:experience|experiance|experiace|exp)\b", normalized) and not experience_match:
        return "Please specify whether experience should be more than or less than the number of years."

    remainder = normalized
    spans = [skill_match.span()]
    if experience_match:
        spans.append(experience_match.span())
    if count_match:
        spans.append(count_match.span())
    for start, end in sorted(spans, reverse=True):
        remainder = remainder[:start] + " " + remainder[end:]
    allowed_words = {
        "i", "we", "want", "wanted", "need", "would", "like", "to", "the", "a", "an",
        "name", "names", "list", "show", "find", "give", "provide", "search", "identify",
        "tell", "me", "of", "for", "employees", "employee", "whose", "who", "and", "have",
        "has", "having", "with", "are", "is", "please", "can", "you", "get", "any", "top",
        "their", "that", "details", "more", "than", "at", "least", "people", "staff", "which",
    }
    if any(word not in allowed_words for word in re.findall(r"[a-z0-9]+", remainder)):
        return "This search supports primary skills and total experience only. Please remove other conditions."

    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT DISTINCT profile->>'primary_skill' FROM employee_profiles WHERE profile->>'primary_skill' IS NOT NULL")
            known_skills = [row[0] for row in cursor.fetchall() if row[0]]
            remaining = skill_match.group(1)
            matched_skills = []
            for skill in sorted(known_skills, key=len, reverse=True):
                pattern = rf"(?<!\w){re.escape(skill.casefold())}(?!\w)"
                if re.search(pattern, remaining):
                    matched_skills.append(skill)
                    remaining = re.sub(pattern, " ", remaining)
            if not matched_skills or re.sub(r"\b(?:and|or)\b|[,/;&]", " ", remaining).strip():
                return "The requested primary skills could not be matched. Please specify skills from the employee dataset."

            if experience_match:
                cursor.execute(
                    "SELECT profile->>'employee_name' FROM employee_profiles "
                    "WHERE lower(profile->>'primary_skill') = ANY(%s) "
                    "AND NULLIF(profile->>'total_experience_years', '')::numeric > %s "
                    "ORDER BY profile->>'employee_name', employee_code LIMIT %s",
                    ([skill.lower() for skill in matched_skills], experience_match.group(1), limit),
                )
            else:
                cursor.execute(
                    "SELECT profile->>'employee_name' FROM employee_profiles "
                    "WHERE lower(profile->>'primary_skill') = ANY(%s) "
                    "ORDER BY profile->>'employee_name', employee_code LIMIT %s",
                    ([skill.lower() for skill in matched_skills], limit),
                )
            names = [row[0] for row in cursor.fetchall() if row[0]]

    skills_label = " or ".join(matched_skills)
    description = f"Primary skill: {skills_label}."
    if experience_match:
        description += f" Total experience: more than {experience_match.group(1)} years."
    description += f" Showing up to {limit}."
    if not names:
        return f"No employees found. {description}"
    return description + "\n" + "\n".join(f"{index}. {name}" for index, name in enumerate(names, 1))


def _employee_code_in_query(query: str) -> str | None:
    match = re.search(r"\b([A-Za-z]{1,5}\d{3,})\b", query)
    return match.group(1).upper() if match else None


_FOLLOW_UP_REFERENCE = re.compile(
    r"\b(?:his|her|hers|him|he|she|their|theirs|they|(?:this|that|the same)\s+(?:employee|person))\b",
    re.IGNORECASE,
)


def resolve_follow_up_employee_query(message: str, history) -> str:
    """Attach the employee code from earlier in the chat to follow-ups like "his reporting manager"."""
    if _employee_code_in_query(message) or not _FOLLOW_UP_REFERENCE.search(message):
        return message
    for previous in reversed(history or []):
        if previous.role != "user":
            continue
        code = _employee_code_in_query(previous.text)
        if code and code.startswith("ASQ"):
            return f"{code} {message}"
    return message


@lru_cache(maxsize=1)
def _employee_codes_by_email() -> dict[str, str]:
    employee_master = RAW_DATA_DIR / "employee_master_20000.csv"
    with employee_master.open(encoding="utf-8-sig", newline="") as source:
        return {
            row["official_email"].strip().casefold(): row["employee_code"].strip().upper()
            for row in csv.DictReader(source)
            if row.get("official_email", "").strip() and row.get("employee_code", "").strip()
        }


def get_employee_for_email(email: str, database_url: str | None = None) -> dict | None:
    employee_code = _employee_codes_by_email().get(email.strip().casefold())
    return get_employee_by_id(employee_code, database_url) if employee_code else None


@lru_cache(maxsize=1)
def _embedding_model():
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(MODEL_NAME)


@lru_cache(maxsize=1)
def _employee_faiss_index(database_url: str | None, revision: tuple):
    import faiss
    import numpy as np

    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT employee_code, embedding FROM employee_profiles ORDER BY employee_code")
            rows = cursor.fetchall()
    if not rows:
        return None, []
    codes = [row[0] for row in rows]
    vectors = np.ascontiguousarray(
        [row[1].to_numpy() if hasattr(row[1], "to_numpy") else row[1] for row in rows],
        dtype=np.float32,
    )
    faiss.normalize_L2(vectors)
    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)
    return index, codes


def search_employee_profiles_faiss(query: str, top_k: int = 5, database_url: str | None = None) -> list[dict]:
    import faiss
    import numpy as np

    if not query.strip() or not 1 <= top_k <= 10:
        raise ValueError("A non-empty query and a result limit between 1 and 10 are required")
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*), MAX(updated_at) FROM employee_profiles")
            revision = tuple(cursor.fetchone())
    index, codes = _employee_faiss_index(database_url, revision)
    if index is None:
        return []
    vectors = np.ascontiguousarray(_embedding_model().encode([query], normalize_embeddings=True), dtype=np.float32)
    faiss.normalize_L2(vectors)
    scores, indices = index.search(vectors, min(top_k, len(codes)))
    matched_codes = [codes[int(position)] for score, position in zip(scores[0], indices[0]) if position >= 0 and score >= 0.3]
    if not matched_codes:
        return []
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT employee_code, profile FROM employee_profiles WHERE employee_code = ANY(%s)", (matched_codes,))
            rows = cursor.fetchall()
    profiles = {code: json.loads(profile) if isinstance(profile, str) else profile for code, profile in rows}
    return [profiles[code] for code in matched_codes if code in profiles]


def format_employee_profile(profile: dict) -> str:
    fields = [
        ("Employee code", "employee_code"),
        ("Name", "employee_name"),
        ("Designation", "designation"),
        ("Grade", "grade"),
        ("Date of joining", "date_of_joining"),
        ("Employment type", "employment_type"),
        ("Employment status", "employment_status"),
        ("Location", "location"),
        ("Country", "country"),
        ("Business unit", "L1_business_unit"),
        ("Service line", "L2_service_line"),
        ("Sub-service line", "L3_sub_service_line"),
        ("Functional area", "L4_functional_area"),
        ("Department", "department"),
        ("Primary skill", "primary_skill"),
        ("Skills", "skill_details"),
        ("Experience", "total_experience_years"),
        ("Projects", "project_details"),
        ("Manager", "is_manager"),
        ("Reporting manager", "reporting_manager_name"),
        ("Resource manager", "resource_manager_name"),
        ("Functional manager", "functional_manager_name"),
    ]
    return "\n".join(
        f"{label}: {profile[key]}" for label, key in fields
        if profile.get(key) not in (None, "")
    )


SEMANTIC_PROFILE_FIELDS = (
    ("Name", "employee_name", "What is the employee's name?"),
    ("Designation", "designation", "What is the employee's job title or role?"),
    ("Grade", "grade", "What is the employee's job grade or level?"),
    ("Date of joining", "date_of_joining", "When did the employee join the company?"),
    ("Employment type", "employment_type", "What type of employment contract does the employee have?"),
    ("Employment status", "employment_status", "What is the employee's current employment status?"),
    ("Location", "location", "Where is the employee based or working?"),
    ("Country", "country", "Which country does the employee work in?"),
    ("Business unit", "L1_business_unit", "Which business unit does the employee belong to?"),
    ("Service line", "L2_service_line", "What is the employee's service line?"),
    ("Sub-service line", "L3_sub_service_line", "What is the employee's sub service line?"),
    ("Functional area", "L4_functional_area", "What is the employee's functional area?"),
    ("Department", "department", "Which department or team does the employee belong to?"),
    ("Primary skill", "primary_skill", "What is the employee's primary skill?"),
    ("Skills", "skill_details", "What skills does the employee have?"),
    ("Experience", "total_experience_years", "How many years of experience does the employee have?"),
    ("Projects", "project_details", "Which projects is the employee assigned to?"),
    ("Reporting manager", "reporting_manager_name", "Who is the employee's direct manager or supervisor?"),
    ("Reporting manager", "reporting_manager_name", "Who do I report to?"),
    ("Reporting manager", "reporting_manager_name", "Who is my boss?"),
    ("Reporting manager", "reporting_manager_name", "Who supervises this employee?"),
    ("Resource manager", "resource_manager_name", "Who is the employee's resource manager?"),
    ("Functional manager", "functional_manager_name", "Who is the employee's functional manager?"),
)


@lru_cache(maxsize=1)
def _profile_field_index():
    import faiss
    import numpy as np

    model = _embedding_model()
    vectors = np.asarray(
        model.encode([field[2] for field in SEMANTIC_PROFILE_FIELDS], normalize_embeddings=True),
        dtype=np.float32,
    )
    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)
    return model, index


def _semantic_profile_field(query: str) -> tuple[str, str] | None:
    import numpy as np

    model, index = _profile_field_index()
    vector = np.asarray(model.encode([query], normalize_embeddings=True), dtype=np.float32)
    scores, indices = index.search(vector, len(SEMANTIC_PROFILE_FIELDS))
    label, key, _description = SEMANTIC_PROFILE_FIELDS[int(indices[0][0])]
    alternative = next(
        (score for score, index_position in zip(scores[0][1:], indices[0][1:])
         if SEMANTIC_PROFILE_FIELDS[int(index_position)][1] != key),
        0.0,
    )
    if scores[0][0] < 0.6 or scores[0][0] - alternative < 0.04:
        return None
    return label, key


def answer_employee_profile_query(query: str, profile: dict) -> str:
    if re.fullmatch(
        r"\s*(?:(?:my|the)\s+)?employee\s+(?:code|id)\s*[:#-]?\s*ASQ\d{3,}\s*[?.!]?\s*",
        query, flags=re.IGNORECASE,
    ):
        return f"Employee code: {profile.get('employee_code') or 'Not available in the employee profile.'}"
    normalized = re.sub(
        r"\b(?:employee\s+)?(?:code|id)\s*[:#-]?\s*(?=ASQ\d{3,}\b)",
        "", query, flags=re.IGNORECASE,
    )
    normalized = re.sub(r"\bASQ\d{3,}\b", "", normalized, flags=re.IGNORECASE).casefold()
    normalized = re.sub(r"[^\w\s]", " ", normalized)
    normalized = " ".join(normalized.split())
    if not normalized or re.search(
        r"\b(?:all|full|complete|entire)\b.*\b(?:details|information|info|profile|record)\b"
        r"|\b(?:full|complete|entire)\s+(?:employee\s+)?(?:details|information|profile|record)\b",
        normalized,
    ) or re.fullmatch(
        r"(?:(?:show|display|give|provide|view)(?: me)?\s+)?(?:my\s+|the\s+)?"
        r"(?:employee\s+)?(?:profile|details|record)(?:\s+for)?",
        normalized,
    ):
        return format_employee_profile(profile)

    fields = [
        (r"(?<!manager )\b(?:(?:employee|staff)\s+number|(?:employee\s+)?(?:code|id|identifier))\b", "Employee code", "employee_code"),
        (r"(?<!project )(?<!manager )\b(?:name|who is (?:employee|this employee))\b", "Name", "employee_name"),
        (r"\b(?:designation|job title|job role|position)\b", "Designation", "designation"),
        (r"\b(?:grade|job level)\b", "Grade", "grade"),
        (r"\b(?:date of joining|joining date|joined|start date|when did .* join)\b", "Date of joining", "date_of_joining"),
        (r"\b(?:employment type|contract type)\b", "Employment type", "employment_type"),
        (r"\b(?:employment status|status)\b", "Employment status", "employment_status"),
        (r"\b(?:location|located|city|office|based|where .* work)\b", "Location", "location"),
        (r"\bcountry\b", "Country", "country"),
        (r"\bbusiness unit\b", "Business unit", "L1_business_unit"),
        (r"\bsub service line\b", "Sub-service line", "L3_sub_service_line"),
        (r"(?<!sub )\bservice line\b", "Service line", "L2_service_line"),
        (r"\bfunctional area\b", "Functional area", "L4_functional_area"),
        (r"\bdepartment\b", "Department", "department"),
        (r"\bprimary skill\b", "Primary skill", "primary_skill"),
        (r"(?<!primary )\bskills?\b", "Skills", "skill_details"),
        (r"\bexperience\b", "Experience", "total_experience_years"),
        (r"\b(?:projects?|allocation)\b", "Projects", "project_details"),
        (r"\b(?:salary|compensation)\b", "Salary", "salary"),
        (r"\breporting manager (?:code|id)\b", "Reporting manager code", "reporting_manager_code"),
        (r"\bresource manager (?:code|id)\b", "Resource manager code", "resource_manager_code"),
        (r"\bfunctional manager (?:code|id)\b", "Functional manager code", "functional_manager_code"),
        (r"\breporting manager\b(?!\s+(?:code|id)\b)", "Reporting manager", "reporting_manager_name"),
        (r"\bresource manager\b(?!\s+(?:code|id)\b)", "Resource manager", "resource_manager_name"),
        (r"\bfunctional manager\b(?!\s+(?:code|id)\b)", "Functional manager", "functional_manager_name"),
    ]
    matches = [(label, key) for pattern, label, key in fields if re.search(pattern, normalized)]
    if re.search(r"\b(?:manager|supervisor|boss|reports? to)\b", normalized) and not any(
        "_manager_" in key for _, key in matches
    ):
        matches.append(("Reporting manager", "reporting_manager_name"))
    if not matches:
        try:
            match = _semantic_profile_field(normalized)
        except Exception:
            logger.exception("Semantic employee profile field lookup failed")
            match = None
        if match is None:
            return "Please specify which employee detail you need, or ask for the full profile."
        matches.append(match)
    return "\n".join(
        f"{label}: {profile[key]}" if profile.get(key) not in (None, "")
        else f"{label}: No project allocated." if key == "project_details"
        else f"{label}: Not available in the employee profile."
        for label, key in matches
    )


@lru_cache(maxsize=1)
def _employee_names() -> tuple[str, ...]:
    with _connect() as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT DISTINCT profile->>'employee_name' FROM employee_profiles")
            return tuple(sorted((row[0] for row in cursor.fetchall() if row[0]), key=len, reverse=True))


def _name_in_query(query: str) -> tuple[str, bool] | None:
    """Return (name, is_full_name) for an employee named in the query, e.g. "Ishaan Gupta" or "of Ishaan"."""
    names = _employee_names()
    for name in names:
        if re.search(rf"\b{re.escape(name)}\b", query, re.IGNORECASE):
            return name, True
    first_names = {name.split()[0].casefold(): name.split()[0] for name in names}
    for mention in re.finditer(r"\b(?:of|for|about|on)\s+(?:the\s+)?([A-Za-z]+)\b", query, re.IGNORECASE):
        if mention.group(1).casefold() in first_names:
            return first_names[mention.group(1).casefold()], False
    return None


def answer_employee_name_query(query: str, max_listed: int = 10) -> str | None:
    """Answer a profile question about a named employee, or list the candidates when the name is shared."""
    found = _name_in_query(query)
    if found is None:
        return None
    name, is_full_name = found
    pattern = name if is_full_name else f"{name} %"
    with _connect() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT profile FROM employee_profiles WHERE lower(profile->>'employee_name') LIKE lower(%s) "
                "ORDER BY employee_code",
                (pattern,),
            )
            rows = cursor.fetchall()
    profiles = [json.loads(row[0]) if isinstance(row[0], str) else row[0] for row in rows]
    if len(profiles) == 1:
        return answer_employee_profile_query(query, profiles[0])
    if not profiles:
        return None
    if not is_full_name:
        return (
            f"{len(profiles)} employees have the first name {name}. "
            "Please give the full name or the employee code."
        )
    lines = [
        f"{len(profiles)} employees are named {name}, so I can't tell which one you mean. "
        "Please repeat your question with the employee code:"
    ]
    for index, profile in enumerate(profiles[:max_listed], 1):
        details = ", ".join(
            str(profile[key]) for key in ("designation", "department", "location") if profile.get(key)
        )
        lines.append(f"{index}. {profile['employee_code']} - {profile['employee_name']}" + (f" ({details})" if details else ""))
    if len(profiles) > max_listed:
        lines.append(f"...and {len(profiles) - max_listed} more.")
    return "\n".join(lines)


def search_similar_employees(
    query: str,
    top_k: int = 5,
    database_url: str | None = None,
    model=None,
) -> list[dict]:
    query = query.strip()
    if not query:
        raise ValueError("Search query cannot be empty")
    if top_k < 1:
        raise ValueError("top_k must be at least 1")

    employee_code = _employee_code_in_query(query)
    if employee_code:
        employee = get_employee_by_id(employee_code, database_url)
        return [{**employee, "score": 1.0}] if employee else []

    from sentence_transformers import SentenceTransformer

    if model is None:
        model = SentenceTransformer(MODEL_NAME)
    query_embedding = model.encode([query], normalize_embeddings=True)[0].tolist()
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT profile, 1 - (embedding <=> %s) AS similarity "
                "FROM employee_profiles ORDER BY embedding <=> %s LIMIT %s",
                (query_embedding, query_embedding, top_k),
            )
            rows = cursor.fetchall()

    results = []
    for profile, similarity in rows:
        if isinstance(profile, str):
            profile = json.loads(profile)
        results.append({**profile, "score": float(similarity)})
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest and search employee profiles in PostgreSQL with pgvector.")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("init-db", help="Enable pgvector and create the employee profile table")
    ingest_parser = subparsers.add_parser("ingest", help="Upsert profiles and vectors from the employee CSV files")
    ingest_parser.add_argument("--replace", action="store_true", help="Delete existing profiles before importing")
    fetch_parser = subparsers.add_parser("fetch", help="Fetch one employee by exact employee code")
    fetch_parser.add_argument("employee_code")
    search_parser = subparsers.add_parser("search", help="Search employee profiles")
    search_parser.add_argument("query")
    search_parser.add_argument("--top-k", type=int, default=5)
    args = parser.parse_args()

    if args.command == "init-db":
        initialize_employee_database()
        print("Employee PostgreSQL schema initialized")
    elif args.command == "ingest":
        count = ingest_employee_profiles(replace=args.replace)
        print(f"Loaded {count} profiles into PostgreSQL")
    elif args.command == "fetch":
        result = get_employee_by_id(args.employee_code)
        print(json.dumps(result, indent=2) if result else "Employee not found")
    else:
        for result in search_similar_employees(args.query, top_k=args.top_k):
            print(f"{result['score']:.4f}  {result['employee_code']}  {result['employee_name']}  {result['designation']}")
            print(f"  Skills: {result['skill_details']}")
            print(f"  Location: {result['location']}, {result['country']}")


if __name__ == "__main__":
    main()