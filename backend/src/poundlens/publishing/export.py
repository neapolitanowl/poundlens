"""Export static JSON datasets for the website from an enriched DuckDB build.

The website is static-first: this module is the only bridge between the
validated DuckDB warehouse and the Astro frontend. It writes partitioned,
versioned JSON files into apps/web/public/data/ and records a manifest so
every published figure remains traceable to its source build.
"""

import argparse
import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path

import duckdb

DATASET_VERSION = "1"

SPEND_FIELDS = (
    "office_budget_pence", "office_spend_pence", "office_remaining_pence",
    "staffing_budget_pence", "staffing_spend_pence", "staffing_remaining_pence",
    "accommodation_budget_pence", "accommodation_spend_pence",
    "accommodation_remaining_pence", "winding_up_budget_pence",
    "winding_up_spend_pence", "winding_up_remaining_pence",
    "travel_subsistence_uncapped_pence", "other_costs_uncapped_pence",
)
FINANCE_FIELDS = (
    "basic_salary_pence", "additional_salary_pence", "resettlement_loss_of_office_pence",
    "reward_recognition_payments_pence",
)


def json_default(value):
    if isinstance(value, date):
        return value.isoformat()
    raise TypeError(f"Unserialisable value: {type(value)!r}")


def write(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, default=json_default) + "\n",
                    encoding="utf-8")


def rows(db, query, params=None):
    cursor = db.execute(query, params or [])
    columns = [c[0] for c in cursor.description]
    return [dict(zip(columns, row, strict=True)) for row in cursor.fetchall()]


def year_bounds(financial_year):
    start = int(financial_year[:4])
    return date(start, 4, 1), date(start + 1, 3, 31)


def slugify(name):
    keep = "-abcdefghijklmnopqrstuvwxyz0123456789"
    return "".join(c if c.lower() in keep else "-" for c in name.lower()).strip("-")


def latest_party(db, financial_year):
    start, end = year_bounds(financial_year)
    return {row["member_id"]: row for row in rows(db, f"""
        SELECT member_id, party_name, party_abbreviation FROM parliament_parties
        WHERE start_date <= DATE '{end}' AND (end_date IS NULL OR end_date >= DATE '{start}')
        QUALIFY row_number() OVER (
            PARTITION BY member_id ORDER BY start_date DESC, ordinal DESC) = 1
    """)}


def display_names(db):
    return {row["member_id"]: row["display_name"] for row in rows(db, """
        SELECT member_id, display_name FROM parliament_names
        QUALIFY row_number() OVER (
            PARTITION BY member_id ORDER BY start_date DESC, ordinal DESC) = 1
    """) if row["display_name"]}


def spend_by_year(db, financial_year):
    return {row["member_id"]: row for row in rows(db, f"""
        SELECT ipsa_p_id AS member_id, mp_name, constituency, {", ".join(SPEND_FIELDS)}
        FROM annual_spend WHERE financial_year = '{financial_year}'
    """)}


def finance_by_year(db, financial_year):
    return {row["member_id"]: row for row in rows(db, f"""
        SELECT ipsa_p_id AS member_id, {", ".join(FINANCE_FIELDS)}
        FROM annual_finance WHERE financial_year = '{financial_year}'
    """)}


def claims_by_member_year(db, financial_year):
    result = {}
    for row in rows(db, f"""
        SELECT parliamentary_id AS member_id, category, status, count(*) AS lines,
               sum(amount_claimed_pence) AS claimed_pence,
               sum(amount_paid_pence) AS paid_pence,
               sum(amount_not_paid_pence) AS not_paid_pence,
               sum(amount_repaid_pence) AS repaid_pence
        FROM claim_lines WHERE financial_year = '{financial_year}' GROUP BY ALL
    """):
        result.setdefault(row["member_id"], []).append(
            {k: v for k, v in row.items() if k != "member_id"})
    return result


def claim_lines_for(db, financial_year, member_id):
    return rows(db, """
        SELECT claim_number, claim_date, category, cost_type, status,
               amount_claimed_pence, amount_paid_pence,
               amount_not_paid_pence, amount_repaid_pence
        FROM claim_lines
        WHERE financial_year = ? AND parliamentary_id = ?
        ORDER BY claim_date, record_no
    """, [financial_year, member_id])
def member_history(db, member_id):
    return {
        "names": rows(db, """
            SELECT ordinal, start_date, end_date, display_name, list_name
            FROM parliament_names WHERE member_id = ? ORDER BY ordinal
        """, [member_id]),
        "parties": rows(db, """
            SELECT ordinal, party_id, party_name, party_abbreviation,
                   start_date, end_date
            FROM parliament_parties WHERE member_id = ? ORDER BY ordinal
        """, [member_id]),
        "memberships": rows(db, """
            SELECT ordinal, house, constituency_id, constituency,
                   start_date, end_date
            FROM parliament_memberships WHERE member_id = ? ORDER BY ordinal
        """, [member_id]),
    }


def national_summary(db, financial_year, spend_rows):
    totals = {field: 0 for field in SPEND_FIELDS if field.endswith(("_spend_pence", "_remaining_pence", "uncapped_pence"))}
    for row in spend_rows:
        for field in totals:
            value = row.get(field)
            if value is not None:
                totals[field] += value
    total_values = []
    office_values = []
    for row in spend_rows:
        total = sum((row.get(f) or 0) for f in totals if f.endswith("_spend_pence"))
        total_values.append(total)
        office_values.append(row.get("office_spend_pence") or 0)
    import statistics
    return {
        "financial_year": financial_year,
        "mp_count": len(spend_rows),
        "total_spend_pence": sum(total_values),
        "median_total_spend_pence": statistics.median(total_values) if total_values else 0,
        "median_office_spend_pence": statistics.median(office_values) if office_values else 0,
    }


