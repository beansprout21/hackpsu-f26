// Compare accounts logic checks (no React). Run: npx tsx scripts/check-compare.ts
import { getCatalog } from "../src/lib/server/catalog";
import { COMPARE_TABS, compareRows, gapToBest, inKind, openLine, parseAmount, valueLine, yearlyInterest } from "../src/lib/client/compare";

let failures = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`);
};
const catalog = getCatalog();
const none = { noMonthlyFee: false, zeroToOpen: false, nearCampus: false };

console.log("=== Money math");
const ally = catalog.find((p) => p.id === "ally-online-savings")!;
check(yearlyInterest(ally, 2000) === 64, `Ally 3.20% on $2,000 = $64.00 a year (got ${yearlyInterest(ally, 2000)})`);
check(yearlyInterest(ally, 0) === 0, "$0 balance earns $0");
check(yearlyInterest({ ...ally, apy: null }, 2000) === null, "unpublished APY gives null, never a guess");
check(parseAmount("$5,000") === 5000 && parseAmount("abc") === 0 && parseAmount("-5") === 0 && parseAmount("1e99") === 10_000_000, "parseAmount strips $ and commas, rejects junk, caps huge input");

console.log("=== Ranking");
for (const tab of COMPARE_TABS) {
  const rows = compareRows(catalog, tab.id, 2000, none);
  const banks = new Set(rows.map((r) => r.bank));
  check(rows.length >= 3 && banks.size >= 3, `${tab.label}: ${rows.length} options from ${banks.size} banks`);
  check(rows.every((r, i) => r.rank === i + 1), `${tab.label}: ranks are 1..n`);
}
const savings = compareRows(catalog, "savings", 2000, none);
const known = savings.filter((r) => r.net !== null);
check(known.every((r, i) => i === 0 || known[i - 1].net! >= r.net!), "savings: known net dollars in descending order");
check(savings.findIndex((r) => r.net === null) === -1 || savings.findIndex((r) => r.net === null) >= known.length, "savings: unpublished rates sort after published ones");
check(savings[0].product.id === "ally-online-savings", `savings: top pick is the highest published APY (${savings[0].product.id})`);
check(!savings.some((r) => /IRA|HSA|Health Savings/i.test(r.product.name)), "savings: no IRA or HSA (advisor territory)");
const cds = compareRows(catalog, "cd", 10000, none);
check(cds[0].product.apy === Math.max(...cds.map((r) => r.product.apy ?? 0)), `CDs: top pick has the best APY (${cds[0].product.id})`);
check(gapToBest(cds, cds[0]) === null && (cds.length < 2 || cds[1].net === null || gapToBest(cds, cds[1])! >= 0), "gapToBest: none for the top pick, non-negative for others");

console.log("=== Filters");
const noFee = compareRows(catalog, "savings", 2000, { ...none, noMonthlyFee: true });
check(noFee.length > 0 && noFee.every((r) => r.product.monthlyFee === 0), "no monthly fee filter");
const zero = compareRows(catalog, "checking", 2000, { ...none, zeroToOpen: true });
check(zero.length > 0 && zero.every((r) => r.product.minOpeningDeposit === 0), "$0 to open filter");
const campus = compareRows(catalog, "checking", 2000, { ...none, nearCampus: true });
check(campus.length > 0 && campus.every((r) => !!r.nearCampus), `near campus filter (${[...new Set(campus.map((r) => r.bank))].join(", ")})`);
check(compareRows(catalog, "mortgage", 0, { noMonthlyFee: true, zeroToOpen: true, nearCampus: true }).length >= 0, "all filters together never throw");

console.log("=== Scope");
const cards = compareRows(catalog, "credit_card", 0, none);
check(cards.every((r) => r.product.eligibility.creditBands?.includes("building")), "first credit cards: only cards open to people building credit");
const homes = compareRows(catalog, "mortgage", 0, none);
check(homes.some((r) => r.bank === "Chase") && homes.some((r) => r.bank === "PSECU") && homes.some((r) => r.bank === "FNB"), `homebuyer help: ${homes.map((r) => r.product.id).join(", ")}`);
check(!homes.some((r) => /Adjustable|Construction|VA Home|USDA/i.test(r.product.name)), "homebuyer help: no ARMs, construction or VA/USDA loans");
check(!catalog.some((p) => p.category === "small_business" && COMPARE_TABS.some((t) => inKind(p, t.id))), "business products stay out of the personal compare tabs");

console.log("=== Copy");
check(valueLine(savings[0], 2000) === "$64.00 a year on $2,000", `value line: "${valueLine(savings[0], 2000)}"`);
check(openLine(catalog.find((p) => p.id === "capital-one-platinum-secured")!) === "$49 refundable deposit", "card deposit reads as refundable");
check(openLine(catalog.find((p) => p.id === "psecu-secured-visa")!) === "Deposit: see the bank", "secured card with unpublished deposit never reads as no deposit");
check(openLine(catalog.find((p) => p.id === "citizens-amp-mastercard")!) === "No deposit", "unsecured card reads as no deposit");

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
