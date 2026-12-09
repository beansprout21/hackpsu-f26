// Rule set D (docs/SPROUT.md): now / next / later with machine-readable unlock triggers.
import type { CreditBand, Product, Stage, UnlockTrigger } from "@/types";
import { usd, type EngineContext } from "./context";
import { providerName } from "@/data/providers";

export interface StageResult {
  stage: Stage;
  unlockCondition?: string;
  unlockTrigger?: UnlockTrigger;
}

// "unsure" is treated like "building" for ranking.
const BAND_RANK: Record<CreditBand, number> = { building: 0, unsure: 0, fair: 1, good: 2, excellent: 3 };
const BAND_LABEL: Record<CreditBand, string> = {
  building: "building",
  unsure: "building",
  fair: "fair",
  good: "good",
  excellent: "excellent",
};

const MORTGAGE_LIKE: Product["category"][] = ["mortgage", "home_equity"];
const INCOME_BASED: Product["category"][] = ["personal_loan", "auto_loan", "mortgage", "home_equity"];
const FOUNDATIONAL: Product["category"][] = ["checking", "savings", "education_tool"];
const DEPOSIT_GATED: Product["category"][] = ["cd", "credit_card"];

export const isSecuredCard = (p: Product) =>
  p.category === "credit_card" && (p.eligibility.creditBands?.includes("building") ?? false);
export const isMortgageLike = (p: Product) => MORTGAGE_LIKE.includes(p.category);

// Rule set E (#118): Sprout never recommends consumer credit as a step (personal loans and lines of credit,
// CashPlease, auto loans, student loans, home equity, business loans and lines). The only lending allowed is
// mortgages and homebuyer programs, for the first_home goal only, always `later` (see stageFor / candidateFor).
const CONSUMER_LENDING: Product["category"][] = ["personal_loan", "auto_loan", "student_loan", "home_equity"];
export const isConsumerLending = (p: Product) =>
  CONSUMER_LENDING.includes(p.category) || (p.category === "small_business" && /\b(loan|line of credit)\b/i.test(p.name));

// Hard eligibility: failing these can't be fixed by saving, waiting, or a life event.
export function isHardIneligible(p: Product, ctx: EngineContext): boolean {
  // #118 (includes v3.1 student loans; home equity also needs an owned home): no consumer credit, ever.
  if (isConsumerLending(p)) return true;
  if (p.eligibility.studentOnly && !ctx.isStudent) return true;
  if (p.eligibility.lifeStages && !p.eligibility.lifeStages.includes(ctx.intake.lifeStage)) return true;
  const bands = p.eligibility.creditBands;
  if (bands) {
    // Above every listed band (e.g. a secured card for someone with good credit): not for them.
    const maxRank = Math.max(...bands.map((b) => BAND_RANK[b]));
    if (BAND_RANK[ctx.snapshot.creditBand] > maxRank) return true;
  }
  return false;
}

export function isCreditBlocked(p: Product, ctx: EngineContext): boolean {
  const bands = p.eligibility.creditBands;
  return !!bands && !bands.includes(ctx.snapshot.creditBand);
}

// SPROUT.md v3.3 (#109): with no surplus, only products that cost nothing new can be now/next: an education tool,
// a $0-to-open product, or an everyday checking/savings account funded from savings already there (null deposit
// counts as not $0, except everyday checking with "no minimum balance", e.g. FNB Student Checking, clarified 4:25 AM).
export function costsNothingNew(p: Product, ctx: EngineContext): boolean {
  if (p.category === "education_tool" || p.minOpeningDeposit === 0) return true;
  if (p.category === "checking" && p.minOpeningDeposit === null && p.keyTerms.some((t) => /no minimum balance/i.test(t))) return true;
  return (p.category === "checking" || p.category === "savings") && p.minOpeningDeposit !== null && p.minOpeningDeposit <= ctx.snapshot.savingsBalance;
}

