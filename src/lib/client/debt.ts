// Debt payoff simulator: pure month-by-month math, no React. Behind the `debtSimulator` flag.
// Each month: interest accrues (APR / 12 on the balance), every debt gets its minimum, and whatever is
// left of the monthly budget goes to one target debt (avalanche = highest APR, snowball = smallest
// balance). A paid-off debt's minimum rolls into the target. Educational estimate, not a lender quote.

export type Strategy = "avalanche" | "snowball";

export interface DebtInput {
  id: string;
  name: string;
  balance: number; // dollars owed today
  apr: number; // percent, e.g. 24.99
  minPayment: number; // dollars a month
}

export interface PayoffEvent {
  id: string;
  name: string;
  month: number; // 1-based month it reaches $0
}

export type SimResult =
  | {
      ok: true;
      months: number;
      totalInterest: number;
      totalPaid: number;
      payoffOrder: PayoffEvent[];
    }
  | { ok: false; reason: "budget_below_minimums" | "never_pays_off" | "invalid_input"; needed?: number };

export const MAX_MONTHS = 600; // 50 years: beyond this the plan is not a plan
const cents = (n: number) => Math.round(n * 100) / 100;

export function validDebt(d: DebtInput): boolean {
  return (
    Number.isFinite(d.balance) && d.balance >= 0 && d.balance <= 10_000_000 &&
    Number.isFinite(d.apr) && d.apr >= 0 && d.apr <= 100 &&
    Number.isFinite(d.minPayment) && d.minPayment >= 0
  );
}

const minimumsOf = (debts: DebtInput[]) => cents(debts.filter((d) => d.balance > 0).reduce((s, d) => s + d.minPayment, 0));

export function simulate(input: DebtInput[], monthlyBudget: number, strategy: Strategy): SimResult {
  if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0 || !input.every(validDebt)) return { ok: false, reason: "invalid_input" };
  const debts = input.filter((d) => d.balance > 0).map((d) => ({ ...d }));
  if (debts.length === 0) return { ok: true, months: 0, totalInterest: 0, totalPaid: 0, payoffOrder: [] };
  const minimums = minimumsOf(debts);
  if (monthlyBudget + 1e-9 < minimums) return { ok: false, reason: "budget_below_minimums", needed: minimums };

  // Target order is fixed up front from today's balances and rates (how people actually follow a plan).
  const order = [...debts].sort((a, b) =>
    strategy === "avalanche" ? b.apr - a.apr || a.balance - b.balance : a.balance - b.balance || b.apr - a.apr,
  );

  let totalInterest = 0;
  let totalPaid = 0;
  const payoffOrder: PayoffEvent[] = [];
  const startTotal = debts.reduce((s, d) => s + d.balance, 0);

  for (let month = 1; month <= MAX_MONTHS; month++) {
    for (const d of debts) {
      if (d.balance <= 0) continue;
      const interest = cents((d.balance * d.apr) / 100 / 12);
      d.balance = cents(d.balance + interest);
      totalInterest += interest;
    }
    let budget = monthlyBudget;
    // Minimums first (never more than what's owed).
    for (const d of debts) {
      if (d.balance <= 0) continue;
      const pay = Math.min(d.minPayment, d.balance, budget);
      d.balance = cents(d.balance - pay);
      budget = cents(budget - pay);
      totalPaid += pay;
    }
    // Extra to the targets in strategy order.
    for (const t of order) {
      const d = debts.find((x) => x.id === t.id)!;
      if (budget <= 0) break;
      if (d.balance <= 0) continue;
      const pay = Math.min(d.balance, budget);
      d.balance = cents(d.balance - pay);
      budget = cents(budget - pay);
      totalPaid += pay;
    }
    for (const d of debts) {
      if (d.balance <= 0 && !payoffOrder.some((p) => p.id === d.id)) payoffOrder.push({ id: d.id, name: d.name, month });
    }
    if (debts.every((d) => d.balance <= 0)) {
      return { ok: true, months: month, totalInterest: cents(totalInterest), totalPaid: cents(totalPaid), payoffOrder };
    }
    // Growing for a year with nothing paid off: the budget can't beat the interest.
    if (month === 12 && payoffOrder.length === 0 && debts.reduce((s, d) => s + d.balance, 0) >= startTotal) {
      return { ok: false, reason: "never_pays_off" };
    }
  }
  return { ok: false, reason: "never_pays_off" };
}

export interface Comparison {
  avalanche: SimResult;
  snowball: SimResult;
  extra: SimResult | null; // avalanche with `extra` more a month
  interestSaved: number | null; // avalanche vs snowball
  extraSaves: { months: number; interest: number } | null;
}

export function compareStrategies(debts: DebtInput[], monthlyBudget: number, extra: number): Comparison {
  const avalanche = simulate(debts, monthlyBudget, "avalanche");
  const snowball = simulate(debts, monthlyBudget, "snowball");
  const more = extra > 0 ? simulate(debts, monthlyBudget + extra, "avalanche") : null;
  return {
    avalanche,
    snowball,
    extra: more,
    interestSaved: avalanche.ok && snowball.ok ? cents(snowball.totalInterest - avalanche.totalInterest) : null,
    extraSaves:
      more?.ok && avalanche.ok ? { months: avalanche.months - more.months, interest: cents(avalanche.totalInterest - more.totalInterest) } : null,
  };
}

export function formatDuration(months: number): string {
  if (months <= 0) return "now";
  const y = Math.floor(months / 12);
  const m = months % 12;
  const ys = y ? `${y} ${y === 1 ? "year" : "years"}` : "";
  const ms = m ? `${m} ${m === 1 ? "month" : "months"}` : "";
  return [ys, ms].filter(Boolean).join(" ");
}
