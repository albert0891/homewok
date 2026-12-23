"""A made-up Gemini for tests, behind the real google-genai library.

Only the network is faked: the library builds its request and reads the answer
exactly as it does with Google, so a test sees what the server will really get.
"""

import json

import httpx2

from app.gemini import Gemini


def completed(answer, *, tokens_in=800, tokens_out=100, thought=0, status="completed"):
    """Gemini's answer to one request, with `answer` as the model's text."""
    text = answer if isinstance(answer, str) else json.dumps(answer)
    output = {"type": "model_output", "content": [{"type": "text", "text": text}]}
    return _interaction([output], status, tokens_in, tokens_out, thought)


def asks_for(*tools):
    """Gemini asking for tools by name. Each call's id is "call-" and the name."""
    # Real answers start with a thought, whose signature has to be sent back.
    steps = [{"type": "thought", "signature": "c2lnbmVk"}]
    steps += [
        {"type": "function_call", "id": f"call-{tool}", "name": tool, "arguments": {}}
        for tool in tools
    ]
    return _interaction(steps, "requires_action", 800, 100, 0)


def _interaction(steps, status, tokens_in, tokens_out, thought):
    return httpx2.Response(
        200,
        json={
            "id": "interaction-1",
            "object": "interaction",
            "model": "gemini-3.5-flash-lite",
            "status": status,
            "created": "2026-12-21T12:00:00Z",
            "updated": "2026-12-21T12:00:01Z",
            "steps": steps,
            "usage": {
                "total_input_tokens": tokens_in,
                "total_output_tokens": tokens_out,
                "total_thought_tokens": thought,
            },
        },
    )


def error(status, message="something went wrong"):
    """One of Google's error answers, such as 503 when the model is busy."""
    return httpx2.Response(status, json={"error": {"code": status, "message": message}})


class FakeGemini:
    """Answers every request with the next of `answers`, and keeps the requests.

    An answer is a response from `completed`, `asks_for`, or `error`, or an exception such as
    httpx2.ReadTimeout, which is raised as if the network had failed.
    """

    def __init__(self, *answers, model="gemini-3.5-flash-lite"):
        self._answers = list(answers)
        self.requests = []
        transport = httpx2.MockTransport(self._answer)
        self.gemini = Gemini(
            api_key="test-key",
            model=model,
            http_client=httpx2.Client(transport=transport),
        )

    def _answer(self, request):
        self.requests.append(request)
        answer = self._answers.pop(0)
        if isinstance(answer, type) and issubclass(answer, Exception):
            raise answer("made up for the test", request=request)
        return answer

    @property
    def sent(self):
        """What the last request sent to Gemini, as JSON."""
        return json.loads(self.requests[-1].content)
