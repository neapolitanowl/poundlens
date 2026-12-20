# Methodology

## Principles

- Use official primary sources and preserve the source publication date.
- Distinguish parliamentary pay, staffing costs, office costs, and personal
  reimbursement; these are not interchangeable.
- Separate individual published claims from official annual budget totals.
- Retain refunds, rejected claims, and explicit missing values.
- Store currency values as integer pennies; do not round silently.
- Compare equivalent financial periods, time in office, and relevant budget types.
- Document reconciliation differences and missing coverage.
- Do not imply wrongdoing from spending levels or statistical outliers alone.

## Publication gate

Do not publish financial figures until source identities, schemas, coverage,
calculations, provenance, and reconciliation checks have been documented and
validated. Display provisional reporting periods clearly.

## v0.1 snapshot export

The review frontend uses the sum of available published annual spend categories (office, staffing, accommodation, winding-up, travel and subsistence, other costs). Missing components are listed independently. Annual and individual claim measures remain separate. The static data includes each claim's file year, record position, date, category, cost type, claim number, status and signed monetary fields. Source narratives and journey endpoints are omitted. Source hashes and official links support further verification. No financial-year party allocation is inferred from current party membership.

Before promoting a refreshed candidate to the reviewed site, check coverage, identity and reconciliation reports and the source publication notes. The manual workflow creates a candidate only. This version is a local review preview; it does not enable external publishing.

## v0.3 purpose and payment reporting

See [Claim-purpose reporting](claim-reporting.md) for the evidence-based dimensions, TV-licence rule change, review limitations and source links. The current version includes opt-in GitHub Pages publication and review-first scheduled recent-data refreshes. Claims and corresponding reports must be verified and promoted together; publication remains opt-in.
