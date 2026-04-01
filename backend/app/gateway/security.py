import hmac
import os

from fastapi import HTTPException, Request


def _get_admin_token() -> str | None:
    token = os.environ.get("DEERFLOW_ADMIN_TOKEN")
    if token is None:
        return None
    token = token.strip()
    return token or None


def require_admin(request: Request) -> None:
    expected = _get_admin_token()
    if expected is None:
        return

    provided = (request.headers.get("x-deerflow-admin-token") or "").strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=403, detail="Admin token required")

