
import json
import urllib.parse
import urllib.request
import urllib.error

from django.conf import settings
from rest_framework import status
from rest_framework.response import Response


def verify_turnstile_request(request):
    """
    Validate a Cloudflare Turnstile token server-side.
    Returns None when valid, otherwise a DRF Response.
    """

    secret = str(
        getattr(settings, "TURNSTILE_SECRET_KEY", "") or ""
    ).strip()

    token = str(
        request.data.get("turnstile_token", "") or ""
    ).strip()

    if not secret:
        return Response(
            {
                "detail": "Bot protection is not configured on the server."
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    if not token:
        return Response(
            {
                "detail": "Please complete the security verification and try again."
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    payload = {
        "secret": secret,
        "response": token,
    }

    remote_ip = request.META.get("REMOTE_ADDR")

    if remote_ip:
        payload["remoteip"] = remote_ip

    body = urllib.parse.urlencode(payload).encode("utf-8")

    req = urllib.request.Request(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        data=body,
        headers={
            "Content-Type": "application/x-www-form-urlencoded"
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=8) as response:
            result = json.loads(
                response.read().decode("utf-8")
            )

    except (
        urllib.error.URLError,
        TimeoutError,
        ValueError,
    ):
        return Response(
            {
                "detail": "Unable to verify the security challenge. Please try again."
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    if not result.get("success"):
        return Response(
            {
                "detail": "Security verification failed or expired. Please try again."
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    expected_hostname = str(
        getattr(
            settings,
            "TURNSTILE_EXPECTED_HOSTNAME",
            ""
        ) or ""
    ).strip().lower()

    actual_hostname = str(
        result.get("hostname", "")
    ).strip().lower()

    if (
        expected_hostname
        and actual_hostname != expected_hostname
    ):
        return Response(
            {
                "detail": "Security verification hostname mismatch."
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    return None
