export interface NationalSummary {
  financial_year: string;
  mp_count: number;
  total_spend_pence: number;
  median_total_spend_pence: number;
  median_office_spend_pence: number;
}

export interface ClaimStatusRow {
  status: string;
  lines: number;
  claimed_pence: number;
  paid_pence: number;
  not_paid_pence: number;
  repaid_pence: number;
}

export interface ClaimCategoryRow {
  category: string;
  lines: number;
  claimed_pence: number;
  paid_pence: number;
}

export interface YearSummary {
  national: NationalSummary;
  claims: { by_category: ClaimCategoryRow[]; by_status: ClaimStatusRow[] };
}

export interface Summary {
  dataset_version: string;
  stage: string;
  years: Record<string, YearSummary>;
}

export interface SpendRow {
  office_budget_pence: number | null;
  office_spend_pence: number | null;
  office_remaining_pence: number | null;
  staffing_budget_pence: number | null;
  staffing_spend_pence: number | null;
  staffing_remaining_pence: number | null;
  accommodation_budget_pence: number | null;
  accommodation_spend_pence: number | null;
  accommodation_remaining_pence: number | null;
  winding_up_budget_pence: number | null;
  winding_up_spend_pence: number | null;
  winding_up_remaining_pence: number | null;
  travel_subsistence_uncapped_pence: number | null;
  other_costs_uncapped_pence: number | null;
  mp_name?: string;
  constituency?: string;
}

export interface FinanceRow {
  basic_salary_pence: number | null;
  additional_salary_pence: number | null;
  resettlement_loss_of_office_pence: number | null;
  reward_recognition_payments_pence: number | null;
}

export interface ClaimSummaryRow {
  category: string;
  status: string;
  lines: number;
  claimed_pence: number;
  paid_pence: number;
  not_paid_pence: number;
  repaid_pence: number;
}

export interface MpEntry {
  member_id: string;
  name: string;
  constituency: string;
  party: string | null;
  party_abbreviation: string | null;
  years: Record<string, { spend: SpendRow; finance: FinanceRow; claims: ClaimSummaryRow[] }>;
}

export interface ClaimLine {
  claim_number: string;
  claim_date: string;
  category: string;
  cost_type: string;
  status: string;
  amount_claimed_pence: number;
  amount_paid_pence: number;
  amount_not_paid_pence: number;
  amount_repaid_pence: number;
}

export interface MpProfile {
  member_id: string;
  name?: string;
  years?: Record<string, { spend: SpendRow; finance: FinanceRow; claims: ClaimLine[] }>;
  claims_by_year?: Record<string, ClaimLine[]>;
  names: { ordinal: number; start_date: string; end_date: string | null; display_name: string; list_name: string }[];
  parties: { ordinal: number; party_id: number; party_name: string; party_abbreviation: string; start_date: string; end_date: string | null }[];
  memberships: { ordinal: number; house: number; constituency_id: number; constituency: string; start_date: string; end_date: string | null }[];
}
