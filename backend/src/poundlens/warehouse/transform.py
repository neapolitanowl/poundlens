"""Apply the observed contracts without dropping repeated or unmatched lines."""

import csv
import hashlib
import json
from collections import defaultdict
from datetime import date, datetime

from poundlens.contracts.ipsa import (
    CONTRACTS, MISSING_MARKERS, ContractError, date_format, match_header, parse_candidate_pennies,
)
from poundlens.discovery.ipsa import file_sha256

from .schema import CLAIM_AMOUNTS, DISCLOSURES, FINANCE, SPEND


def item_values(raw):
    """A source cell can hold several ordered amounts or a qualified value."""
    value = raw.strip()
    if not value:
        return [("blank", None)]
    folded = value.casefold()
    if folded in MISSING_MARKERS:
        return [("marker", None)]
    if folded == "amount not specified":
        return [("unspecified", None)]
    if folded == "cancelled (not required)":
        return [("cancelled", None)]
    suffix = " (per financial year)"
    if folded.endswith(suffix):
        return [("annual_rate", parse_candidate_pennies(value[:-len(suffix)]))]
    return [("amount", parse_candidate_pennies(token)) for token in value.split(";")]


def insert_batch(db, buffers):
    """Bind a whole batch as JSON to avoid per-cell Python/DuckDB conversion."""
    for table, rows in buffers.items():
        # Only fixed internal table names appear in SQL. DuckDB supplies the types.
        columns = db.execute(f"DESCRIBE {table}").fetchall()
        schema = {col[0]: col[1] for col in columns}
        records = [dict(zip(schema, row, strict=True)) for row in rows]
        payload = json.dumps(records, ensure_ascii=False, default=date.isoformat)
        db.execute(
            f"INSERT INTO {table} SELECT unnest(from_json_strict(?, ?), recursive := true)",
            [payload, json.dumps([schema])],
        )
    buffers.clear()


def required(row, key):
    text = row[key].strip()
    if not text or text.casefold() in MISSING_MARKERS:
        raise ContractError(f"Missing {key}")
    return text


def amount(row, key):
    try:
        return parse_candidate_pennies(row[key])
    except (ValueError, ArithmeticError) as exc:
        raise ContractError(f"Unrecognised amount in {key}") from exc


def stage_annual(buffers, key, source, row):
    member = required(row, "ipsa_p_id")
    base = (*key, source.financial_year, member, required(row, "mp_name"),
            required(row, "constituency"))
    if source.dataset == "total_spend":
        values = []
        for field in SPEND:
            text = row[field].strip()
            if not text or text.casefold() in MISSING_MARKERS:
                reason = "blank" if not text else "marker"
                buffers["missing_spend"].append((*key, field, row[field], reason))
                values.append(None)
            else:
                values.append(amount(row, field))
        buffers["annual_spend"].append((*base, *values))
        return

    buffers["annual_finance"].append((*base, *(amount(row, name) for name in FINANCE)))
    for field in DISCLOSURES:
        try:
            items = item_values(row[field])
        except (ValueError, ArithmeticError) as exc:
            raise ContractError(f"Unrecognised financial disclosure in {field}") from exc
        for index, (kind, value) in enumerate(items, 1):
            buffers["financial_items"].append((
                *key, source.financial_year, member, field, index, kind, row[field],
                value, len(items) > 1,
            ))


def claim_line(key, source, row, cells):
    year_code = required(row, "source_year")
    if year_code != source.download_year:
        raise ContractError("Source year disagrees with the file year")
    raw_date = required(row, "claim_date_raw")
    fmt = date_format(raw_date)
    if not fmt:
        raise ContractError("Unrecognised claim date")
    day = datetime.strptime(raw_date, fmt).date()
    start = int(source.financial_year[:4])
    outside = not date(start, 4, 1) <= day < date(start + 1, 4, 1)
    status = required(row, "status")
    if status not in {"Paid", "Not Paid", "Repaid"}:
        raise ContractError("Unrecognised status")
    # Hash all 24 untrimmed source fields. Preserve each occurrence regardless of this hash.
    fingerprint = hashlib.sha256(json.dumps(cells, ensure_ascii=False).encode("utf-8")).hexdigest()
    return (
        *key, source.financial_year, year_code, required(row, "parliamentary_id"),
        required(row, "claim_number"), day, required(row, "mp_name"), required(row, "constituency"),
        required(row, "category"), row["cost_type"].strip(), status,
        *(amount(row, field) for field in CLAIM_AMOUNTS), outside, fingerprint,
    )


def stage_source(db, source, entry, path):
    profile = entry["profile"]
    encoding = profile["encoding"]
    if encoding not in {"utf-8-sig", "cp1252"}:
        raise ContractError("Unsupported encoding")
    db.execute("INSERT INTO sources VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
        source.id, source.financial_year, entry["sha256"], source.url, entry["acquisition"],
        entry["retrieved_at_utc"], profile["records"], entry["publication_note"],
    ])
    contract = CONTRACTS[source.dataset]
    fields = [field.name for field in contract]
    buffers = defaultdict(list)
    count = 0
    with path.open(encoding=encoding, newline="") as handle:
        reader = csv.reader(handle, strict=True)
        match_header(next(reader, []), contract)
        for cells in reader:
            if not any(value.strip() for value in cells):
                continue
            count += 1
            key = (source.id, count)
            if len(cells) != len(fields):
                raise ContractError(f"{source.id} row {count} has the wrong number of fields")
            row = dict(zip(fields, cells, strict=True))
            try:
                if source.dataset == "business_costs":
                    buffers["claim_lines"].append(claim_line(key, source, row, cells))
                else:
                    stage_annual(buffers, key, source, row)
            except ContractError as exc:
                raise ContractError(f"{source.id} row {count} — {exc}") from exc
            if count % 2048 == 0:
                insert_batch(db, buffers)
        insert_batch(db, buffers)
    if not count or count != profile["records"] or file_sha256(path) != entry["sha256"]:
        raise ContractError(f"Source changed during import or has no records for {source.id}")
