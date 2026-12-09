// Picks up to 2 matches per goal from the scored catalog. Each product appears once, under its
// highest-priority goal. Second pick prefers a different stage so every goal shows a path:
// if the best is `now`, prefer a `later` unlock; otherwise prefer a `now` start.
// Bank-neutral (Nittany v4): ties break on lower monthly fee, then higher published APY, then name,
// never on catalog order; the second pick for a goal prefers a different bank than the first.
import type { Alternative, GoalId, Product, ProfiledGoal, ScoreBreakdown, Stage } from "@/types";
import { PROVIDERS, providerName } from "@/data/providers";
import { feeNote } from "./fees";
import { getCatalog } from "@/lib/server/catalog";
import type { EngineContext } from "./context";
import { scoreProduct, totalScore } from "./score";
import { stageFor, type StageResult } from "./stage";

export interface Candidate {
  product: Product;
  goalId: GoalId;
  breakdown: ScoreBreakdown;
  score: number;
  staging: StageResult;
}

const isRetirement = (p: Product) => /\bIRA\b|retirement/i.test(`${p.name} ${p.forWho}`);

export function candidateFor(
  product: Product,
  goal: Pick<ProfiledGoal, "id" | "priority">,
  ctx: EngineContext,
): Candidate | null {
  // #118: mortgages and homebuyer programs only ever serve the first_home goal.
  if (product.category === "mortgage" && goal.id !== "first_home") return null;
  // #126: small-business products (business checking and savings, business cards) only for a small_business goal.
  if (product.category === "small_business" && goal.id !== "small_business") return null;
  // #130: retirement accounts (IRA) are investing/tax territory, an FNB advisor's job (SPEC boundary): never matched.
  if (isRetirement(product)) return null;
  // #130: the safety cushion is savings, never borrowing: no credit card serves emergency_fund.
  if (product.category === "credit_card" && goal.id === "emergency_fund") return null;
  const breakdown = scoreProduct(product, goal, ctx);
  const staging = stageFor(product, ctx);
  if (!breakdown || !staging) return null;
  return { product, goalId: goal.id, breakdown, score: totalScore(breakdown), staging };
}

// Unknown fees rank after published ones; unknown APY ranks as 0.
const feeKey = (p: Product) => (p.monthlyFee === null ? 1e6 : p.monthlyFee);
const apyKey = (p: Product) => p.apy ?? 0;

// Students: an account built for students, then a bank they can walk into on campus, ranks first.
// Only for accounts you visit a branch for; a free online tool gains nothing from a campus branch.
const BRANCH_MATTERS: Product["category"][] = ["checking", "savings", "cd"];
const studentFitKey = (p: Product, ctx: EngineContext) =>
  !ctx.isStudent || !BRANCH_MATTERS.includes(p.category)
    ? 0
    : (p.eligibility.studentOnly ? 2 : 0) + (PROVIDERS[p.provider].nearCampus ? 1 : 0);

// Total order: score, then lower fee, then student fit, then higher APY, then curated rank, then name. Neutral across banks:
// no bank is preferred by catalog order, and the name is only the last, arbitrary tie-break.
export function compareCandidates(a: Candidate, b: Candidate, ctx?: EngineContext): number {
  return (
    b.score - a.score ||
    feeKey(a.product) - feeKey(b.product) ||
    (ctx ? studentFitKey(b.product, ctx) - studentFitKey(a.product, ctx) : 0) ||
    apyKey(b.product) - apyKey(a.product) ||
    curatedRank(a.product) - curatedRank(b.product) ||
    a.product.name.localeCompare(b.product.name)
  );
}

// Each bank's own products keep their curated order (e.g. homebuyer programs before an ARM); across
// banks, equal positions fall through to the name. No bank's whole list outranks another's.
const RANK_IN_PROVIDER: ReadonlyMap<string, number> = (() => {
  const counts = new Map<string, number>();
  const out = new Map<string, number>();
  for (const p of getCatalog()) {
    const n = counts.get(p.provider) ?? 0;
    out.set(p.id, n);
    counts.set(p.provider, n + 1);
  }
  return out;
})();
const curatedRank = (p: Product) => RANK_IN_PROVIDER.get(p.id) ?? 0;

export const byRank = (ctx: EngineContext) => (a: Candidate, b: Candidate) => compareCandidates(a, b, ctx);

const DEPOSIT: Product["category"][] = ["savings", "cd"];

// A second savings account or CD for the same goal must pay at least what the first one does: never
// steer someone from a published 2.90% APY to a 0.05% one just to show a different stage.
const worseDeposit = (c: Candidate, first: Candidate) =>
  DEPOSIT.includes(c.product.category) &&
  DEPOSIT.includes(first.product.category) &&
  c.product.apy !== null &&
  first.product.apy !== null &&
  c.product.apy < first.product.apy;

