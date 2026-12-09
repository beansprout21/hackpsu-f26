// Compare accounts (/compare): pure ranking and money math over the catalog, no React.
// Bank-neutral by construction: the order depends only on published facts (rate, fee, deposit), never
// on the bank. Unknown facts sort after known ones and are labeled, never guessed.
import type { Product } from "@/types";
import { PROVIDERS } from "@/data/providers";

export type CompareKind = "savings" | "cd" | "checking" | "credit_card" | "education_tool" | "mortgage";

export const COMPARE_TABS: { id: CompareKind; label: string; blurb: string }[] = [
  { id: "savings", label: "Savings", blurb: "Where your safety cushion and goal funds live." },
  { id: "cd", label: "CDs", blurb: "A fixed rate for money you won't touch for a while." },
  { id: "checking", label: "Checking", blurb: "Your everyday home base for pay and spending." },
  { id: "credit_card", label: "First credit cards", blurb: "Cards built for people starting or rebuilding credit." },
  { id: "education_tool", label: "Free credit tools", blurb: "Watch your score and report without paying." },
  { id: "mortgage", label: "Homebuyer help", blurb: "First-home programs, grants and low-down-payment loans." },
];

export interface CompareFilters {
  noMonthlyFee: boolean;
  zeroToOpen: boolean;
  nearCampus: boolean;
}

export interface CompareRow {
  product: Product;
  bank: string;
  bankKind: "Bank" | "Credit union" | "Online bank";
  nearCampus: string | null;
  // Yearly interest on `amount` at the published APY, minus 12 monthly fees before any waiver. null = no published APY.
  yearlyInterest: number | null;
  yearlyFees: number | null;
  net: number | null;
  rank: number; // 1-based, after sorting
}

const KIND_LABEL = { bank: "Bank", credit_union: "Credit union", online_bank: "Online bank" } as const;

// Retirement and tax-advantaged accounts are an advisor's job (SPEC boundary); business products have their own goal.
const EXCLUDED = /\bIRA\b|\bHSA\b|Health Savings|retirement|Physicians/i;

export function inKind(p: Product, kind: CompareKind): boolean {
  if (p.category !== kind || EXCLUDED.test(p.name)) return false;
  if (kind === "credit_card") return !!p.eligibility.creditBands?.some((b) => b === "building" || b === "unsure");
  // Homebuyer help = first-home and low-down-payment programs; specialty loans (VA, USDA, ARM, construction) stay in the plan.
  if (kind === "mortgage")
    return !/adjustable|construction|renovation|rehabilitation|\bVA\b|USDA|fixed rate mortgage \(conventional\)/i.test(p.name) &&
      /first|homebuyer|home ownership|homeownership|grant|down payment|community|HomeReady|Home Possible|HomeOne|97%|FHA/i.test(`${p.name} ${p.forWho} ${p.keyTerms.join(" ")}`);
  if (kind === "education_tool") return p.goalTags.includes("credit_building");
  return true;
}

const roundCents = (n: number) => Math.round(n * 100) / 100;

// APY already includes compounding, so one year's interest on a steady balance is balance x APY.
export function yearlyInterest(p: Product, amount: number): number | null {
  if (p.apy === null || !Number.isFinite(amount) || amount < 0) return null;
  return roundCents((amount * p.apy) / 100);
}

export function yearlyFees(p: Product): number | null {
  return p.monthlyFee === null ? null : roundCents(p.monthlyFee * 12);
}

function passes(p: Product, f: CompareFilters): boolean {
  if (f.noMonthlyFee && p.monthlyFee !== 0) return false;
  if (f.zeroToOpen && p.minOpeningDeposit !== 0) return false;
  if (f.nearCampus && !PROVIDERS[p.provider].nearCampus) return false;
  return true;
}

// Deposit accounts: highest net dollars first; unknown rates after known ones; then lower fee, lower
// deposit, bank name. Cards, tools and programs: lower fee, lower deposit, then bank and product name.
export function compareRows(catalog: readonly Product[], kind: CompareKind, amount: number, filters: CompareFilters): CompareRow[] {
  const deposit = kind === "savings" || kind === "cd" || kind === "checking";
  const rows = catalog
    .filter((p) => inKind(p, kind) && passes(p, filters))
    .map((p): CompareRow => {
      const interest = deposit ? yearlyInterest(p, amount) : null;
      const fees = yearlyFees(p);
      return {
        product: p,
        bank: PROVIDERS[p.provider].name,
        bankKind: KIND_LABEL[PROVIDERS[p.provider].kind],
        nearCampus: PROVIDERS[p.provider].nearCampus,
        yearlyInterest: interest,
        yearlyFees: fees,
        net: interest === null ? null : roundCents(interest - (fees ?? 0)),
        rank: 0,
      };
    });
  const big = Number.MAX_SAFE_INTEGER;
  rows.sort(
    (a, b) =>
      (deposit ? (b.net ?? -big) - (a.net ?? -big) : 0) ||
      (a.yearlyFees ?? big) - (b.yearlyFees ?? big) ||
      (a.product.minOpeningDeposit ?? big) - (b.product.minOpeningDeposit ?? big) ||
      a.bank.localeCompare(b.bank) ||
      a.product.name.localeCompare(b.product.name),
  );
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usdCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (n: number) => (Math.abs(n) >= 100 ? usd.format(n) : usdCents.format(n));

// Plain-language headline for one row, e.g. "$160.00 a year on $5,000" or "No published rate".
export function valueLine(r: CompareRow, amount: number): string {
  if (r.yearlyInterest === null) return "Rate not published: check with the bank";
  return `${money(r.yearlyInterest)} a year on ${usd.format(amount)}`;
}

export function feeLine(p: Product): string {
  if (p.monthlyFee === null) return "Fees: see the bank";
  if (p.monthlyFee === 0) return p.category === "credit_card" ? "$0 annual fee" : "No monthly fee";
  return `${usdCents.format(p.monthlyFee)} a month before waivers`;
}

export function openLine(p: Product): string {
  if (p.minOpeningDeposit === null) {
    if (p.category !== "credit_card") return "Opening amount: see the bank";
    // A secured card with an unpublished deposit must not read as "no deposit".
    return /\bsecured\b/i.test(`${p.name} ${p.keyTerms.join(" ")}`) && !/\bunsecured\b/i.test(p.keyTerms.join(" ")) ? "Deposit: see the bank" : "No deposit";
  }
  if (p.minOpeningDeposit === 0) return "$0 to open";
  return `${usd.format(p.minOpeningDeposit)} ${p.category === "credit_card" ? "refundable deposit" : "to open"}`;
}

// Interest the top pick earns beyond this row, in dollars a year (fees are shown separately).
export function gapToBest(rows: CompareRow[], r: CompareRow): number | null {
  const best = rows.find((x) => x.yearlyInterest !== null);
  if (!best || r.yearlyInterest === null || best === r) return null;
  const gap = roundCents(best.yearlyInterest! - r.yearlyInterest);
  return gap > 0 ? gap : null;
}

export const parseAmount = (raw: string): number => {
  const n = Number(raw.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 10_000_000) : 0;
};
