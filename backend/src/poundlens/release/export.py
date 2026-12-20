"""Create a small, auditable, static snapshot from an enriched IPSA warehouse."""
import argparse
import hashlib
import json
import tempfile
from pathlib import Path

import duckdb

from poundlens.parliament.enrich import checks as identity_checks
from poundlens.warehouse.checks import report
from poundlens.warehouse.schema import SPEND, FINANCE

SPEND_FIELDS = ("office_spend", "staffing_spend", "accommodation_spend", "winding_up_spend",
                "travel_subsistence_uncapped", "other_costs_uncapped")
CLAIM_FIELDS = ("member_id","record_no","claim_number","claim_date","category","cost_type",
                "status","claimed","paid","not_paid","repaid","outside_year")


def query(db, sql):
    c = db.execute(sql)
    cols = [x[0] for x in c.description]
    return [dict(zip(cols, row, strict=True)) for row in c.fetchall()]


def annual_total(row):
    """Sum numeric published categories, preserve omissions explicitly."""
    values = [row[field] for field in SPEND_FIELDS]
    return sum(v for v in values if v is not None) if any(v is not None for v in values) else None


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False,
                               default=str)+"\n", encoding="utf-8")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def export(database, destination):
    destination = destination.resolve()
    if destination.exists():
        raise ValueError("Choose a new output directory to avoid replacing a snapshot")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with duckdb.connect(str(database), read_only=True) as db:
        audit = report(db)
        identity = identity_checks(db)
        if any(x["identity_status"] not in {"matched","reviewed_alias"} for x in identity["identity_by_year"]):
            raise ValueError("Unresolved member identity; review the source before exporting")
        names = query(db, "SELECT member_id, display_name, start_date, end_date FROM parliament_names ORDER BY member_id,start_date,ordinal")
        seats = query(db, "SELECT member_id, constituency, constituency_id, start_date,end_date FROM parliament_memberships WHERE house=1 ORDER BY member_id,start_date,ordinal")
        parties = query(db, "SELECT member_id,party_id,party_name,start_date,end_date FROM parliament_parties ORDER BY member_id,start_date,ordinal")
        profiles = {i:{"names":[],"seats":[],"parties":[]} for (i,) in db.execute("SELECT member_id FROM parliament_members ORDER BY member_id").fetchall()}
        for kind, entries in (("names",names),("seats",seats),("parties",parties)):
            for r in entries:
                profiles[r.pop("member_id")][kind].append(r)
        member_years = query(db, """SELECT y.*, c.line_count, c.paid_pence
            FROM parliament_member_years y JOIN id_coverage c USING (financial_year, member_id)
            ORDER BY financial_year, member_id""")
        # Use IPSA labels for this reporting period. Claim-only labels remain traceable.
        annual = query(db, "SELECT * FROM annual_spend ORDER BY financial_year, ipsa_p_id")
        annual_by = {(r["financial_year"],r["ipsa_p_id"]):r for r in annual}
        finance = query(db, "SELECT * FROM annual_finance ORDER BY financial_year, ipsa_p_id")
        finance_by = {(r["financial_year"],r["ipsa_p_id"]):r for r in finance}
        disclosures = query(db, """SELECT financial_year, ipsa_p_id, field_name, item_no,
                  item_kind, raw_cell, amount_pence FROM financial_items ORDER BY financial_year, ipsa_p_id, field_name,item_no""")
        disclosures_by = {}
        for r in disclosures:
            disclosures_by.setdefault((r.pop("financial_year"),r.pop("ipsa_p_id")),[]).append(r)
        claim_labels = query(db, """SELECT financial_year, parliamentary_id, mp_name, constituency,
            count(*) AS lines FROM claim_lines GROUP BY ALL ORDER BY financial_year, parliamentary_id, lines DESC, mp_name, constituency""")
        label_by = {}
        for r in claim_labels:
            label_by.setdefault((r["financial_year"],r["parliamentary_id"]),r)
        categories = query(db, """SELECT financial_year, parliamentary_id AS member_id, category,
            count(*) AS lines,sum(amount_claimed_pence) AS claimed,sum(amount_paid_pence) AS paid,
            sum(amount_not_paid_pence) AS not_paid,sum(amount_repaid_pence) AS repaid
            FROM claim_lines GROUP BY ALL ORDER BY financial_year, member_id, category""")
        cat_by = {}
        for r in categories:
            cat_by.setdefault((r.pop("financial_year"),r.pop("member_id")),[]).append(r)
        output = []
        for y in member_years:
            k = y["financial_year"],y["member_id"]
            a = annual_by.get(k)
            f = finance_by.get(k)
            label = a or label_by[k]
            data = {field:a[field+"_pence"] for field in SPEND} if a else None
            fin = {field:f[field+"_pence"] for field in FINANCE} if f else None
            cats = cat_by.get(k,[])
            # Find party IDs that overlap recorded Commons service in the reporting period.
            period_start = k[0][:4]+"-04-01"
            period_end = min(str(identity["history_as_of"]),str(int(k[0][:4])+1)+"-03-31")
            labels = {}
            for p in profiles[k[1]]["parties"]:
                for seat in profiles[k[1]]["seats"]:
                    if max(str(p["start_date"]),str(seat["start_date"]),period_start) <= min(
                        str(p["end_date"] or period_end),str(seat["end_date"] or period_end),period_end):
                        if p["party_id"] is not None:
                            labels[p["party_id"]]=p["party_name"]
            party = ("No Commons service" if y["party_status"]=="no_commons_service" else
                     next(iter(labels.values())) if y["party_status"]=="single_party" and len(labels)==1 else
                     "Multiple parties" if y["party_status"]=="multiple_parties" else "History incomplete")
            output.append(dict(id=k[1],year=k[0],name=label["mp_name"],seat=label["constituency"],
                party=party,partyHistory=list(sorted(set(labels.values()))),identity=y["identity_status"],
                coverage=y["coverage"],serviceDays=y["commons_service_days"],periodDays=y["elapsed_period_days"],
                annual=data,annualTotal=annual_total(data) if data else None,
                annualMissing=[key for key in SPEND_FIELDS if data[key] is None] if data else [],
                annualRecord=a["record_no"] if a else None, finance=fin,
                financeRecord=f["record_no"] if f else None, disclosures=disclosures_by.get(k,[]),
                lines=y["line_count"],paid=y["paid_pence"],categories=cats,
                claimed=sum(c["claimed"] for c in cats) if cats else None,
                repaid=sum(c["repaid"] for c in cats) if cats else None,
                notPaid=sum(c["not_paid"] for c in cats) if cats else None))
        years = sorted({y["year"] for y in output})
        results = {"schema":1,"release":"0.1.0","asOf":identity["history_as_of"],
                   "stage":"review_preview","years":years,"sourceRows":audit["total_loaded"],
                   "sources":query(db,"SELECT source_id,financial_year,sha256,source_url,source_records,retrieved_at_utc,publication_note FROM sources ORDER BY source_id"),
                   "members":output,"claimFields":list(CLAIM_FIELDS),
                   "identitySummary":{k:identity[k] for k in ("distinct_ids","histories_found","member_years","identity_by_year","service_by_year","party_history_by_year")},
                   "attributions":[audit["attribution"],identity["attribution"]]}
        with tempfile.TemporaryDirectory(dir=destination.parent) as temp:
            staging=Path(temp)/"snapshot"
            staging.mkdir()
            dump(staging/"index.json",results)
            dump(staging/"profiles.json",profiles)
            for year in years:
                claims = db.execute("""SELECT parliamentary_id,record_no,claim_number,claim_date,
                    category,cost_type,status, amount_claimed_pence,amount_paid_pence,amount_not_paid_pence,
                    amount_repaid_pence,outside_source_year
                    FROM claim_lines WHERE financial_year=? ORDER BY record_no""",[year]).fetchall()
                dump(staging/f"claims-{year}.json",claims)
            from .verify import verify_snapshot
            dump(staging/"manifest.json",{"schema":1,"files":{p.name:digest(p) for p in sorted(staging.glob("*.json"))}})
            verify_snapshot(staging)
            staging.rename(destination)
    return destination


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--database",required=True,type=Path)
    p.add_argument("--output",required=True,type=Path)
    args=p.parse_args()
    print(export(args.database,args.output))


if __name__=="__main__":
    main()
