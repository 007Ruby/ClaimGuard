"""Turn a contract PDF into parts and clause-sized chunks.

Parsing is pure: it takes bytes and returns plain data, with no database access, so it's easy to test.
"""
import io
import re
from collections import Counter
from dataclasses import dataclass, field

from pypdf import PdfReader

MAX_CHUNK_CHARS = 2500
# Headings that start a new part, such as "PART II" or "APPENDIX A". Upper case only, to skip sentences.
PART_HEADING = re.compile(r"^(CONTRACT AGREEMENT|PART [IVX]+|APPENDIX [A-Z]|SIGNATURE PAGE)\b")
# "PART II" or "APPENDIX A" on its own takes its title from the lines that follow.
BARE_HEADING = re.compile(r"^(PART [IVX]+|APPENDIX [A-Z])$")
# A sub-clause starts with its number then a title: "20.1 Contractor's Claims", "PC-14.6 / 14.9 Retention"
# or "PC-New2". Table cells such as "11.1)" don't count.
CLAUSE_START = re.compile(r"^(?:PC-)?(?:New\d*\b|\d{1,2}\.\d{1,2}[A-Z]?(?=\s+(?:[A-Z]|/|to\s|and\s)))")
SMALL_WORDS = {"Of", "And", "The", "For", "To", "In", "On"}
# The numbers at the start of a heading, such as "14.6 / 14.9" or "20.2 to 20.6".
LEADING_REFS = re.compile(r"^(?:PC-)?(\d{1,2}\.\d{1,2}[A-Z]?(?:\s*(?:/|,|and|to)\s*\d{1,2}\.\d{1,2}[A-Z]?)*)")
REF = re.compile(r"\d{1,2}\.\d{1,2}[A-Z]?")
ROMAN = re.compile(r"\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix)\b")


class UnreadablePdf(Exception):
    pass


@dataclass
class ParsedChunk:
    heading: str
    text: str
    clause_refs: list[str] = field(default_factory=list)


@dataclass
class ParsedPart:
    name: str
    chunks: list[ParsedChunk] = field(default_factory=list)


def parse_contract(pdf_bytes):
    pages = [page.extract_text() or "" for page in PdfReader(io.BytesIO(pdf_bytes)).pages]
    if sum(len(page.strip()) for page in pages) < 200:
        raise UnreadablePdf("This PDF has almost no readable text. It may be a scanned image, which needs OCR first.")
    lines = [line for page in _without_repeated_lines(pages) if not _is_contents_page(page) for line in page]
    return _split_into_parts(lines)


def _without_repeated_lines(pages):
    """Drop page headers and footers: lines that repeat on most pages, ignoring page numbers."""
    split = [[line.strip() for line in page.splitlines() if line.strip()] for page in pages]
    normal = lambda line: re.sub(r"\d+", "#", line)  # noqa: E731
    counts = Counter(normal(line) for page in split for line in set(page))
    repeated = {line for line, count in counts.items() if len(pages) >= 3 and count >= len(pages) / 2}
    return [[line for line in page if normal(line) not in repeated] for page in split]


def _is_contents_page(lines):
    ending_in_number = sum(1 for line in lines if re.search(r"\s\d{1,3}$", line))
    return any("CONTENTS" in line for line in lines[:3]) and ending_in_number >= 5


def _tidy(name):
    words = ROMAN.sub(lambda match: match.group(0).upper(), " ".join(name.split()).title()).split(" ")
    return " ".join(word.lower() if index and word in SMALL_WORDS else word for index, word in enumerate(words))


def _clause_refs(line):
    match = LEADING_REFS.match(line)
    if not match:
        return []
    refs = REF.findall(match.group(1))
    # Expand ranges such as "20.2 to 20.6" within the same clause.
    if " to " in match.group(1) and len(refs) == 2:
        (major, low), (major_end, high) = (ref.split(".") for ref in refs)
        if major == major_end and low.isdigit() and high.isdigit():
            refs = [f"{major}.{number}" for number in range(int(low), int(high) + 1)]
    return refs


def _split_into_parts(lines):
    parts = []
    part = None
    chunk = None
    index = 0
    while index < len(lines):
        line = lines[index]
        if PART_HEADING.match(line) and line.isupper():
            name = line
            if BARE_HEADING.match(line):
                # The title can wrap, so take up to two following upper-case lines.
                title = []
                while index + 1 < len(lines) and len(title) < 2:
                    following = lines[index + 1]
                    if not following.isupper() or PART_HEADING.match(following) or CLAUSE_START.match(following):
                        break
                    title.append(following)
                    index += 1
                if title:
                    name = f"{line} — {' '.join(title)}"
            existing = next((candidate for candidate in parts if candidate.name == _tidy(name)), None)
            part = existing or ParsedPart(_tidy(name))
            if not existing:
                parts.append(part)
            chunk = None
        elif part is not None:
            if CLAUSE_START.match(line) or chunk is None or len(chunk.text) > MAX_CHUNK_CHARS:
                refs = _clause_refs(line) if CLAUSE_START.match(line) else (chunk.clause_refs if chunk else [])
                heading = line.split(". ")[0][:200] if CLAUSE_START.match(line) else (chunk.heading if chunk else part.name)
                chunk = ParsedChunk(heading=heading, text=line, clause_refs=refs)
                part.chunks.append(chunk)
            else:
                chunk.text += "\n" + line
        index += 1
    return [part for part in parts if part.chunks]