function pickSecond(all: Candidate[], first: Candidate): Candidate | undefined {
  const rest = all.filter((c) => !worseDeposit(c, first));
  const preferred: Stage = first.staging.stage === "now" ? "later" : "now";
  // The stage path comes first (every goal shows a path); within it, a different bank is preferred.
  const otherBank = (c: Candidate) => c.product.provider !== first.product.provider;
  return (
    rest.find((c) => c.staging.stage === preferred && otherBank(c)) ??
    rest.find((c) => c.staging.stage === preferred) ??
    rest.find((c) => c.staging.stage !== first.staging.stage && otherBank(c)) ??
    rest.find((c) => c.staging.stage !== first.staging.stage) ??
    rest.find(otherBank) ??
    rest[0]
  );
}

const pct = (n: number) => `${n.toFixed(2)}%`;

// Why an alternative is worth a look next to the match. Facts only, from the catalog: the first
// published advantage, else its own fee line so the trade-off is visible.
function alternativeReason(alt: Product, match: Product, ctx: EngineContext): string {
  const name = providerName(alt.provider);
  const rated = ["savings", "cd", "checking"].includes(alt.category) && alt.apy !== null && alt.apy > 0;
  if (rated && match.apy !== null && alt.apy! > match.apy) return `${name}: ${pct(alt.apy!)} APY vs ${pct(match.apy)}`;
  if (rated && match.apy === null && alt.apy! >= 1) return `${name}: ${pct(alt.apy!)} APY, published`;
  if (ctx.isStudent && PROVIDERS[alt.provider].nearCampus && !PROVIDERS[match.provider].nearCampus) {
    return `${name}: walk-in branch near campus`;
  }
  if (alt.minOpeningDeposit !== null && match.minOpeningDeposit !== null && alt.minOpeningDeposit < match.minOpeningDeposit) {
    return alt.minOpeningDeposit === 0 ? `${name}: $0 to open` : `${name}: opens with $${alt.minOpeningDeposit}`;
  }
  if (alt.monthlyFee === 0 && match.monthlyFee !== 0) return `${name}: ${alt.category === "credit_card" ? "no annual fee" : "no monthly fee"}`;
  const fee = feeNote(alt, ctx);
  return fee ? `${name}: ${/^[A-Z][a-z]/.test(fee) ? fee.charAt(0).toLowerCase() + fee.slice(1) : fee}` : `${name}: a similar option`;
}

const COMPARABLE: Product["category"][] = ["checking", "savings", "cd", "credit_card"];
const MAX_ALTERNATIVES = 2;

// Up to 2 products of the same type, for the same goal, from OTHER banks (one per bank), best-ranked
// first. A `later` alternative is only shown next to a `later` match.
export function alternativesFor(c: Candidate, ctx: EngineContext, exclude: ReadonlySet<string>): Alternative[] {
  if (!COMPARABLE.includes(c.product.category)) return [];
  const seenBanks = new Set<string>([c.product.provider]);
  const out: Alternative[] = [];
  const ranked = getCatalog()
    .filter((p) => p.category === c.product.category && p.provider !== c.product.provider && !exclude.has(p.id))
    .map((p) => candidateFor(p, { id: c.goalId, priority: 1 }, ctx))
    .filter((x): x is Candidate => x !== null && (x.staging.stage !== "later" || c.staging.stage === "later"))
    .sort(byRank(ctx));
  for (const alt of ranked) {
    if (seenBanks.has(alt.product.provider)) continue;
    seenBanks.add(alt.product.provider);
    out.push({ productId: alt.product.id, reason: alternativeReason(alt.product, c.product, ctx) });
    if (out.length >= MAX_ALTERNATIVES) break;
  }
  return out;
}

export function selectMatches(ctx: EngineContext): Candidate[] {
  const catalog = getCatalog();
  const used = new Set<string>();
  const picked: Candidate[] = [];
  const goals = [...ctx.profile.goals].sort((a, b) => a.priority - b.priority);

  for (const goal of goals) {
    const ranked = catalog
      .filter((p) => !used.has(p.id))
      .map((p) => candidateFor(p, goal, ctx))
      .filter((c): c is Candidate => c !== null)
      .sort(byRank(ctx));
    const first = ranked[0];
    if (!first) continue;
    const second = pickSecond(ranked.slice(1), first);
    for (const c of [first, second]) {
      if (c) {
        picked.push(c);
        used.add(c.product.id);
      }
    }
  }
  return picked;
}
