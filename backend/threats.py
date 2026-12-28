import json
import re
import threading
import time
from datetime import datetime, timezone
from urllib.request import Request, urlopen

FEED_URL = "https://livethreatmap.radware.com/api/map/attacks?limit=2"
SOURCE_URL = "https://livethreatmap.radware.com/"
SOURCE_NAME = "Radware Live Threat Map"
MAX_RESPONSE_BYTES = 64 * 1024
COUNTRY_PATTERN = re.compile(r"^[A-Z]{2}$")
ATTACK_TYPES = {"scanners", "webAttackers", "intruders", "ddos", "anonymizers"}
WEIGHTS = {"Light", "Medium", "Heavy"}
NOTICE = "Near-real-time country-level events. Locations represent infrastructure, not attacker identity or a confirmed attack path."

_cache = {"key": None, "data": None, "stored_at": 0.0}
_lock = threading.Lock()


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def setting_int(settings, key, default, minimum, maximum):
    try:
        value = int(settings.get(key, default))
    except (TypeError, ValueError):
        value = default
    return max(minimum, min(value, maximum))


def normalize_timestamp(value):
    text = str(value or "").strip()
    if not text:
        raise ValueError("Missing attack time")
    parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.isoformat()


def normalize_events(payload, max_events):
    if not isinstance(payload, list):
        raise ValueError("Unexpected threat feed format")
    events = []
    for batch in payload:
        if not isinstance(batch, list):
            continue
        for raw in batch:
            if not isinstance(raw, dict):
                continue
            source = str(raw.get("sourceCountry", "")).strip().upper()
            destination = str(raw.get("destinationCountry", "")).strip().upper()
            attack_type = str(raw.get("type", "")).strip()
            weight = str(raw.get("weight", "")).strip()
            if not COUNTRY_PATTERN.fullmatch(source) or not COUNTRY_PATTERN.fullmatch(destination):
                continue
            if attack_type not in ATTACK_TYPES or weight not in WEIGHTS:
                continue
            try:
                attack_time = normalize_timestamp(raw.get("attackTime"))
            except (TypeError, ValueError):
                continue
            events.append({
                "sourceCountry": source,
                "destinationCountry": destination,
                "type": attack_type,
                "weight": weight,
                "attackTime": attack_time,
            })
            if len(events) >= max_events:
                return events
    return events


def fetch_payload():
    request = Request(
        FEED_URL,
        headers={"Accept": "application/json", "User-Agent": "Mysticyber-ThreatMap/1.0"},
    )
    with urlopen(request, timeout=10) as response:
        raw = response.read(MAX_RESPONSE_BYTES + 1)
    if len(raw) > MAX_RESPONSE_BYTES:
        raise ValueError("Threat feed response is too large")
    return json.loads(raw)


def unavailable_response(settings, message):
    return {
        "enabled": setting_int(settings, "threatMapEnabled", 1, 0, 1) == 1,
        "status": "unavailable",
        "source": SOURCE_NAME,
        "sourceUrl": SOURCE_URL,
        "fetchedAt": utc_now(),
        "events": [],
        "refreshSeconds": setting_int(settings, "threatRefreshSeconds", 15, 5, 300),
        "maxEvents": setting_int(settings, "threatMaxEvents", 100, 10, 200),
        "error": message,
        "notice": NOTICE,
    }


def get_threat_feed(settings=None):
    settings = settings or {}
    refresh_seconds = setting_int(settings, "threatRefreshSeconds", 15, 5, 300)
    max_events = setting_int(settings, "threatMaxEvents", 100, 10, 200)
    enabled = setting_int(settings, "threatMapEnabled", 1, 0, 1) == 1
    if not enabled:
        return {
            "enabled": False,
            "status": "disabled",
            "events": [],
            "refreshSeconds": refresh_seconds,
            "maxEvents": max_events,
            "notice": NOTICE,
        }
    cache_key = max_events
    now = time.time()
    with _lock:
        if _cache["data"] is not None and _cache["key"] == cache_key and now - _cache["stored_at"] < refresh_seconds:
            return _cache["data"]
        try:
            events = normalize_events(fetch_payload(), max_events)
            data = {
                "enabled": True,
                "status": "live" if events else "empty",
                "source": SOURCE_NAME,
                "sourceUrl": SOURCE_URL,
                "fetchedAt": utc_now(),
                "events": events,
                "refreshSeconds": refresh_seconds,
                "maxEvents": max_events,
                "notice": NOTICE,
            }
            _cache.update({"key": cache_key, "data": data, "stored_at": now})
            return data
        except Exception:
            if _cache["data"] is not None and _cache["key"] == cache_key:
                stale = dict(_cache["data"])
                stale["status"] = "stale"
                stale["warning"] = "Showing the last successfully retrieved feed."
                return stale
            return unavailable_response(settings, "The Radware threat feed is temporarily unavailable.")


def reset_cache():
    with _lock:
        _cache.update({"key": None, "data": None, "stored_at": 0.0})
