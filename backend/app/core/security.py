import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional
from fastapi import Header, HTTPException, Request, status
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


async def get_optional_user_id(
    authorization: Optional[str] = Header(default=None),
) -> str:
    """
    Verifies a Supabase Bearer JWT when configured and provided.
    Falls back to 'guest-demo' when unauthenticated so Demonstration Mode
    works without external credentials.
    """
    if not authorization or not authorization.lower().startswith("bearer "):
        return "guest-demo"

    token = authorization.split(" ", 1)[1].strip()
    if not settings.supabase_url or not settings.supabase_publishable_key:
        return "authenticated-local"

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                f"{settings.supabase_url}/auth/v1/user",
                headers={
                    "Authorization": f"Bearer {token}",
                    "apikey": settings.supabase_publishable_key,
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                return str(data.get("id", "authenticated-user"))
    except httpx.HTTPError:
        pass

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
    )
