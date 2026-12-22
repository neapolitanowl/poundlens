#!/usr/bin/env python3
"""Retain reviewed public snapshots without overwriting previous editions.

Capture from the reviewed publication tree, not from raw downloads or temporary
candidates. Historical source imports must first be normalised and reviewed.
"""
import argparse
import hashlib
import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit
import subprocess
from interest_details import validate_snapshot

FILES = {
    "government": "government-data.json",
    "government-detail": "transparency/government-detail.json",
    "departments": "transparency/departments.json",
    "councils": "transparency/councils.json",
    "contracts": "transparency/contracts.json",
    "donations": "transparency/donations.json",
    "donors": "transparency/donors.json",
    "interests": "transparency/interests.json",
    "inflation": "transparency/inflation.json",
    "corrections": "transparency/corrections.json",
    "connections": "transparency/cross_references.json",
    "ministerial": None,
    "evidence": None,
}
LIMIT = 25 * 1024 * 1024
HEX = re.compile(r"[a-f0-9]{64}")
YEAR = re.compile(r"\d{4}-\d{2}")
def require(ok, message):
    if not ok:
        raise ValueError(message)

def official(url, hosts):
    u=urlsplit(url)
    require(u.scheme=="https" and u.netloc in hosts and not u.username, "Unsafe or non-official source URL")

def integer(n):
    return type(n) is int and abs(n)<=2**53-1