def claims_summary(db, financial_year):
    by_category = rows(db, """
        SELECT category, count(*) AS lines,
               sum(amount_claimed_pence) AS claimed_pence,
               sum(amount_paid_pence) AS paid_pence
        FROM claim_lines WHERE financial_year = ? GROUP BY category ORDER BY category
    """, [financial_year])
    by_status = rows(db, """
        SELECT status, count(*) AS lines,
               sum(amount_claimed_pence) AS claimed_pence,
               sum(amount_paid_pence) AS paid_pence,
               sum(amount_not_paid_pence) AS not_paid_pence,
               sum(amount_repaid_pence) AS repaid_pence
        FROM claim_lines WHERE financial_year = ? GROUP BY status ORDER BY status
    """, [financial_year])
    return {"by_category": by_category, "by_status": by_status}


def load_year(db, financial_year):
    spend = spend_by_year(db, financial_year)
    finance = finance_by_year(db, financial_year)
    claims_by_member = claims_by_member_year(db, financial_year)
    parties = latest_party(db, financial_year)
    return {"financial_year": financial_year, "spend": spend, "finance": finance,
            "claims_by_member": claims_by_member, "parties": parties}


def build_mps(db, years, names):
    mps = []
    for financial_year in years:
        year = load_year(db, financial_year)
        for member_id, spend_row in year["spend"].items():
            name = names.get(member_id) or spend_row["mp_name"]
            party = year["parties"].get(member_id)
            entry = {
                "member_id": member_id,
                "name": name,
                "constituency": spend_row["constituency"],
                "party": party["party_name"] if party else None,
                "party_abbreviation": party["party_abbreviation"] if party else None,
                "years": {},
            }
            entry["years"][financial_year] = {
                "spend": spend_row,
                "finance": year["finance"].get(member_id, {}),
                "claims": year["claims_by_member"].get(member_id, []),
            }
            mps.append(entry)
    return mps


def build_mp_profile(db, member_id, names):
    profile = {"member_id": member_id, "names": [], "parties": [], "memberships": []}
    if member_id in names:
        profile["name"] = names[member_id]
    years = sorted({row["financial_year"] for row in rows(db, "SELECT DISTINCT financial_year FROM annual_spend")})
    for financial_year in years:
        spend_row = spend_by_year(db, financial_year).get(member_id)
        if spend_row is None:
            continue
        profile.setdefault("years", {})[financial_year] = {
            "spend": spend_row,
            "finance": finance_by_year(db, financial_year).get(member_id, {}),
            "claims": claim_lines_for(db, financial_year, member_id),
        }
    profile["claims_by_year"] = {}
    for row in rows(db, "SELECT DISTINCT financial_year FROM claim_lines ORDER BY financial_year"):
        profile["claims_by_year"][row["financial_year"]] = claim_lines_for(db, row["financial_year"], member_id)
    for key in ("names", "parties", "memberships"):
        profile[key] = member_history(db, member_id)[key]
    return profile
def aggregate_by(entries, key, field):
    result = {}
    for entry in entries:
        bucket = entry[key] or "Unknown"
        for year, data in entry["years"].items():
            if year not in result.setdefault(bucket, {}):
                result[bucket][year] = {f: 0 for f in SPEND_FIELDS if f.endswith("_spend_pence") or f.endswith("_remaining_pence") or f.endswith("_uncapped_pence")}
            target = result[bucket][year]
            for f in target:
                value = data["spend"].get(f)
                if value is not None:
                    target[f] += value
    return result


def export(db, output: Path):
    output = output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    years = sorted({row["financial_year"] for row in rows(db, "SELECT DISTINCT financial_year FROM annual_spend")})
    names = display_names(db)
    mps = build_mps(db, years, names)

    summary = {"dataset_version": DATASET_VERSION, "stage": "local_qa", "years": {}}
    for financial_year in years:
        year = load_year(db, financial_year)
        spend_rows = list(year["spend"].values())
        summary["years"][financial_year] = {
            "national": national_summary(db, financial_year, spend_rows),
            "claims": claims_summary(db, financial_year),
        }
    write(output / "summary.json", summary)

    write(output / "mps.json", mps)

    for entry in mps:
        write(output / "mp" / f"{entry['member_id']}.json",
              build_mp_profile(db, entry["member_id"], names))

    for label, key in (("parties", "party"), ("constituencies", "constituency")):
        aggregate = aggregate_by(mps, key, None)
        write(output / f"{label}.json", aggregate)

    sources = rows(db, """
        SELECT source_id, financial_year, source_url, retrieved_at_utc,
               source_records, publication_note FROM sources
        ORDER BY financial_year, source_id
    """)
    write(output / "sources.json", sources)

    downloads = output / "downloads"
    downloads.mkdir(parents=True, exist_ok=True)
    for table in ("annual_spend", "annual_finance", "claim_lines"):
        db.execute(f"COPY (SELECT * FROM {table}) TO '{downloads / (table + '.parquet')}' (FORMAT PARQUET)")

    meta = {
        "stage": "local_qa",
        "dataset_version": DATASET_VERSION,
        "financial_years": years,
        "mp_count": len(mps),
        "claim_lines": db.execute("SELECT count(*) FROM claim_lines").fetchone()[0],
    }
    write(output / "meta.json", meta)
    return meta


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, type=Path)
    parser.add_argument("--output", type=Path, default=Path("apps/web/public/data"))
    options = parser.parse_args()
    try:
        with duckdb.connect(str(options.database), read_only=True) as db:
            meta = export(db, options.output)
    except (duckdb.Error, OSError, ValueError) as exc:
        print(f"Publishing failed. {exc}", file=sys.stderr)
        return 1
    print(f"Published {meta['mp_count']} member profiles to {options.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())