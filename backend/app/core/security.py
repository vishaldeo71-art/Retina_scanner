import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional
from fastapi import Header, Response, HTTPException, Request, status
import httpx
from app.core.config import settings

_RATE_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)


async def enforce_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _RATE_BUCKETS[client_ip]
    while bucket and now - bucket[0] > 60.0:
        bucket.popleft()
    if len(bucket) >= settings.rate_limit_per_minute:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait before submitting more requests.",
        )
    bucket.append(now)


async def scan_store(request: Request, response: Response, authorization: Optional[str] = Header(None)):
    from app.services.scan_store import ScanStore
    from secrets import token_hex
    from uuid import UUID

    response.headers["Cache-Control"] = "private, no-store"
    if not authorization:
        guest = request.cookies.get("retina_guest")
        if not guest:
            guest = token_hex(32)
            response.set_cookie("retina_guest", guest, httponly=True, samesite="strict",
                                secure=request.url.scheme == "https", max_age=900)
        return ScanStore("guest:" + guest)

    if not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Bearer token required.")
    if not settings.supabase_url or not settings.supabase_publishable_key:
        raise HTTPException(503, "Supabase is not configured.")
    headers = {"Authorization": authorization, "apikey": settings.supabase_publishable_key}
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            res = await client.get(settings.supabase_url.rstrip("/") + "/auth/v1/user", headers=headers)
            if res.status_code in (401, 403):
                raise HTTPException(401, "Invalid or expired session.")
            res.raise_for_status()
            return ScanStore(str(UUID(res.json()["id"])), headers)
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise HTTPException(503, "Could not verify Supabase session.")
