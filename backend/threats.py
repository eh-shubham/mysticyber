import json
import re
import threading
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

FEED_URL = "https://fmcybersecurity.com/api/attacks"
SOURCE_URL = "https://fmcybersecurity.com/en/insights/attacks/"
SOURCE_NAME = "FM CyberSecurity"
LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/"
MAX_RESPONSE_BYTES = 2 * 1024 * 1024
COUNTRY_PATTERN = re.compile(r"^[A-Z]{2}$")
PRIORITY_COUNTRIES = {"IN", "US", "CA", "CN", "RU"}
ATTACK_TYPES = {
    "ransomware": "Ransomware",
    "ddos": "DDoS",
    "data-breach": "Data breach",
    "data-leak": "Data leak",
    "phishing-bec": "Phishing / BEC",
    "ot-attack": "OT attack",
    "insider": "Insider",
    "state-operation": "State operation",
    "privacy-incident": "Privacy incident",
    "defacement": "Website defacement",
}
NOTICE = "Publicly reported attacks by affected country. Countries show reported victims, not attacker origin or a confirmed attack path."
ATTRIBUTION = "Source: FM CyberSecurity, Cyberattacks worldwide (CC BY 4.0)"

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


def clean_text(value, max_length):
    text = str(value or "").strip()
    if any(ord(char) < 32 or ord(char) == 127 for char in text):
        return ""
    return text[:max_length]


def normalize_timestamp(value):
    text = str(value or "").strip()
    if not text:
        raise ValueError("Missing attack date")
    parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.isoformat()


def normalize_report_url(value):
    url = str(value or "").strip()
    if len(url) > 500 or "\\" in url or any(ord(char) < 32 or ord(char) == 127 for char in url):
        return ""
    try:
        parts = urlsplit(url)
        hostname = (parts.hostname or "").lower()
    except ValueError:
        return ""
    if parts.scheme.lower() != "https" or hostname not in {"fmcybersecurity.com", "www.fmcybersecurity.com"}:
        return ""
    if parts.username or parts.password:
        return ""
    return url


def normalize_events(payload, max_events):
    if not isinstance(payload, dict) or not isinstance(payload.get("attacks"), list):
        raise ValueError("Unexpected threat feed format")
    events = []
    seen = set()
    for raw in payload["attacks"]:
        if not isinstance(raw, dict):
            continue
        raw_countries = raw.get("countries")
        if not isinstance(raw_countries, list):
            continue
        countries = []
        for value in raw_countries:
            code = str(value or "").strip().upper()
            if code == "EU" or not COUNTRY_PATTERN.fullmatch(code):
                continue
            if code not in countries:
                countries.append(code)
        if not countries:
            continue
        attack_type = str(raw.get("attackType", "")).strip()
        if attack_type not in ATTACK_TYPES:
            continue
        try:
            attack_time = normalize_timestamp(raw.get("date"))
        except (TypeError, ValueError, OverflowError):
            continue
        event_id = clean_text(raw.get("id"), 200)
        if not event_id or event_id in seen:
            continue
        seen.add(event_id)
        events.append({
            "id": event_id,
            "date": clean_text(raw.get("date"), 10),
            "countries": countries[:12],
            "type": attack_type,
            "typeLabel": ATTACK_TYPES[attack_type],
            "attackTime": attack_time,
            "confirmed": raw.get("confirmed") is True,
            "title": clean_text(raw.get("title"), 200),
            "url": normalize_report_url(raw.get("url")),
        })
    events.sort(key=lambda event: not PRIORITY_COUNTRIES.intersection(event["countries"]))
    return events[:max_events]


def fetch_payload():
    from_date = (datetime.now(timezone.utc) - timedelta(days=90)).date().isoformat()
    query = urlencode({"from": from_date, "limit": 500, "lang": "en"})
    request = Request(
        f"{FEED_URL}?{query}",
        headers={"Accept": "application/json", "User-Agent": "Mysticyber-ThreatMap/1.0"},
    )
    with urlopen(request, timeout=15) as response:
        if response.status != 200:
            raise ValueError("Threat feed returned an unsuccessful response")
        raw = response.read(MAX_RESPONSE_BYTES + 1)
    if len(raw) > MAX_RESPONSE_BYTES:
        raise ValueError("Threat feed response is too large")
    payload = json.loads(raw)
    if not isinstance(payload, dict):
        raise ValueError("Unexpected threat feed format")
    return payload


def response_metadata(settings):
    return {
        "enabled": setting_int(settings, "threatMapEnabled", 1, 0, 1) == 1,
        "source": SOURCE_NAME,
        "sourceUrl": SOURCE_URL,
        "license": "CC BY 4.0",
        "licenseUrl": LICENSE_URL,
        "attribution": ATTRIBUTION,
        "refreshSeconds": setting_int(settings, "threatRefreshSeconds", 300, 5, 300),
        "maxEvents": setting_int(settings, "threatMaxEvents", 100, 10, 200),
        "notice": NOTICE,
    }


def unavailable_response(settings, message):
    return {
        **response_metadata(settings),
        "status": "unavailable",
        "fetchedAt": utc_now(),
        "events": [],
        "error": message,
    }


def get_threat_feed(settings=None):
    settings = settings or {}
    refresh_seconds = setting_int(settings, "threatRefreshSeconds", 300, 5, 300)
    max_events = setting_int(settings, "threatMaxEvents", 100, 10, 200)
    enabled = setting_int(settings, "threatMapEnabled", 1, 0, 1) == 1
    if not enabled:
        return {
            **response_metadata(settings),
            "enabled": False,
            "status": "disabled",
            "events": [],
        }
    cache_key = max_events
    now = time.time()
    with _lock:
        if _cache["data"] is not None and _cache["key"] == cache_key and now - _cache["stored_at"] < refresh_seconds:
            return _cache["data"]
        try:
            payload = fetch_payload()
            events = normalize_events(payload, max_events)
            data = {
                **response_metadata(settings),
                "enabled": True,
                "status": "live" if events else "empty",
                "fetchedAt": utc_now(),
                "feedUpdated": clean_text(payload.get("updated"), 30),
                "events": events,
            }
            _cache.update({"key": cache_key, "data": data, "stored_at": now})
            return data
        except Exception:
            if _cache["data"] is not None and _cache["key"] == cache_key:
                stale = dict(_cache["data"])
                stale["status"] = "stale"
                stale["warning"] = "Showing the last successfully retrieved feed."
                return stale
            return unavailable_response(settings, "The FM CyberSecurity threat feed is temporarily unavailable.")


def reset_cache():
    with _lock:
        _cache.update({"key": None, "data": None, "stored_at": 0.0})
