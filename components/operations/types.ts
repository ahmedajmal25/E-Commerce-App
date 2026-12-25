// What /api/admin/* and /api/manage/help return.

export type Plan = "complimentary" | "trialing" | "active" | "past_due" | "cancelled";

export interface AdminStatus {
  platform: string;
  email: string;
  waiting_questions: number;
  open_reports: number;
  jobs: { late: boolean; last_success: string | null; last_error: string };
}

export interface AdminOverview {
  shops: number;
  plans: Record<Plan | "trial_ended", number>;
  currency: string;
  monthly_income: string;
  unpaid_income: string;
  new_shops: number;
  new_shops_before: number;
  trials_ending: { id: number; name: string; trial_ends_at: string }[];
  failed_payments: { id: number; name: string }[];
  setup: { step: "created" | "products" | "payments" | "published" | "first_order"; reached: number; stopped_here: number }[];
}

export interface ShopRow {
  id: number;
  name: string;
  slug: string;
  url: string;
  owner_email: string;
  is_published: boolean;
  is_suspended: boolean;
  plan: Plan;
  plan_is_current: boolean;
  trial_ends_at: string;
  created_at: string;
}

export type Problem =
  | "suspended" | "past_due" | "plan_ended" | "no_products" | "no_payment"
  | "stripe_unfinished" | "unpublished" | "slow_to_ship" | "no_contact";

export interface Suspension {
  ground: "illegal" | "terms";
  ground_label: string;
  reason: string;
  created_at: string;
}

export interface LogEntry {
  id: number;
  created_at: string;
  staff_email: string;
  shop_id: number;
  shop_name: string;
  action: "trial_set" | "made_complimentary" | "suspended" | "reopened" | "help_answered" | "help_closed" | "report_decided";
  details: { last_day?: string; reason?: string; decision?: string };
}

export interface Question {
  id: number;
  shop: { id: number; name: string };
  subject: string;
  status: "waiting" | "answered" | "closed";
  created_at: string;
  updated_at: string;
}

export interface QuestionThread extends Question {
  messages: { id: number; from_staff: boolean; body: string; created_at: string }[];
}

export interface AdminShop extends ShopRow {
  contact_email: string;
  has_subscription: boolean;
  suspension: Suspension | null;
  problems: Problem[];
  figures: {
    products: number;
    hidden_products: number;
    sold_out_products: number;
    orders: number;
    recent_orders: number;
    recent_revenue: string;
    currency: string;
  };
  latest_orders: { number: string; status: "pending" | "paid" | "confirmed" | "shipped" | "delivered" | "cancelled"; total: string; currency: string; created_at: string }[];
  questions: Question[];
  open_reports: number;
  log: LogEntry[];
}

export interface Report {
  id: number;
  shop: { id: number; name: string };
  kind: "illegal" | "counterfeit" | "scam" | "privacy" | "child_safety" | "other";
  page: string;
  explanation: string;
  name: string;
  email: string;
  created_at: string;
  decided_at: string | null;
  decision: string;
}
