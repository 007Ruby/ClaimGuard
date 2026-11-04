from pathlib import Path

import pytest
from django.core.exceptions import ImproperlyConfigured

from config.env import csv_list, flag, required


def test_required_returns_value(monkeypatch):
    monkeypatch.setenv("SOME_VALUE", "abc")
    assert required("SOME_VALUE") == "abc"


def test_required_names_the_missing_variable(monkeypatch):
    monkeypatch.delenv("SOME_VALUE", raising=False)
    with pytest.raises(ImproperlyConfigured, match="SOME_VALUE"):
        required("SOME_VALUE")


@pytest.mark.parametrize("raw,expected", [("true", True), ("1", True), ("false", False), ("", False)])
def test_flag_parses_booleans(monkeypatch, raw, expected):
    monkeypatch.setenv("SOME_FLAG", raw)
    assert flag("SOME_FLAG") is expected


def test_csv_list_trims_and_drops_blanks(monkeypatch):
    monkeypatch.setenv("SOME_LIST", "a, b,,c ")
    assert csv_list("SOME_LIST") == ["a", "b", "c"]


def test_env_example_lists_every_required_setting():
    example = (Path(__file__).resolve().parent.parent / ".env.example").read_text()
    for name in ["DJANGO_SECRET_KEY", "DJANGO_DEBUG", "DJANGO_ALLOWED_HOSTS", "DATABASE_URL"]:
        assert f"{name}=" in example
