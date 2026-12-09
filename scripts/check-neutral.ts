// Bank-neutrality checks over the catalog and the 9 scenarios. Run: npx tsx scripts/check-neutral.ts
import { PROVIDER_IDS } from "../src/data/providers";
import { scenarios } from "../src/data/scenarios";
import { getCatalog, getProduct } from "../src/lib/server/catalog";
import { buildPlanSkeleton } from "../src/lib/server/engine/plan";

let failures = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`);
};

console.log("=== Catalog coverage");
const catalog = getCatalog();
for (const id of PROVIDER_IDS) {
  const mine = catalog.filter((p) => p.provider === id);
  const cats = new Set(mine.map((p) => p.category));
  check(mine.length >= 3 && cats.size >= 3, `${id}: ${mine.length} products in ${cats.size} categories`);
}
check(catalog.every((p) => p.sourceUrls.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.verified)), "every product has a source URL and a verified date");
const named = catalog.filter((p) => !p.name.toLowerCase().startsWith(p.provider === "capital-one" ? "capital one" : p.provider));
check(named.length === 0, `every product name starts with its bank${named.length ? `: ${named.map((p) => p.id).join(", ")}` : ""}`);
// Each goal that has deposit products has a choice from at least 4 banks.
for (const goal of ["emergency_fund", "travel", "first_home", "education", "family"] as const) {
  const banks = new Set(catalog.filter((p) => (p.category === "savings" || p.category === "cd") && p.goalTags.includes(goal)).map((p) => p.provider));
  check(banks.size >= 4, `${goal}: savings or CD from ${banks.size} banks`);
}
for (const cat of ["credit_card", "education_tool", "mortgage"] as const) {
  const banks = new Set(catalog.filter((p) => p.category === cat).map((p) => p.provider));
  check(banks.size >= (cat === "mortgage" ? 5 : 3), `${cat}: offered by ${banks.size} banks`);
}

console.log("=== Plans");
const seen = new Set<string>();
for (const s of scenarios) {
  const plan = buildPlanSkeleton(s.profile, s.snapshot, s.intake);
  for (const m of plan.matches) {
    seen.add(getProduct(m.productId)!.provider);
    for (const a of m.alternatives ?? []) seen.add(getProduct(a.productId)!.provider);
  }
  // Second deposit pick for a goal never pays less than the first (published APYs).
  const byGoal = new Map<string, number[]>();
  for (const m of plan.matches) {
    const p = getProduct(m.productId)!;
    if ((p.category === "savings" || p.category === "cd") && p.apy !== null) byGoal.set(m.goalId, [...(byGoal.get(m.goalId) ?? []), p.apy]);
  }
  const worse = [...byGoal.values()].some((apys) => apys.length > 1 && apys[1] < apys[0]);
  check(!worse, `${s.name}: no lower-APY deposit after a higher one for the same goal`);
  // Free credit tools open to anyone beat ones that need an account at that bank.
  const tool = plan.matches.find((m) => m.goalId === "credit_building" && getProduct(m.productId)!.category === "education_tool");
  if (tool) check(tool.productId !== "credit-center", `${s.name}: credit tool is open to anyone (${tool.productId})`);
}
check(seen.size === PROVIDER_IDS.length, `all ${PROVIDER_IDS.length} banks appear in plans or alternatives (${[...seen].sort().join(", ")})`);

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
