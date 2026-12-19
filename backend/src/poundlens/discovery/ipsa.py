"""Acquire and profile official IPSA CSVs without assuming their data contracts."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import sys
import tempfile
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from http.client import HTTPException
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

PUBLICATION_URL = "https://www.theipsa.org.uk/mp-staffing-business-costs/annual-publications"
DOWNLOAD_URL = "https://www.theipsa.org.uk/api/download"
DEFAULT_MAX_BYTES = 250 * 1024 * 1024
CHUNK_SIZE = 1024 * 1024


@dataclass(frozen=True)
class Source:
    dataset: str
    financial_year: str
    download_type: str
    download_year: str
    publication_note: str

    @property
    def id(self) -> str:
        return f"{self.dataset}_{self.financial_year}"

    @property
    def filename(self) -> str:
        return f"{self.id}.csv"

    @property
    def url(self) -> str:
        return f"{DOWNLOAD_URL}?type={self.download_type}&year={self.download_year}"


SOURCES = (
    Source("total_spend", "2025-26", "totalSpend", "25_26", "annual published"),
    Source("financial_data", "2025-26", "otherInfo", "25_26", "annual published"),
    Source("business_costs", "2025-26", "individualBusinessCosts", "25_26",
           "recent year; may be revised"),
    Source("business_costs", "2026-27", "individualBusinessCosts", "26_27",
           "current incomplete year; may be revised"),
)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(CHUNK_SIZE), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _copy_limited(stream, destination: Path, max_bytes: int) -> str:
    digest = hashlib.sha256()
    size = 0
    with destination.open("wb") as output:
        while chunk := stream.read(CHUNK_SIZE):
            size += len(chunk)
            if size > max_bytes:
                raise ValueError(f"File exceeds configured limit of {max_bytes} bytes")
            digest.update(chunk)
            output.write(chunk)
    if size == 0:
        raise ValueError("Empty source file")
    return digest.hexdigest()


def _profile_with_encoding(path: Path, encoding: str) -> dict:
    with path.open("r", encoding=encoding, newline="") as stream:
        reader = csv.reader(stream, strict=True)
        try:
            columns = next(reader)
        except StopIteration as exc:
            raise ValueError("CSV has no header") from exc
        if len(columns) < 2 or not any(column.strip() for column in columns):
            raise ValueError("Expected a multi-column CSV header")

        duplicate_headers = sorted(
            name for name, count in Counter(columns).items() if count > 1
        )
        empty_counts = [0] * len(columns)
        widths: Counter[int] = Counter()
        records = 0
        blank_rows = 0
        matching_width = 0

        try:
            for row in reader:
                if not row or not any(cell.strip() for cell in row):
                    blank_rows += 1
                    continue
                records += 1
                widths[len(row)] += 1
                if len(row) == len(columns):
                    matching_width += 1
                    for index, cell in enumerate(row):
                        if not cell.strip():
                            empty_counts[index] += 1
        except csv.Error as exc:
            raise ValueError(
                f"Strict CSV parsing failed at physical line {reader.line_num:,} "
                f"after {records:,} data records: {exc}"
            ) from exc

    # Never copy values from records into the profiling report.
    return {
        "encoding": encoding,
        "delimiter": ",",
        "column_count": len(columns),
        "columns": columns,
        "duplicate_headers": duplicate_headers,
        "blank_header_indices": [i for i, column in enumerate(columns) if not column.strip()],
        "records": records,
        "blank_rows": blank_rows,
        "matching_header_width": matching_width,
        "nonmatching_width_records": records - matching_width,
        "record_width_counts": {str(width): count for width, count in sorted(widths.items())},
        "column_statistics": [
            {
                "index": i,
                "name": column,
                "blank_or_whitespace": empty_counts[i],
                "nonblank": matching_width - empty_counts[i],
            }
            for i, column in enumerate(columns)
        ],
    }


def profile_csv(path: Path) -> dict:
    """Inspect CSV structure with strict CSV parsing, retaining headers exactly."""
    with path.open("rb") as stream:
        prefix = stream.read(512).lstrip(b"\xef\xbb\xbf \t\r\n").lower()
    if not prefix or prefix.startswith((b"<!doctype html", b"<html", b"<?xml", b"pk\x03\x04", b"{", b"[")):
        raise ValueError(f"{path.name} is empty, HTML, XML, JSON or a ZIP archive rather than a CSV")
    if b"\x00" in prefix:
        raise ValueError(f"{path.name} appears to be binary or an unsupported encoding")

    for encoding in ("utf-8-sig", "cp1252"):
        try:
            return _profile_with_encoding(path, encoding)
        except UnicodeDecodeError:
            continue
    raise ValueError(f"{path.name}: unable to decode as UTF-8 or Windows-1252")


def acquire(source: Source, destination: Path, local_dir: Path | None, max_bytes: int) -> dict:
    """Fetch into a temporary file; do not modify a previous snapshot."""
    if local_dir is not None:
        local_file = local_dir / source.filename
        with local_file.open("rb") as stream:
            checksum = _copy_limited(stream, destination, max_bytes)
        return {"sha256": checksum, "acquisition": "manual_file",
                "final_url": None, "content_type": None, "last_modified": None}

    request = Request(source.url, headers={
        "User-Agent": "PoundLens/0.1 (official public data discovery)",
        "Accept": "text/csv,application/octet-stream,*/*",
    })
    with urlopen(request, timeout=120) as response:
        if response.headers.get_content_type() in {"text/html", "application/json"}:
            raise ValueError(f"{source.id}: endpoint returned HTML or JSON instead of CSV")
        if not response.geturl().startswith("https://"):
            raise ValueError("Refusing a non-HTTPS final download URL")
        checksum = _copy_limited(response, destination, max_bytes)
        return {
            "sha256": checksum,
            "acquisition": "official_http",
            "final_url": response.geturl(),
            "content_type": response.headers.get("Content-Type"),
            "last_modified": response.headers.get("Last-Modified"),
        }


def run_discovery(repo_root: Path, local_dir: Path | None = None,
                  max_bytes: int = DEFAULT_MAX_BYTES) -> Path:
    root = repo_root.resolve()
    raw_root = root / "data" / "raw" / "ipsa"
    manifests = root / "data" / "manifests" / "ipsa"
    raw_root.mkdir(parents=True, exist_ok=True)
    manifests.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    results = []

    for source in SOURCES:
        print(f"Profiling {source.id} ...", flush=True)
        directory = raw_root / source.financial_year / source.dataset
        directory.mkdir(parents=True, exist_ok=True)
        result = {
            "source_id": source.id,
            "dataset": source.dataset,
            "financial_year": source.financial_year,
            "publication_note": source.publication_note,
            "publication_url": PUBLICATION_URL,
            "source_url": source.url,
            "status": "failed",
        }
        step = "acquisition"

        try:
            with tempfile.TemporaryDirectory(prefix=".download-", dir=directory) as temp:
                downloaded = Path(temp) / "source.csv"
                metadata = acquire(source, downloaded, local_dir, max_bytes)
                result.update(metadata)
                result["retrieved_at_utc"] = utc_now()
                result["size_bytes"] = downloaded.stat().st_size
                step = "raw_snapshot"
                snapshot = directory / f"{metadata['sha256']}.csv"

                # Preserve the acquired bytes before attempting validation. A malformed
                # source remains available for investigation and repeatable diagnostics.
                if snapshot.exists():
                    if file_sha256(snapshot) != metadata["sha256"]:
                        raise ValueError(f"Existing snapshot has a checksum mismatch: {snapshot}")
                else:
                    os.replace(downloaded, snapshot)
                result["raw_path"] = str(snapshot.relative_to(root))

                step = "structural_profile"
                profile = profile_csv(snapshot)
                result["profile"] = profile
                result["status"] = "profiled"
                print(f"  records={profile['records']:,}, "
                      f"columns={profile['column_count']}, "
                      f"nonmatching_width={profile['nonmatching_width_records']:,}")
                print("  headers: " + " | ".join(profile["columns"]))
                print(f"  SHA-256: {metadata['sha256']}")

        except (OSError, URLError, HTTPException, ValueError, csv.Error) as exc:
            result["failure_stage"] = step
            result["error"] = {"type": type(exc).__name__, "message": str(exc)}
            print(f"  FAILED ({step}): {exc}", file=sys.stderr, flush=True)
            if "raw_path" in result:
                print(f"  Preserved snapshot: {result['raw_path']}", flush=True)

        results.append(result)

    report = manifests / f"discovery-{timestamp}.json"
    manifest = {
        "schema_version": 1,
        "generated_at_utc": utc_now(),
        "stage": "discovery_only_not_validated_for_publication",
        "status": "all_profiled" if all(
            entry["status"] == "profiled" for entry in results
        ) else "incomplete",
        "summary": {
            "sources_profiled": sum(entry["status"] == "profiled" for entry in results),
            "sources_failed": sum(entry["status"] == "failed" for entry in results),
        },
        "sources": results,
    }
    with report.open("x", encoding="utf-8") as output:
        json.dump(manifest, output, ensure_ascii=False, indent=2)
        output.write("\n")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=Path.cwd())
    parser.add_argument("--local-dir", type=Path,
                        help="Profile manually downloaded CSVs using the documented filenames.")
    parser.add_argument("--max-mib", type=int, default=250,
                        help="Maximum permitted size per source file in MiB (default 250).")
    args = parser.parse_args()
    if args.max_mib < 1:
        parser.error("--max-mib must be positive")
    if not (args.repo_root / "backend" / "src" / "poundlens").is_dir():
        parser.error("--repo-root must be the PoundLens checkout")
    try:
        report = run_discovery(args.repo_root, args.local_dir, args.max_mib * 1024 * 1024)
    except (OSError, URLError, ValueError, csv.Error) as exc:
        print(f"Discovery failed: {exc}", file=sys.stderr)
        print("No successful full-run manifest was published. Any previously "
              "captured snapshots remain intact.", file=sys.stderr)
        return 1
    manifest = json.loads(report.read_text(encoding="utf-8"))
    summary = manifest["summary"]
    print(f"Discovery manifest: {report}")
    print(f"Sources profiled: {summary['sources_profiled']}; "
          f"sources failed: {summary['sources_failed']}")
    print("Discovery is not a data validation or publication approval.")
    if manifest["status"] != "all_profiled":
        print("Discovery incomplete. No publication approval granted.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
