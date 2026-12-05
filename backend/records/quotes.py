"""Checks that a contract quote is real. Used to reject AI suggestions that misquote the contract."""
import re

UNITS = (
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
    "seventeen eighteen nineteen"
).split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()


def normalise(text):
    return " ".join(text.split()).lower()


def quote_in(text, quote):
    """True when the quote appears in the text, ignoring spacing, line breaks and letter case."""
    wanted = normalise(quote)
    return bool(wanted) and wanted in normalise(text)


def in_words(number):
    if number < 20:
        return UNITS[number]
    tens, units = divmod(number, 10)
    return TENS[tens - 2] + (f"-{UNITS[units]}" if units else "")


def states_period(quote, days):
    """True when the quote itself gives the number of days, as digits or words, such as 56 or fifty-six."""
    text = normalise(quote)
    if re.search(rf"(?<!\d){days}(?!\d)", text):
        return True
    if days >= 100:
        return False
    words = in_words(days)
    return words in text or words.replace("-", " ") in text
