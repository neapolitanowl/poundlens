"""Acquire and verify versioned UK Parliament history responses."""
import json
import re
import time
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from poundlens.discovery.ipsa import file_sha256

API = "https://members-api.parliament.uk/api/Members/History"
LICENCE = "https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/"
MAX_IDS = 20
MAX_BYTES = 8 * 1024 * 1024


def batches(ids):
    return [ids[i:i+MAX_IDS] for i in range(0, len(ids), MAX_IDS)]


def url_for(ids):
    return API + "?" + urlencode([("ids", i) for i in ids])


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def as_date(value):
    if not isinstance(value, str):
        raise ValueError("Expected a date string")
    return datetime.fromisoformat(value).date()


def interval(row, start_key, end_key):
    start = as_date(row[start_key])
    end = None if row[end_key] is None else as_date(row[end_key])
    if end is not None and end < start:
        raise ValueError("History interval ends before it starts")
    return start, end


def validate(data, ids):
    """Return the returned histories keyed by ID, rejecting duplicate or extra IDs."""
    if not isinstance(data, list):
        raise ValueError("Expected a Parliament history array")
    indexed = {}
    for entry in data:
        value = entry["value"]
        i = value["id"]
        if type(i) is not int or i not in ids or i in indexed:
            raise ValueError("Unexpected or duplicate Parliament member ID")
        for key in ("nameHistory", "houseMembershipHistory", "partyHistory"):
            if not isinstance(value[key], list):
                raise ValueError(f"Member {i} has an invalid {key}")
        for row in value["nameHistory"]:
            interval(row, "startDate", "endDate")
            if not row.get("nameDisplayAs") and not row.get("nameListAs"):
                raise ValueError(f"Member {i} has no usable name")
        for row in value["houseMembershipHistory"]:
            interval(row, "membershipStartDate", "membershipEndDate")
            if row["house"] not in {1, 2}:
                raise ValueError(f"Member {i} has an unrecognised House")
        for row in value["partyHistory"]:
            interval(row, "startDate", "endDate")
            party = row["party"]
            if party is not None and (type(party["id"]) is not int or not party["name"]):
                raise ValueError(f"Member {i} has an invalid party")
        indexed[i] = value
    return indexed


def fetch(ids):
    req = Request(url_for(ids), headers={"Accept": "application/json", "User-Agent": "PoundLens/0.1"})
    for attempt in range(3):
        try:
            with urlopen(req, timeout=45) as response:
                if response.geturl() != req.full_url:
                    raise ValueError("Unexpected redirect from the Parliament API")
                if response.headers.get_content_type() != "application/json":
                    raise ValueError("Parliament did not return JSON")
                body = response.read(MAX_BYTES + 1)
                if not body or len(body) > MAX_BYTES:
                    raise ValueError("Empty or oversized Parliament response")
                return body
        except HTTPError as exc:
            if exc.code not in {429, 500, 502, 503, 504} or attempt == 2:
                raise
            retry = exc.headers.get("Retry-After", "")
            wait = int(retry) if retry.isdecimal() else 2 ** (attempt + 1)
            if wait > 120:
                raise ValueError("Parliament requested a longer wait; retry later") from exc
            time.sleep(wait)
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))


def capture(folder, ids, *, fetch_batch=fetch, progress=print):
    folder.mkdir(parents=True, exist_ok=False)
    entries = []
    for number, group in enumerate(batches(ids), 1):
        progress(f"Parliament history batch {number}/{len(batches(ids))}")
        body = fetch_batch(group)
        retrieved = timestamp()
        file = folder / f"batch-{number:03d}.json"
        file.write_bytes(body)
        returned = validate(json.loads(body), group)
        entries.append({
            "file": file.name, "url": url_for(group), "requested_ids": group,
            "returned_ids": sorted(returned), "retrieved_at_utc": retrieved,
            "sha256": file_sha256(file),
        })
        time.sleep(.35)
    manifest = {"version": 1, "source": API, "licence": LICENCE, "requested_ids": ids, "batches": entries}
    path = folder / "manifest.json"
    path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return path


def load(path, ids):
    manifest = json.loads(path.read_text(encoding="utf-8"))
    if manifest["version"] != 1 or manifest["source"] != API or manifest["requested_ids"] != ids:
        raise ValueError("Parliament snapshot does not match the database's requested IDs")
    entries = manifest["batches"]
    groups = batches(ids)
    if len(entries) != len(groups):
        raise ValueError("Missing Parliament snapshot batches")
    histories = {}
    for number, (entry, group) in enumerate(zip(entries, groups, strict=True), 1):
        expected = f"batch-{number:03d}.json"
        if (entry["file"] != expected or entry["requested_ids"] != group or entry["url"] != url_for(group)
                or not re.fullmatch(r"[0-9a-f]{64}", entry["sha256"])):
            raise ValueError("Unexpected Parliament batch metadata")
        file = path.parent / expected
        if file_sha256(file) != entry["sha256"]:
            raise ValueError(f"Parliament batch checksum mismatch: {file.name}")
        returned = validate(json.loads(file.read_bytes()), group)
        if sorted(returned) != entry["returned_ids"]:
            raise ValueError("Parliament batch disagrees with its manifest")
        if as_date(entry["retrieved_at_utc"]) > datetime.now(timezone.utc).date():
            raise ValueError("Parliament batch date is in the future")
        histories.update(returned)
    # Use a conservative common end date when the retrieval spans several dates.
    as_of = min(as_date(e["retrieved_at_utc"]) for e in entries)
    return manifest, histories, as_of