// Returns null when the product is dropped (fails with no reachable condition).
export function stageFor(p: Product, ctx: EngineContext): StageResult | null {
  const staged = stageByRules(p, ctx);
  if (!staged || staged.stage === "later" || ctx.math.monthlySurplus > 0 || costsNothingNew(p, ctx)) return staged;
  return {
    stage: "later",
    // The contract has no "surplus" trigger; a first paycheck is the life event that starts money coming in.
    unlockTrigger: { kind: "life_event", event: "first_paycheck" },
    unlockCondition: "When money is coming in each month",
  };
}

function stageByRules(p: Product, ctx: EngineContext): StageResult | null {
  if (isHardIneligible(p, ctx)) return null;
  const { snapshot, math } = ctx;
  const steady = snapshot.hasSteadyIncome;
  const needsIncome = INCOME_BASED.includes(p.category) || (p.category === "credit_card" && !isSecuredCard(p));

  if (isMortgageLike(p)) {
    // Rule set E (v3): mortgages and homebuyer programs wait for a full-time job + the safety cushion.
    // #118: always `later`, even once both are true; then the unlock is the user's own decision to buy.
    const amount = ctx.cushionTarget;
    if (steady && snapshot.savingsBalance >= amount) {
      return {
        stage: "later",
        unlockTrigger: { kind: "savings_threshold", amount },
        unlockCondition: "When you're ready to buy (your safety cushion is already full)",
      };
    }
    return {
      stage: "later",
      unlockTrigger: { kind: "savings_threshold", amount },
      unlockCondition:
        ctx.isStudent || !steady
          ? `When you have a full-time job and your ${usd(amount)} safety cushion is full`
          : `When your ${usd(amount)} safety cushion is full`,
    };
  }

  if (needsIncome && !steady) {
    return {
      stage: "later",
      unlockTrigger: { kind: "life_event", event: "first_paycheck" },
      unlockCondition: "When your first paycheck arrives",
    };
  }

  if (isCreditBlocked(p, ctx)) {
    const bands = p.eligibility.creditBands ?? [];
    const atLeast = bands.reduce((lo, b) => (BAND_RANK[b] < BAND_RANK[lo] ? b : lo), bands[0]);
    return {
      stage: "later",
      unlockTrigger: { kind: "credit_band", atLeast },
      unlockCondition: `When your credit range reaches ${BAND_LABEL[atLeast]}`,
    };
  }

  if (DEPOSIT_GATED.includes(p.category)) {
    const spare = snapshot.savingsBalance - ctx.cushionTarget;
    const deposit = p.minOpeningDeposit;
    if (deposit === null && p.category === "cd") {
      // Unpublished CD minimum (e.g. CD Specials): wait until the safety cushion is full, then check with FNB.
      if (spare < 0) {
        return {
          stage: "later",
          unlockTrigger: { kind: "savings_threshold", amount: ctx.cushionTarget },
          unlockCondition: `When your safety cushion reaches ${usd(ctx.cushionTarget)} (check the minimum with ${providerName(p.provider)})`,
        };
      }
    } else if (deposit !== null && isSecuredCard(p) && snapshot.savingsBalance < math.monthlyCosts + deposit) {
      // Rule set E (v3): secured card unlocks at savings >= 1 month of costs + minimum deposit (or the
      // first paycheck), decoupled from the 3-month cushion so credit building can start early.
      const amount = Math.ceil(math.monthlyCosts + deposit);
      return {
        stage: "later",
        unlockTrigger: { kind: "savings_threshold", amount },
        unlockCondition: `When your savings reach ${usd(amount)}: one month of costs plus the ${usd(deposit)} deposit${steady ? "" : " (or your first paycheck arrives)"}`,
      };
    }
  }

  const foundational = FOUNDATIONAL.includes(p.category) || p.minOpeningDeposit === 0;
  return { stage: foundational ? "now" : "next" };
}
