"""
Convex HTTP Client
Talks to the Convex REST API to query & mutate data.
"""
import os
import json
import asyncio
import urllib.request
import urllib.error

def get_convex_url() -> str:
    url = os.environ.get("CONVEX_URL", "")
    if not url:
        raise RuntimeError("[FATAL] CONVEX_URL is not set.")
    return url.rstrip("/")

def _http_post(url: str, data: dict) -> dict:
    payload = json.dumps(data).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = json.loads(resp.read().decode())
            return body
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            err = json.loads(body)
            raise RuntimeError(f"Convex {e.code}: {err.get('message', body)}")
        except (json.JSONDecodeError, KeyError):
            raise RuntimeError(f"Convex HTTP {e.code}: {body}")

async def query(function_path: str, args: dict = {}) -> any:
    """Run a Convex query via the REST HTTP API."""
    loop = asyncio.get_event_loop()
    url = f"{get_convex_url()}/api/query"
    resp = await loop.run_in_executor(
        None,
        lambda: _http_post(url, {"path": function_path, "args": args})
    )
    if resp.get("status") == "success":
        return resp.get("value")
    raise RuntimeError(f"Convex query error: {resp.get('errorMessage', resp)}")

async def mutation(function_path: str, args: dict = {}) -> any:
    """Run a Convex mutation via the REST HTTP API."""
    loop = asyncio.get_event_loop()
    url = f"{get_convex_url()}/api/mutation"
    resp = await loop.run_in_executor(
        None,
        lambda: _http_post(url, {"path": function_path, "args": args})
    )
    if resp.get("status") == "success":
        return resp.get("value")
    raise RuntimeError(f"Convex mutation error: {resp.get('errorMessage', resp)}")
