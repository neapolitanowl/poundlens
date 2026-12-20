"""Each build represents one audited set of snapshots. All money uses integer pence."""

BUDGETS = ("office", "staffing", "accommodation", "winding_up")
SPEND = (
    *(f"{group}_{suffix}" for group in BUDGETS for suffix in ("budget", "spend", "remaining")),
    "travel_subsistence_uncapped", "other_costs_uncapped",
)
FINANCE = (
    "basic_salary", "additional_salary", "resettlement_loss_of_office", "lalp_amount",
    "advance_loan_outstanding", "advance_loan_repayment", "office_deposit_loan_outstanding",
    "office_deposit_loan_repayment", "accommodation_loan_outstanding",
    "accommodation_loan_repayment", "reward_recognition_payments",
)
DISCLOSURES = ("contingency_applied", "contingency_granted", "debts_written_off")
CLAIM_AMOUNTS = ("amount_claimed", "amount_paid", "amount_not_paid", "amount_repaid")


def money_columns(fields):
    return ", ".join(f"{field}_pence BIGINT" for field in fields)


def create_tables(db):
    db.execute("""
        CREATE TABLE sources (
            source_id VARCHAR PRIMARY KEY, financial_year VARCHAR NOT NULL,
            sha256 VARCHAR NOT NULL, source_url VARCHAR, acquisition VARCHAR,
            retrieved_at_utc VARCHAR, source_records BIGINT, publication_note VARCHAR
        );
        CREATE TABLE provenance (
            discovery_sha256 VARCHAR, audit_sha256 VARCHAR, contract_version VARCHAR,
            model_version VARCHAR, publication_approved BOOLEAN DEFAULT false
        );
    """)
    for table, fields in (("annual_spend", SPEND), ("annual_finance", FINANCE)):
        db.execute(f"""
            CREATE TABLE {table} (
                source_id VARCHAR REFERENCES sources(source_id), record_no BIGINT,
                financial_year VARCHAR, ipsa_p_id VARCHAR, mp_name VARCHAR,
                constituency VARCHAR, {money_columns(fields)},
                PRIMARY KEY (source_id, record_no), UNIQUE (financial_year, ipsa_p_id)
            )
        """)
    db.execute(f"""
        CREATE TABLE missing_spend (
            source_id VARCHAR, record_no BIGINT, field_name VARCHAR, raw_token VARCHAR,
            reason VARCHAR, PRIMARY KEY (source_id, record_no, field_name)
        );
        CREATE TABLE financial_items (
            source_id VARCHAR, record_no BIGINT, financial_year VARCHAR, ipsa_p_id VARCHAR,
            field_name VARCHAR, item_no INTEGER, item_kind VARCHAR, raw_cell VARCHAR,
            amount_pence BIGINT, is_list BOOLEAN, PRIMARY KEY (source_id, record_no, field_name, item_no)
        );
        CREATE TABLE claim_lines (
            source_id VARCHAR REFERENCES sources(source_id), record_no BIGINT,
            financial_year VARCHAR, source_year VARCHAR, parliamentary_id VARCHAR,
            claim_number VARCHAR, claim_date DATE, mp_name VARCHAR, constituency VARCHAR,
            category VARCHAR, cost_type VARCHAR, status VARCHAR, {money_columns(CLAIM_AMOUNTS)},
            outside_source_year BOOLEAN, row_sha256 VARCHAR,
            PRIMARY KEY (source_id, record_no)
        );
    """)


def create_views(db):
    # Keep the annual grain separate from the one-to-many claim lines.
    db.execute("""
        CREATE VIEW annual_id_check AS
        SELECT financial_year, ipsa_p_id,
               s.source_id IS NOT NULL AS in_spend, f.source_id IS NOT NULL AS in_finance,
               s.mp_name = f.mp_name AS same_name, s.constituency = f.constituency AS same_seat
        FROM annual_spend s FULL JOIN annual_finance f USING (financial_year, ipsa_p_id);

        CREATE VIEW id_coverage AS
        WITH annual AS (
            SELECT financial_year, ipsa_p_id AS member_id FROM annual_id_check
        ), by_member AS (
            SELECT financial_year, parliamentary_id AS member_id,
                   count(*) AS line_count, sum(amount_paid_pence) AS paid_pence
            FROM claim_lines GROUP BY financial_year, parliamentary_id
        )
        SELECT financial_year, member_id, line_count, paid_pence,
            CASE WHEN financial_year NOT IN (SELECT financial_year FROM annual)
                    THEN 'no_annual_source'
                 WHEN a.member_id IS NULL THEN 'claims_only'
                 WHEN b.member_id IS NULL THEN 'annual_only'
                 ELSE 'shared_id' END AS coverage
        FROM annual a FULL JOIN by_member b USING (financial_year, member_id);

        CREATE VIEW identity_differences AS
        SELECT c.source_id, c.record_no, c.financial_year, c.parliamentary_id,
               c.mp_name AS claim_name, s.mp_name AS annual_name,
               c.constituency AS claim_seat, s.constituency AS annual_seat
        FROM claim_lines c JOIN annual_spend s
          ON s.financial_year = c.financial_year AND s.ipsa_p_id = c.parliamentary_id
        WHERE c.mp_name <> s.mp_name OR c.constituency <> s.constituency;

        CREATE VIEW repeated_numbers AS
        SELECT financial_year, claim_number, count(*) AS line_count,
               count(DISTINCT parliamentary_id) AS member_ids,
               count(DISTINCT row_sha256) AS distinct_rows
        FROM claim_lines GROUP BY financial_year, claim_number HAVING count(*) > 1;

        CREATE VIEW claim_amount_checks AS
        SELECT source_id, record_no, financial_year, parliamentary_id, status,
               amount_claimed_pence - amount_paid_pence - amount_not_paid_pence AS difference_pence
        FROM claim_lines;

        CREATE VIEW claim_status_summary AS
        SELECT financial_year, status, count(*) AS line_count,
               sum(amount_claimed_pence) AS claimed_pence, sum(amount_paid_pence) AS paid_pence,
               sum(amount_not_paid_pence) AS not_paid_pence, sum(amount_repaid_pence) AS repaid_pence
        FROM claim_lines GROUP BY financial_year, status;
    """)
    db.execute("CREATE VIEW budget_checks AS " + " UNION ALL ".join(
        f"""SELECT financial_year, ipsa_p_id, '{group}' AS budget,
                    {group}_budget_pence - {group}_spend_pence - {group}_remaining_pence
                    AS difference_pence FROM annual_spend"""
        for group in BUDGETS
    ))
