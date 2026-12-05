import pytest

from records.quotes import in_words, quote_in, states_period

CLAUSE = "it shall give notice to the Engineer ... not later than 28 days after it became\naware, or should have become aware"


def test_quotes_match_across_spacing_and_case():
    assert quote_in(CLAUSE, "Not later than 28 days after it became aware")
    assert not quote_in(CLAUSE, "not later than 42 days")
    assert not quote_in(CLAUSE, "   ")


@pytest.mark.parametrize("quote,days,expected", [
    ("within 56 (fifty-six) days after", 56, True),
    ("within fifty six days", 56, True),
    ("within twenty-one days", 21, True),
    ("within 28 days", 2, False),
    ("within 128 days", 28, False),
    ("within a reasonable time", 28, False),
])
def test_the_quote_must_state_the_period(quote, days, expected):
    assert states_period(quote, days) is expected


def test_numbers_in_words():
    assert [in_words(n) for n in (7, 14, 42, 90)] == ["seven", "fourteen", "forty-two", "ninety"]
