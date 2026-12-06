"""Company knowledge base: documents in data/raw/knowledge, searched with pgvector.

Documents are split into sections (Markdown ``##`` headings). Each section is embedded with
the same sentence-transformer used for employee profiles and stored in PostgreSQL. Answers
are generated only from retrieved sections; questions with no sufficiently similar section
are reported as not found instead of being answered from the model's own knowledge.
"""

import argparse
import hashlib
import logging
import re
from dataclasses import dataclass
from pathlib import Path

from agent.retrieval.employee_search import EMBEDDING_DIMENSION, ROOT_DIR, _connect, _embedding_model


logger = logging.getLogger(__name__)
KNOWLEDGE_DIR = ROOT_DIR / "data" / "raw" / "knowledge"
SUPPORTED_SUFFIXES = {".md", ".markdown", ".txt"}
# Cosine similarity below this means the knowledge base has nothing relevant to the question.
# Measured on the PDI document: relevant questions scored 0.32-0.92, unrelated ones at most 0.24.
MIN_SIMILARITY = 0.30
QUESTIONS_HEADING = re.compile(r"^(related|example|sample|common)\s+questions\b", re.IGNORECASE)


@dataclass(frozen=True)
class Chunk:
    source: str
    title: str
    heading: str
    kind: str  # "content" or "questions"
    position: int
    content: str
    aliases: str = ""  # comma-separated abbreviations or other names for the document, e.g. "PDI"

    @property
    def chunk_id(self) -> str:
        return hashlib.sha256(f"{self.source}\n{self.position}".encode()).hexdigest()[:32]

    @property
    def embedding_text(self) -> str:
        title = f"{self.title} ({self.aliases})" if self.aliases else self.title
        return f"{title} - {self.heading}\n{self.content}" if self.heading else f"{title}\n{self.content}"


def _alias_list(aliases: str) -> list[str]:
    return [alias.strip() for alias in aliases.split(",") if alias.strip()]


def expand_query(query: str, alias_titles: list[tuple[str, str]]) -> str:
    """Append the full document title when the query uses one of its aliases, e.g. PDI.

    The embedding model does not know company abbreviations, so "PDI" alone would not
    match "Platform Development and Integration"."""
    additions = []
    for title, aliases in alias_titles:
        for alias in _alias_list(aliases):
            if re.search(rf"(?<![A-Za-z0-9]){re.escape(alias)}(?![A-Za-z0-9])", query, re.IGNORECASE):
                additions.append(title)
                break
    return f"{query} ({'; '.join(dict.fromkeys(additions))})" if additions else query


def _split_front_matter(text: str) -> tuple[dict[str, str], str]:
    match = re.match(r"\A---\s*\n(.*?)\n---\s*\n", text, re.DOTALL)
    if not match:
        return {}, text
    meta = {}
    for line in match.group(1).splitlines():
        key, separator, value = line.partition(":")
        if separator:
            meta[key.strip().casefold()] = value.strip()
    return meta, text[match.end():]


def parse_document(path: Path, root: Path = KNOWLEDGE_DIR) -> list[Chunk]:
    """Split one document into an overview chunk plus one chunk per ``##`` section."""
    meta, body = _split_front_matter(path.read_text(encoding="utf-8-sig"))
    title_match = re.search(r"^#\s+(.+)$", body, re.MULTILINE)
    title = meta.get("title") or (title_match.group(1).strip() if title_match else path.stem.replace("_", " "))
    if title_match:
        body = body[:title_match.start()] + body[title_match.end():]
    source = path.relative_to(root).as_posix()

    parts = re.split(r"^##\s+(.+)$", body, flags=re.MULTILINE)
    sections = [("", parts[0].strip())] + [
        (parts[index].strip(), parts[index + 1].strip()) for index in range(1, len(parts), 2)
    ]
    chunks = []
    for heading, content in sections:
        if not content:
            continue
        kind = "questions" if QUESTIONS_HEADING.match(heading) else "content"
        chunks.append(Chunk(source, title, heading, kind, len(chunks), content, ", ".join(_alias_list(meta.get("aliases", "")))))
    return chunks


def load_documents(root: Path = KNOWLEDGE_DIR) -> list[Chunk]:
    root = Path(root)
    if not root.exists():
        return []
    chunks: list[Chunk] = []
    for path in sorted(root.rglob("*")):
        if path.is_file() and path.suffix.casefold() in SUPPORTED_SUFFIXES:
            chunks.extend(parse_document(path, root))
        elif path.is_file():
            logger.warning("Skipping unsupported knowledge file %s", path)
    return chunks