def describe(kind, d):
    require(isinstance(d,dict) and type(d.get("schema")) is int and d["schema"] in ((1,2) if kind=="interests" else (1,)), "Unsupported snapshot schema")
    if kind == "interests":
        validate_snapshot(d)
        return "Register at " + date.fromisoformat(d["date"]).isoformat()
    if kind in ("donations", "donors"):
        require(re.fullmatch(r"(?:\d{4} Q[1-4]|Q[1-4] \d{4})(?: \([^()]{1,80}\))?", d["quarter"]), "Invalid quarter")
        require(isinstance(d["rows"], list), "Missing records")
        official(d["source"],{"www.electoralcommission.org.uk","search.electoralcommission.org.uk"})
        if kind=="donations":
            fields={"name","reported","donations","publicFunds","accepted"}
            require(all(set(r)==fields and all(integer(r[k]) and r[k]>=0 for k in fields-{"name"}) for r in d["rows"]), "Invalid party return")
            require(set(d["total"])==fields-{"name"} and all(integer(v) for v in d["total"].values()), "Invalid published totals")
            require(sum(r["donations"] for r in d["rows"])==d["total"]["donations"], "Donations do not reconcile")
            require(abs(sum(r["publicFunds"] for r in d["rows"])-d["total"]["publicFunds"])<=1, "Public funding does not reconcile")
            require(sum(r["reported"] for r in d["rows"])==d["total"]["reported"], "Reported totals do not reconcile")
            if sum(r["accepted"] for r in d["rows"])!=d["total"]["accepted"]:require(bool(d.get("note")), "Unexplained accepted total difference")
        suffix = " · captured " + date.fromisoformat(d["captured"]).isoformat() if kind == "donors" else ""
        if kind == "donors":
            seen = set()
            fields = {"reference","party","unit","donor","donorStatus","type","amount","accepted","received"}
            for r in d["rows"]:
                require(set(r) == fields and r["type"] in ("Cash","Non Cash","Public Funds","Exempt Trust") and type(r["amount"]) is int and abs(r["amount"]) <= 2**53-1, "Unexpected donor fields")
                require(re.fullmatch(r"(?:C|NC|PF|ET|T|E)\d{7}",r["reference"]) and r["reference"] not in seen, "Invalid or duplicate donor reference")
                seen.add(r["reference"])
        return d["quarter"] + suffix
    if kind == "contracts":
        date.fromisoformat(d["date"])
        require(set(d["periods"]) == {"Contracts Finder","Find a Tender"}, "Unknown procurement source")
        periods = []
        for source, p in sorted(d["periods"].items()):
            start, end = date.fromisoformat(p["from"][:10]), date.fromisoformat(p["to"][:10])
            require(start < end and p["pages"] > 0, "Invalid procurement window")
            official(p["query"],{"www.contractsfinder.service.gov.uk","www.find-tender.service.gov.uk"})
            periods.append(f"{source} {start} to {end}")
        fields = {"source","ocid","awardId","noticeDate","awardDate","status","buyer","title","suppliers","amount","currency","url"}
        seen=set()
        for r in d["rows"]:
            require(set(r)==fields and r["source"] in d["periods"], "Unexpected award fields")
            official(r["url"],{"www.contractsfinder.service.gov.uk","www.find-tender.service.gov.uk"})
            date.fromisoformat(r["noticeDate"])
            require((r["amount"] is None and r["currency"] is None) or (integer(r["amount"]) and re.fullmatch("[A-Z]{3}",r["currency"] or "")), "Invalid award amount")
            key=(r["source"],r["ocid"],r["awardId"])
            require(key not in seen and bool(r["suppliers"]), "Duplicate or incomplete award")
            seen.add(key)
        return "; ".join(periods) + " · captured " + d["date"]
    if kind in ("government", "government-detail", "departments", "councils", "inflation"):
        ys = sorted(d["sums"] if kind == "inflation" else d["years"])
        require(bool(ys) and all(YEAR.fullmatch(y) for y in ys), "Invalid financial years")
        if kind=="departments":
            official(d["source"],{"assets.publishing.service.gov.uk"})
            for r in d["rows"]+d["other"]:
                require(len(r["values"])==len(ys) and all(integer(v) for v in r["values"]), "Invalid departmental series")
            for j in range(len(ys)):
                require(abs(sum(r["values"][j] for r in d["rows"])-d["departmentTotal"][j])<=2 and abs(sum(r["values"][j] for r in d["other"])-d["otherTotal"][j])<=2 and abs(d["departmentTotal"][j]+d["otherTotal"][j]-d["total"][j])<=2, "Departmental totals do not reconcile")
        if kind=="councils":
            require(d["scope"]=="England only" and len(d["labels"])==15, "Unknown council scope")
            for snapshot in d["years"].values():
                official(snapshot["source"],{"assets.publishing.service.gov.uk"})
                require(len({r["code"] for r in snapshot["rows"]})==len(snapshot["rows"]), "Duplicate council codes")
                for r in snapshot["rows"]:
                    require(set(r)=={"code","ons","name","type","certification","values"} and len(r["values"])==15 and all(v is None or integer(v) for v in r["values"]), "Invalid council record")
        return f"{ys[0]} to {ys[-1]}" + (" · " + str(d["edition"]) if d.get("edition") else "")
    if kind == "ministerial":
        require(isinstance(d["sources"], dict) and isinstance(d["records"], list), "Invalid ministerial archive")
        date.fromisoformat(d["reviewedOn"])
        ids=set()
        for source in d["sources"].values():
            official(source["url"],{"www.gov.uk"})
            date.fromisoformat(source["published"])
            require(type(source["rows"]) is int and source["rows"]>0,"Invalid source row count")
        for r in d["records"]:
            require(r["sourceId"] in d["sources"] and r["id"]==r["sourceId"]+"-"+str(r["row"]) and r["id"] not in ids and type(r["row"]) is int and 1<=r["row"]<=d["sources"][r["sourceId"]]["rows"],"Invalid or duplicate disclosure source row")
            ids.add(r["id"])
            require(YEAR.fullmatch(r["year"]) and r["kind"] in ("travel","hospitality"),"Invalid disclosure year or type")
            if r["date"]:date.fromisoformat(r["date"])
            if r["state"]=="published":
                require(integer(r["total"]),"Invalid published amount")
            else:require(r["total"] is None,"Unreconciled amount must be excluded from exact totals")
            if r.get("personId"):require(r["personId"] in d["people"],"Unverified linked identity")
        for source_id,source in d["sources"].items():
            require(sum(r["sourceId"]==source_id for r in d["records"])==source["rows"],"Incomplete reviewed source table")
        return "Reviewed " + d["reviewedOn"] + " · " + ", ".join(sorted({r["year"] for r in d["records"]}))
    if kind == "evidence":
        return "Editorial evidence · dated source records"
    if kind == "corrections":
        return "Corrections at " + date.fromisoformat(d["date"]).isoformat()
    if kind == "connections":
        require(isinstance(d["trails"], list), "Invalid connection archive")
        return "Connection archive · " + str(len(d["trails"])) + " reviewed trails"
    raise ValueError("Unknown dataset")

