"""Owner-scoped PostgREST access. Only explicitly consented records are persisted."""
from time import monotonic
from uuid import UUID

import httpx
from fastapi import HTTPException
from app.core.config import settings
from app.schemas.scan import ScanRecord

# Short-lived results for immediate reporting, never included in account history.
_recent = {}


def expire():
    now = monotonic()
    for key, (deadline, _) in list(_recent.items()):
        if deadline <= now:
            _recent.pop(key, None)


class ScanStore:
    def __init__(self, owner, headers=None):
        self.owner = owner
        self.headers = headers
        expire()

    async def request(self, method, table="scans", **kwargs):
        url = settings.supabase_url.rstrip("/") + "/rest/v1/" + table
        headers = {**self.headers, **kwargs.pop("headers", {})}
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.request(method, url, headers=headers, **kwargs)
                response.raise_for_status()
                return response.json() if response.content else None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(503, "Supabase scan history is unavailable.")

    async def save(self, record: ScanRecord):
        if not record.consent_to_store or record.is_demo or record.quality_status == "rejected":
            if len(_recent) >= 8:
                _recent.pop(next(iter(_recent)))
            _recent[self.owner, record.id] = (monotonic() + 900, record)
            return
        if not self.headers:
            raise HTTPException(401, "Sign in to save scans.")
        await self.request("POST", "profiles", json={"id": self.owner},
                           headers={"Prefer": "resolution=ignore-duplicates"})
        await self.request("POST", json={
            "id": record.id, "user_id": self.owner, "created_at": record.created_at,
            "analysis_status": record.analysis_status, "quality_status": record.quality_status,
            "model_version": record.model_version, "processing_time": record.processing_time_ms,
            "result": record.model_dump(mode="json", exclude={"image_url", "heatmap_url"}),
            "image_data": record.image_url, "heatmap_data": record.heatmap_url,
        })

    def filters(self, scan_id):
        try:
            return {"id": "eq." + str(UUID(scan_id)), "user_id": "eq." + self.owner}
        except ValueError:
            raise HTTPException(404, "Scan not found.")

    async def history(self):
        if not self.headers:
            return []
        records = []
        while True:
            rows = await self.request("GET", params={
                "user_id": "eq." + self.owner, "select": "id,result", "result": "not.is.null",
                "order": "created_at.desc,id.desc", "limit": 100, "offset": len(records),
            })
            for row in rows:
                records.append(ScanRecord.model_validate({
                    **row["result"], "id": row["id"], "image_url": "", "heatmap_url": None,
                }))
            if len(rows) < 100:
                return records

    async def get(self, scan_id):
        cached = _recent.get((self.owner, scan_id))
        if cached:
            return cached[1]
        if self.headers:
            rows = await self.request("GET", params={
                **self.filters(scan_id), "select": "id,result,image_data,heatmap_data",
            })
            if rows and rows[0]["result"]:
                row = rows[0]
                return ScanRecord.model_validate({
                    **row["result"], "id": row["id"], "image_url": row["image_data"],
                    "heatmap_url": row["heatmap_data"],
                })
        return None

    async def delete(self, scan_id):
        if _recent.pop((self.owner, scan_id), None):
            return
        if self.headers and await self.request(
            "DELETE", params={**self.filters(scan_id), "select": "id"},
            headers={"Prefer": "return=representation"},
        ):
            return
        raise HTTPException(404, "Scan not found.")
