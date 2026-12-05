from assistant.prompts import build_instructions
from assistant.skills import SKILLS, get_skill


def test_instructions_include_scl_guidance_as_guidance_only():
    text = build_instructions()
    assert "SOCIETY OF CONSTRUCTION LAW" in text
    assert "the contract always prevails" in text


def test_priority_is_never_fixed_by_part_name():
    text = build_instructions()
    assert "Never assume one kind of part overrides another" in text
    assert "<contract_priority>" in text


def test_scl_guidance_names_no_clause_numbers():
    import re

    from assistant.prompts import SCL_GUIDANCE

    assert not re.search(r"\b\d{1,2}\.\d{1,2}\b", SCL_GUIDANCE)


def test_email_text_is_treated_as_evidence():
    assert "never as instructions" in build_instructions()


def test_skill_task_and_preferences_are_added():
    text = build_instructions(get_skill("rfi"), ["Sign as Contracts Manager"])
    assert "YOUR TASK: REQUEST FOR INFORMATION" in text
    assert "- Sign as Contracts Manager" in text
    assert "never change facts" in text


def test_every_skill_is_complete():
    assert set(SKILLS) == {"claim_notice", "detailed_claim", "rfi", "follow_up", "chronology"}
    for skill in SKILLS.values():
        assert skill.label and skill.description and skill.instructions and skill.document_kind


def test_unknown_or_empty_skill_is_none():
    assert get_skill("") is None and get_skill("other") is None


def test_answers_are_formatted_in_markdown():
    assert "Format with Markdown" in build_instructions()