def canonical(raw):
    require(len(raw) <= LIMIT, "Snapshot exceeds 25 MiB")
    d = json.loads(raw)
    return d, (json.dumps(d, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode()

def verify(web):
    root = web / "transparency/history"
    manifest = root / "index.json"
    require(not root.is_symlink() and not manifest.is_symlink(), "Archive symlink")
    index = json.loads(manifest.read_text())
    require(set(index) == {"schema","entries"} and index["schema"] == 1 and isinstance(index["entries"], list), "Invalid history catalogue")
    allowed = {"transparency/history/index.json"}
    for e in index["entries"]:
        require(set(e) == {"dataset","sha256","label"}, "Invalid history entry")
        kind, sha = e["dataset"], e["sha256"]
        require(kind in FILES and HEX.fullmatch(sha), "Invalid archive path")
        rel = f"transparency/history/{kind}-{sha}.json"
        require(rel not in allowed, "Duplicate archive entry")
        allowed.add(rel)
        path = web / rel
        require(path.is_file() and not path.is_symlink(), "Missing or unsafe archive")
        raw = path.read_bytes()
        require(len(raw)<=LIMIT and hashlib.sha256(raw).hexdigest()==sha, "Archive checksum mismatch")
        d = json.loads(raw)
        require(describe(kind,d)==e["label"], "Incorrect historical coverage label")
    actual = {p.relative_to(web).as_posix() for p in root.iterdir()}
    require(actual == allowed, "Unexpected history files")
    return index, allowed

def add(web, items):
    index, _ = verify(web)
    existing = {(e["dataset"],e["sha256"]) for e in index["entries"]}
    staged = []
    for kind, raw in items:
        require(kind in FILES, "Unknown dataset")
        d, payload = canonical(raw)
        require(len(payload) <= LIMIT, "Snapshot exceeds 25 MiB")
        label = describe(kind, d)
        sha = hashlib.sha256(payload).hexdigest()
        if (kind, sha) not in existing:
            staged.append(({"dataset":kind,"sha256":sha,"label":label},payload))
            existing.add((kind,sha))
    root = web/"transparency/history"
    for entry, payload in staged:
        with (root/f'{entry["dataset"]}-{entry["sha256"]}.json').open("xb") as dest:
            dest.write(payload)
        index["entries"].append(entry)
    index["entries"].sort(key=lambda e:(e["dataset"],e["label"],e["sha256"]))
    tmp = root/"index.tmp"
    tmp.write_text(json.dumps(index,ensure_ascii=False,indent=2)+"\n")
    tmp.replace(root/"index.json")
    verify(web)
    return len(staged)

def current_items(web):
    # Validate everything before writing; refuse incomplete working checkouts.
    items = [(kind,(web/name).read_bytes()) for kind,name in FILES.items() if name]
    # The curated ministerial and editorial modules are already published data.
    generated = json.loads(subprocess.check_output(["node",str(Path(__file__).with_name("export-history.mjs")),str(web.resolve())]))
    items.extend((kind,json.dumps(generated[kind]).encode()) for kind in ("ministerial","evidence"))
    return items

def capture(web):
    return add(web,current_items(web))

def verify_current(web):
    index, allowed = verify(web)
    keys={(e["dataset"],e["sha256"]) for e in index["entries"]}
    missing=[kind for kind,raw in current_items(web) if (kind,hashlib.sha256(canonical(raw)[1]).hexdigest()) not in keys]
    require(not missing, "Current reviewed snapshot has not been archived: "+", ".join(missing)+". Run python3 scripts/archive-public-records.py and commit the catalogue.")
    return index,allowed

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web-root",type=Path,default=Path("apps/web"))
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--verify-current",action="store_true",help="Assert the current version of every reviewed dataset is retained")
    parser.add_argument("--from-ref",nargs=2,metavar=("DATASET","GIT_REF"),help="Archive a selected prior reviewed Git version of a JSON dataset")
    parser.add_argument("--import-reviewed",nargs=2,metavar=("DATASET","JSON_FILE"),help="Archive an independently reviewed, normalised historical export")
    args = parser.parse_args()
    if args.verify_current:
        verify_current(args.web_root)
        print("All current reviewed editions are archived")
    elif args.from_ref:
        kind,ref=args.from_ref
        require(kind in FILES and FILES[kind] and re.fullmatch(r"[A-Za-z0-9_./-]{1,160}",ref) and not ref.startswith("-"), "Select a reviewed JSON dataset and valid Git ref")
        raw=subprocess.check_output(["git","show",ref+":apps/web/"+FILES[kind]])
        print("Archived",add(args.web_root,[(kind,raw)]),"reviewed Git edition(s)")
    elif args.verify:
        verify(args.web_root)
        print("Historical archive: checksums and catalogue verified")
    elif args.import_reviewed:
        kind,path = args.import_reviewed
        print("Archived",add(args.web_root,[(kind,Path(path).read_bytes())]),"reviewed snapshot(s)")
    else:
        print("Archived",capture(args.web_root),"reviewed snapshot(s); older editions retained")
if __name__ == "__main__":
    main()
