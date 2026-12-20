"""Rebuild a candidate snapshot from official inputs or an existing QA database."""
import argparse
import json
import tempfile
import zipfile
from pathlib import Path

import duckdb

from poundlens.contracts.ipsa import audit_manifest
from poundlens.discovery.ipsa import run_discovery
from poundlens.parliament.enrich import build as enrich
from poundlens.release.export import export
from poundlens.warehouse.ipsa import build as warehouse


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--database",type=Path,help="Existing original/enriched DuckDB")
    p.add_argument("--output",required=True,type=Path,help="New directory for review snapshot")
    p.add_argument("--history",type=Path,help="Optional existing Parliament manifest")
    args=p.parse_args()
    root=Path.cwd()
    if args.output.exists():
        p.error("output must be a new directory")
    database=args.database
    if not database:
        discovery=run_discovery(root,None)
        check=audit_manifest(root,discovery)
        database=warehouse(root,check,progress=print)/"poundlens.duckdb"
    with duckdb.connect(str(database.resolve()),read_only=True) as db:
        enriched=bool(db.execute("SELECT count(*) FROM information_schema.tables WHERE table_name='parliament_provenance'").fetchone()[0])
    if not enriched:
        if args.history:
            database=enrich(root,database,args.history)/"poundlens.duckdb"
        elif args.database:
            # Fixed, trusted checked-in snapshot. Fail if it differs from the input ID set.
            archive=root/"data/reference/parliament-20261219.zip"
            with tempfile.TemporaryDirectory() as t:
                with zipfile.ZipFile(archive) as z:
                    members=z.namelist()
                    allowed=lambda n:n=="poundlens-parliament-20261219/manifest.json" or (
                        n.startswith("poundlens-parliament-20261219/batch-") and n.endswith(".json") and
                        len(n.split("/"))==2 and n.split("/")[-1][6:-5].isdigit())
                    for member in members:
                        if allowed(member):
                            z.extract(member,t)
                manifest=Path(t)/"poundlens-parliament-20261219/manifest.json"
                database=enrich(root,database,manifest)/"poundlens.duckdb"
        else:
            database=enrich(root,database)/"poundlens.duckdb"
    print("Exporting candidate snapshot")
    export(database,args.output)
    print(f"Candidate ready: {args.output}. Review before replacing apps/web/data.")


if __name__=="__main__":
    main()
