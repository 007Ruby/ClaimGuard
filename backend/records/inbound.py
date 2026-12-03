"""The URL an inbound email service posts to. It's reached by a secret in the URL, not a signed-in user."""
import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from projects.forwarding import find_mailbox
from records.email_parsing import UnreadableEmail
from records.intake import receive_email

MAX_EMAIL_BYTES = 25 * 1024 * 1024


def _raw_email(request, body):
    """Accept a raw email, or JSON with a RawEmail field (Postmark's format with raw content turned on)."""
    if request.content_type == "application/json":
        try:
            raw = json.loads(body).get("RawEmail")
        except (ValueError, AttributeError):
            raw = None
        return raw.encode() if isinstance(raw, str) else None
    return body


# No session or CSRF: the caller is an email service, and the secret in the URL is what lets it in.
@csrf_exempt
@require_POST
def inbound_email(request, token):
    mailbox = find_mailbox(token)
    if mailbox is None:
        return JsonResponse({"detail": "Not found."}, status=404)
    if int(request.META.get("CONTENT_LENGTH") or 0) > MAX_EMAIL_BYTES:
        return JsonResponse({"detail": "The email is larger than 25 MB."}, status=413)
    raw = _raw_email(request, request.read(MAX_EMAIL_BYTES))
    if raw is None:
        return JsonResponse({"detail": "Send the raw email, or JSON with a RawEmail field."}, status=400)
    try:
        _, created = receive_email(mailbox, raw)
    except UnreadableEmail as error:
        return JsonResponse({"detail": str(error)}, status=400)
    return JsonResponse({"status": "received" if created else "duplicate"})
