from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from core.ai import EMBEDDING_DIMENSIONS, AINotConfigured, FakeProvider, OpenAIProvider, get_provider


def cosine(a, b):
    return sum(x * y for x, y in zip(a, b))


def test_tests_use_the_fake_provider():
    assert isinstance(get_provider(), FakeProvider)


def test_missing_key_gives_a_clear_error(settings):
    settings.AI_PROVIDER, settings.OPENAI_API_KEY = "openai", ""
    with pytest.raises(AINotConfigured, match="OPENAI_API_KEY"):
        get_provider()


def test_fake_embeddings_reflect_shared_words():
    question, related, unrelated = FakeProvider().embed(["late drawings", "drawings were late", "crane insurance"])
    assert len(question) == EMBEDDING_DIMENSIONS
    assert cosine(question, related) > cosine(question, unrelated)


@patch("openai.OpenAI")
def test_openai_embeddings_are_batched_with_a_fixed_size(openai_class):
    client = openai_class.return_value
    client.embeddings.create.side_effect = lambda **kwargs: SimpleNamespace(
        data=[SimpleNamespace(embedding=[0.0]) for _ in kwargs["input"]]
    )
    provider = OpenAIProvider("key", "chat-model", "embed-model")
    assert len(provider.embed(["text"] * 70)) == 70
    calls = client.embeddings.create.call_args_list
    assert [len(call.kwargs["input"]) for call in calls] == [64, 6]
    assert calls[0].kwargs["dimensions"] == EMBEDDING_DIMENSIONS
    assert calls[0].kwargs["model"] == "embed-model"


@patch("openai.OpenAI")
def test_openai_completion_sends_instructions_separately(openai_class):
    client = openai_class.return_value
    client.responses.create.return_value = MagicMock(output_text="Answer")
    assert OpenAIProvider("key", "chat-model", "embed-model").complete("Rules", "Question") == "Answer"
    assert client.responses.create.call_args.kwargs == {"model": "chat-model", "instructions": "Rules", "input": "Question"}


@patch("openai.OpenAI")
def test_openai_failures_become_one_error_type(openai_class):
    from openai import APIConnectionError

    from core.ai import AIServiceError

    openai_class.return_value.responses.create.side_effect = APIConnectionError(request=MagicMock())
    with pytest.raises(AIServiceError):
        OpenAIProvider("key", "chat", "embed").complete("rules", "question")
