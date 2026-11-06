from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent


def test_setup_guide_mentions_every_environment_variable():
    guide = (ROOT / "SETUP.md").read_text()
    example = (ROOT / "backend" / ".env.example").read_text()
    names = [line.split("=")[0] for line in example.splitlines() if "=" in line and not line.startswith("#")]
    assert names
    for name in names:
        assert name in guide, f"{name} is missing from SETUP.md"
