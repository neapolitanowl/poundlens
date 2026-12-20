"""Produce a reproducible QA summary without names or claim descriptions."""

from poundlens.contracts.ipsa import ContractError
from poundlens.discovery.ipsa import PUBLICATION_URL


def records(db, query):
    cursor = db.execute(query)
    names = [col[0] for col in cursor.description]
    return [dict(zip(names, row, strict=True)) for row in cursor.fetchall()]


def report(db):
    counts = records(db, """
        WITH imported AS (
            SELECT source_id FROM annual_spend UNION ALL
            SELECT source_id FROM annual_finance UNION ALL
            SELECT source_id FROM claim_lines
        )
        SELECT s.source_id, s.sha256, s.source_url, s.acquisition, s.publication_note,
               s.source_records AS expected, count(i.source_id) AS loaded
        FROM sources s LEFT JOIN imported i USING (source_id)
        GROUP BY ALL ORDER BY s.source_id
    """)
    if any(r["expected"] != r["loaded"] for r in counts):
        raise ContractError("Imported row totals differ from discovery")
    annual = records(db, """
        SELECT financial_year, count(*) AS ids,
               count(*) FILTER (WHERE in_spend AND in_finance) AS shared,
               count(*) FILTER (WHERE NOT same_name) AS name_differences,
               count(*) FILTER (WHERE NOT same_seat) AS constituency_differences
        FROM annual_id_check GROUP BY financial_year ORDER BY financial_year
    """)
    budgets = records(db, """
        SELECT financial_year, budget, count(difference_pence) AS checked,
               count(*) FILTER (WHERE difference_pence IS NULL) AS missing_inputs,
               count(*) FILTER (WHERE difference_pence <> 0) AS differences
        FROM budget_checks GROUP BY ALL ORDER BY financial_year, budget
    """)
    claims = records(db, """
        SELECT financial_year, count(*) AS lines,
               count(DISTINCT parliamentary_id) AS member_ids,
               count(DISTINCT claim_number) AS distinct_numbers,
               count(*) - count(DISTINCT row_sha256) AS repeated_full_rows,
               count(*) FILTER (WHERE outside_source_year) AS outside_year_dates,
               count(*) FILTER (WHERE amount_paid_pence < 0) AS negative_paid_lines,
               count(*) FILTER (WHERE amount_claimed_pence <>
                                      amount_paid_pence + amount_not_paid_pence) AS differences
        FROM claim_lines GROUP BY financial_year ORDER BY financial_year
    """)
    if any(row["differences"] for row in budgets + claims):
        raise ContractError(f"Arithmetic differences in budget or claim lines. {budgets} {claims}")
    return {
        "stage": "local_qa", "publication_approved": False,
        "attribution": "Contains public sector information licensed under the Open Government Licence v3.0.",
        "licence": "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
        "source": PUBLICATION_URL, "sources": counts,
        "total_loaded": sum(row["loaded"] for row in counts),
        "annual_id_check": annual, "annual_budget_checks": budgets, "claims": claims,
        "id_coverage": records(db, """
            SELECT financial_year, coverage, count(*) AS ids, sum(line_count) AS claim_lines
            FROM id_coverage GROUP BY ALL ORDER BY financial_year, coverage
        """),
        "claim_label_differences": records(db, """
            SELECT financial_year, count(*) AS affected_lines,
                   count(DISTINCT parliamentary_id) AS affected_ids,
                   count(*) FILTER (WHERE claim_name <> annual_name) AS different_names,
                   count(*) FILTER (WHERE claim_seat <> annual_seat) AS different_constituencies
            FROM identity_differences GROUP BY financial_year ORDER BY financial_year
        """),
        "repeated_numbers": records(db, """
            SELECT financial_year, line_count, member_ids, count(*) AS number_count
            FROM repeated_numbers GROUP BY ALL ORDER BY financial_year, line_count DESC, member_ids
        """),
        "spend_missing": records(db, """
            SELECT field_name, reason, count(*) AS cells FROM missing_spend
            GROUP BY ALL ORDER BY field_name, reason
        """),
        "financial_disclosures": records(db, """
            SELECT field_name, item_kind, is_list,
                   count(DISTINCT (source_id,record_no)) AS cells, count(*) AS items
            FROM financial_items GROUP BY ALL ORDER BY field_name, item_kind, is_list
        """),
        "status_counts": records(db, """
            SELECT financial_year, status, line_count FROM claim_status_summary
            ORDER BY financial_year, status
        """),
        "interpretation": [
            "Claim numbers can repeat. The row count measures published lines.",
            "Claimed equals paid plus not paid in this check. Repayments are a separate measure.",
            "Annual checks compare budget minus spend with the stated remaining balance when available.",
            "IPSA file year controls grouping. Transaction dates outside it are retained.",
            "2026–27 is incomplete. Annual totals and individual lines have different coverage.",
            "Financial items preserve list order, annual rates, cancellations and unspecified values.",
        ],
    }
