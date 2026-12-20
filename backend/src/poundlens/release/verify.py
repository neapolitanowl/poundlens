"""Verify committed static snapshot checksums and totals without network access."""
import argparse
import hashlib
import json
from collections import defaultdict
from pathlib import Path

SPEND_FIELDS=("office_spend","staffing_spend","accommodation_spend","winding_up_spend",
              "travel_subsistence_uncapped","other_costs_uncapped")
MAX=2**53-1


def read(folder,name):
    return json.loads((folder/name).read_text(encoding="utf-8"))


def require(condition,message):
    if not condition:
        raise ValueError(message)


def verify_snapshot(folder):
    manifest=read(folder,"manifest.json")
    index=read(folder,"index.json")
    profiles=read(folder,"profiles.json")
    require(manifest["schema"]==index["schema"]==1,"Snapshot version")
    years=index["years"]
    expected={"index.json","profiles.json",*(f"claims-{y}.json" for y in years)}
    require(set(manifest["files"])==expected,"Snapshot file list")
    for file,checksum in manifest["files"].items():
        require(hashlib.sha256((folder/file).read_bytes()).hexdigest()==checksum,f"Checksum mismatch: {file}")
    members={(m["year"],m["id"]):m for m in index["members"]}
    require(len(members)==len(index["members"]),"Duplicate member-year")
    require(set(profiles)=={k[1] for k in members},"Profile coverage")
    require(all(m["identity"] in {"matched","reviewed_alias"} for m in members.values()),"Unresolved identities")
    counts={s["source_id"]:s["source_records"] for s in index["sources"]}
    require(sum(counts.values())==index["sourceRows"],"Source row coverage")
    total=0
    for year in years:
        lines=read(folder,f"claims-{year}.json")
        require(len(lines)==counts.get("business_costs_"+year,0),"Claim source count")
        require([c[1] for c in lines]==list(range(1,len(lines)+1)),"Claim row identifiers")
        groups=defaultdict(lambda:[0,0,0,0,0])
        for row in lines:
            require(len(row)==12 and (year,row[0]) in members,"Claim schema or member")
            require(all(type(v)is int and abs(v)<=MAX for v in row[7:11]),"Claim pence")
            require(row[7]==row[8]+row[9],"Claim arithmetic")
            g=groups[(row[0],row[4])]
            for i,v in enumerate([1,*row[7:11]]):g[i]+=v
        for (y,i),m in members.items():
            if y!=year:continue
            cs={c["category"]:[c["lines"],c["claimed"],c["paid"],c["not_paid"],c["repaid"]] for c in m["categories"]}
            actual={cat:v for (k,cat),v in groups.items() if k==i}
            require(cs==actual,"Claim category reconciliation")
            for field,j in (("lines",0),("claimed",1),("paid",2),("notPaid",3),("repaid",4)):
                require(m[field]==(sum(v[j] for v in actual.values()) if actual else None),f"Claim total {field}")
            money_values=[m[k] for k in ("annualTotal","paid","claimed","notPaid","repaid")]
            for key in ("annual","finance"):
                if m[key] is not None:
                    money_values.extend(m[key].values())
            money_values.extend(d["amount_pence"] for d in m["disclosures"])
            require(all(v is None or type(v) is int and abs(v)<=MAX for v in money_values),"Static safe integer money")
            if m["annual"] is not None:
                values=[m["annual"][v] for v in SPEND_FIELDS]
                require(m["annualTotal"]==(sum(v for v in values if v is not None) if any(v is not None for v in values) else None),"Annual arithmetic")
                require(m["annualMissing"]==[k for k,v in zip(SPEND_FIELDS,values) if v is None],"Missing annual values")
                for group in ("office","staffing","accommodation","winding_up"):
                    b,s,r=(m["annual"][group+"_"+x] for x in ("budget","spend","remaining"))
                    require(None in (b,s,r) or b-s==r,"Budget arithmetic")
        require(sum(m["annual"] is not None for m in members.values() if m["year"]==year)==counts.get("total_spend_"+year,0),"Annual count")
        require(sum(m["finance"] is not None for m in members.values() if m["year"]==year)==counts.get("financial_data_"+year,0),"Finance count")
        total+=len(lines)
    print(f"Verified {len(members):,} member-years and {total:,} claim lines across {len(years)} years")
    return True


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder",type=Path)
    verify_snapshot(p.parse_args().folder)
