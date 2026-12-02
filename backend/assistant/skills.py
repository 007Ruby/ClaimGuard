"""Chat skills: reusable tasks such as drafting a claim. Each skill is data, so adding one means adding an entry."""
from dataclasses import dataclass

from records.models import DocumentVersion


@dataclass(frozen=True)
class Skill:
    key: str
    label: str
    description: str
    instructions: str
    document_kind: str
    needs_event: bool = True


SKILLS = {
    skill.key: skill
    for skill in [
        Skill(
            key="claim_notice",
            label="Notice of claim",
            description="A short formal notice that preserves the right to time and money.",
            document_kind=DocumentVersion.Kind.CLAIM,
            instructions="""Draft a formal notice of claim letter about the attached event.
- Describe the event or circumstance and the date the contractor became aware of it, from the records.
- Name the contract clauses that give entitlement and the notice clause, citing each passage.
- State the notice period exactly as the contract words it, and the date it runs from.
- Reserve the contractor's rights to an extension of time and additional payment. Don't quantify them yet.
- Say the contractor will keep contemporaneous records and submit full particulars.
- Keep it short. Use [TO CONFIRM: ...] for any reference, date or name not in the context.""",
        ),
        Skill(
            key="detailed_claim",
            label="Detailed claim",
            description="A structured claim with facts, entitlement, cause and effect, and quantum headings.",
            document_kind=DocumentVersion.Kind.CLAIM,
            instructions="""Draft a fully detailed claim about the attached event, with these sections:
1. Summary of what is claimed.
2. Facts, as a dated chronology citing each record.
3. Contractual entitlement, citing every relevant passage and applying the confirmed priority order.
4. Notices given and whether they met the contract's periods.
5. Cause and effect: how the event delayed or disrupted the works, and what delay analysis is needed.
6. Quantum: the cost headings to price, with [TO CONFIRM: ...] for every figure. Never invent amounts.
7. Records relied on, and records still needed.
Follow the delay and disruption good practice above, and avoid a global claim.""",
        ),
        Skill(
            key="rfi",
            label="Request for information",
            description="Numbered questions to the Engineer, with references and a reply date.",
            document_kind=DocumentVersion.Kind.RFI,
            instructions="""Draft a request for information about the attached event.
- Number each question, and keep each one specific and answerable.
- Reference the drawings, specifications, instructions or letters each question concerns.
- Say why the answer is needed and what work it affects.
- Ask for a reply by [TO CONFIRM: date], and note that a late reply may delay the works.""",
        ),
        Skill(
            key="follow_up",
            label="Follow-up",
            description="A firm chaser on something outstanding, referring to earlier correspondence.",
            document_kind=DocumentVersion.Kind.FOLLOW_UP,
            instructions="""Draft a follow-up letter about what is outstanding on the attached event.
- Refer to the earlier correspondence by date and subject, citing it.
- State what is outstanding and any contract period that has passed or is running, citing the clause.
- Ask for a specific response by [TO CONFIRM: date].
- Reserve the contractor's rights without being hostile.""",
        ),
        Skill(
            key="chronology",
            label="Event chronology",
            description="A dated list of everything that happened on an event, with sources.",
            document_kind=DocumentVersion.Kind.OTHER,
            instructions="""Write a chronology of the attached event.
- One line per record, oldest first: date, who, what happened, and the citation.
- Then list the open due dates, any contract periods that may have been missed, and gaps in the records.""",
        ),
    ]
}


def get_skill(key):
    return SKILLS.get(key) if key else None