def initialize_knowledge_database(database_url: str | None = None) -> None:
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("CREATE EXTENSION IF NOT EXISTS vector")
            cursor.execute(
                f"""
                CREATE TABLE IF NOT EXISTS knowledge_chunks (
                    chunk_id TEXT PRIMARY KEY,
                    source TEXT NOT NULL,
                    title TEXT NOT NULL,
                    heading TEXT NOT NULL,
                    kind TEXT NOT NULL CHECK (kind IN ('content', 'questions')),
                    position INTEGER NOT NULL,
                    content TEXT NOT NULL,
                    embedding vector({EMBEDDING_DIMENSION}) NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cursor.execute("ALTER TABLE knowledge_chunks ADD COLUMN IF NOT EXISTS aliases TEXT NOT NULL DEFAULT ''")
            cursor.execute("CREATE INDEX IF NOT EXISTS knowledge_chunks_source_idx ON knowledge_chunks (source)")


def ingest_knowledge(root: Path = KNOWLEDGE_DIR, database_url: str | None = None, model=None) -> int:
    """Replace the indexed knowledge with the current contents of ``root``."""
    chunks = load_documents(root)
    initialize_knowledge_database(database_url)
    model = model or _embedding_model()
    embeddings = model.encode(
        [chunk.embedding_text for chunk in chunks], batch_size=32, normalize_embeddings=True, show_progress_bar=False
    ) if chunks else []
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            # Rebuilding in one transaction removes sections and files that no longer exist.
            cursor.execute("DELETE FROM knowledge_chunks")
            cursor.executemany(
                """
                INSERT INTO knowledge_chunks (chunk_id, source, title, heading, kind, position, content, aliases, embedding)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                [
                    (chunk.chunk_id, chunk.source, chunk.title, chunk.heading, chunk.kind, chunk.position,
                     chunk.content, chunk.aliases, embedding.tolist())
                    for chunk, embedding in zip(chunks, embeddings)
                ],
            )
    return len(chunks)


def search_knowledge(query: str, top_k: int = 6, min_similarity: float = MIN_SIMILARITY,
                     database_url: str | None = None, model=None) -> list[dict]:
    """Return knowledge sections similar to ``query``, best first, above ``min_similarity``."""
    if not query.strip():
        return []
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT to_regclass('knowledge_chunks')")
            if cursor.fetchone()[0] is None:
                return []
            cursor.execute("SELECT DISTINCT title, aliases FROM knowledge_chunks WHERE aliases <> ''")
            query = expand_query(query, cursor.fetchall())
            vector = (model or _embedding_model()).encode([query], normalize_embeddings=True)[0].tolist()
            cursor.execute(
                """
                SELECT source, title, heading, kind, position, content, 1 - (embedding <=> %s::vector) AS similarity
                FROM knowledge_chunks ORDER BY embedding <=> %s::vector LIMIT %s
                """,
                (vector, vector, top_k),
            )
            rows = cursor.fetchall()
    columns = ("source", "title", "heading", "kind", "position", "content", "similarity")
    results = [dict(zip(columns, row)) for row in rows]
    for result in results:
        result["similarity"] = float(result["similarity"])
    return [result for result in results if result["similarity"] >= min_similarity]


def get_documents(sources: list[str], database_url: str | None = None) -> dict[str, list[dict]]:
    """All content sections of the given documents, in document order."""
    if not sources:
        return {}
    with _connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT source, title, heading, content FROM knowledge_chunks
                WHERE source = ANY(%s) AND kind = 'content' ORDER BY source, position
                """,
                (sources,),
            )
            rows = cursor.fetchall()
    documents: dict[str, list[dict]] = {}
    for source, title, heading, content in rows:
        documents.setdefault(source, []).append({"title": title, "heading": heading, "content": content})
    return documents


def main() -> None:
    parser = argparse.ArgumentParser(description="Index and search the company knowledge base in PostgreSQL.")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("ingest", help=f"Index every .md/.txt file under {KNOWLEDGE_DIR}")
    search_parser = subparsers.add_parser("search", help="Show the knowledge sections matching a question")
    search_parser.add_argument("query")
    search_parser.add_argument("--top-k", type=int, default=6)
    args = parser.parse_args()

    if args.command == "ingest":
        print(f"Indexed {ingest_knowledge()} knowledge sections from {KNOWLEDGE_DIR}")
    else:
        results = search_knowledge(args.query, top_k=args.top_k, min_similarity=0.0)
        for result in results:
            flag = "" if result["similarity"] >= MIN_SIMILARITY else "  (below threshold)"
            print(f"{result['similarity']:.3f}  {result['title']} / {result['heading'] or 'Overview'}{flag}")


if __name__ == "__main__":
    main()
