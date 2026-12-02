import io
from pathlib import Path

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from pypdf import PdfWriter

from contracts.ingest import UnreadablePdf, _clause_refs, parse_contract
from contracts.models import ContractChunk, ContractPart
from contracts.services import ingest_contract

FIXTURE = Path(__file__).parent / "fixtures" / "sama_buildco_contract.pdf"


@pytest.fixture(scope="module")
def parsed():
    return {part.name: part for part in parse_contract(FIXTURE.read_bytes())}


def chunk(parsed, part, ref):
    return next(item for item in parsed[part].chunks if ref in item.clause_refs)


def test_finds_the_contracts_parts(parsed):
    assert set(parsed) == {
        "Contract Agreement",
        "Part I — General Conditions of Contract",
        "Part II — Particular Conditions of Contract",
        "Appendix A — Contract Data",
        "Appendix B — Schedule of Key Dates and Contract Documents",
        "Appendix C — Forms of Security (Specimen)",
        "Signature Page",
    }


def test_table_cells_are_not_mistaken_for_clauses(parsed):
    headings = [item.heading for item in parsed["Appendix A — Contract Data"].chunks]
    assert not any(heading.endswith(")") for heading in headings)


def test_general_clause_text_is_kept_whole(parsed):
    claims = chunk(parsed, "Part I — General Conditions of Contract", "20.1")
    assert claims.heading.startswith("20.1")
    assert "not later than 28 days" in claims.text and "within 42 days" in claims.text


def test_amendments_carry_the_number_they_amend(parsed):
    payment = chunk(parsed, "Part II — Particular Conditions of Contract", "14.7")
    assert "Engineer's receipt" in payment.text


def test_headers_footers_and_contents_are_removed(parsed):
    text = "\n".join(item.text for part in parsed.values() for item in part.chunks)
    assert "SAMPLE / TEST DOCUMENT" not in text
    assert "TABLE OF CONTENTS" not in text


def test_no_chunk_is_too_long(parsed):
    assert max(len(item.text) for part in parsed.values() for item in part.chunks) < 4000


@pytest.mark.parametrize(
    "line,refs",
    [
        ("20.1 Contractor's Claims. If the Contractor", ["20.1"]),
        ("PC-14.6 / 14.9 Retention", ["14.6", "14.9"]),
        ("PC-20.2 to 20.6 Dispute Resolution", ["20.2", "20.3", "20.4", "20.5", "20.6"]),
        ("PC-New2 Emiratisation", []),
        ("A sentence mentioning 20.1 later", []),
    ],
)
def test_clause_numbers_are_read_from_the_start_of_a_heading(line, refs):
    assert _clause_refs(line) == refs


def blank_pdf():
    writer, output = PdfWriter(), io.BytesIO()
    writer.add_blank_page(width=200, height=200)
    writer.write(output)
    return output.getvalue()


def test_a_pdf_without_text_is_refused_with_a_reason():
    with pytest.raises(UnreadablePdf, match="scanned"):
        parse_contract(blank_pdf())


def test_ingest_stores_parts_and_chunks(project, user):
    version = ingest_contract(user, project, FIXTURE.read_bytes(), "SAMA contract")
    assert version.processing_status == "ready"
    assert ContractPart.objects.filter(project=project).count() >= 6
    assert ContractChunk.objects.filter(version=version, clause_refs__overlap=["20.1"]).exists()


def test_a_new_version_keeps_confirmed_priority_and_supersedes_the_old(project, user):
    first = ingest_contract(user, project, FIXTURE.read_bytes(), "SAMA contract")
    ContractPart.objects.filter(project=project, name__startswith="Part II").update(precedence_rank=1)
    second = ingest_contract(user, project, FIXTURE.read_bytes(), "SAMA contract")
    first.refresh_from_db()
    assert first.processing_status == "superseded" and second.version == 2
    assert ContractPart.objects.get(project=project, name__startswith="Part II").precedence_rank == 1


def test_unreadable_pdf_is_recorded_as_failed(project, user):
    version = ingest_contract(user, project, blank_pdf(), "Scan")
    assert version.processing_status == "failed" and "scanned" in version.processing_error


def test_command_adds_a_contract(project, tmp_path):
    call_command("ingest_contract", str(project.pk), str(FIXTURE))
    assert ContractChunk.objects.exists()


def test_command_rejects_a_missing_file(project):
    with pytest.raises(CommandError):
        call_command("ingest_contract", str(project.pk), "missing.pdf")
