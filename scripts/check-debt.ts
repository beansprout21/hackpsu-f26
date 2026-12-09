// Debt payoff simulator + feature flag checks. Run: npx tsx scripts/check-debt.ts
import { compareStrategies, formatDuration, simulate, type DebtInput } from "../src/lib/client/debt";
import { FLAGS, flagValue } from "../src/lib/client/flags";

let failures = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`);
};
const d = (id: string, balance: number, apr: number, minPayment: number): DebtInput => ({ id, name: id, balance, apr, minPayment });

console.log("=== One debt vs the amortization formula");
// $5,000 at 20% APR paying $200: n = -ln(1 - rB/P) / ln(1 + r) = 32.6 -> 33 months; interest about $1,520.
const one = simulate([d("card", 5000, 20, 200)], 200, "avalanche");
check(one.ok && one.months === 33, `months = 33 (got ${one.ok ? one.months : one.reason})`);
check(one.ok && Math.abs(one.totalInterest - 1520) < 15, `interest about $1,520 (got ${one.ok ? one.totalInterest : "-"})`);
check(one.ok && Math.abs(one.totalPaid - (5000 + one.totalInterest)) < 0.05, "paid = principal + interest (to the cent)");
const zero = simulate([d("loan", 1200, 0, 100)], 100, "avalanche");
check(zero.ok && zero.months === 12 && zero.totalInterest === 0, "0% APR: $1,200 at $100 is exactly 12 months, $0 interest");

console.log("=== Strategies");
const debts = [d("card", 3000, 27.99, 90), d("car", 9000, 6.5, 250), d("store", 600, 19.99, 25)];
const cmp = compareStrategies(debts, 600, 100);
check(cmp.avalanche.ok && cmp.snowball.ok, "both strategies finish");
check(cmp.interestSaved !== null && cmp.interestSaved >= 0, `avalanche never costs more interest than snowball (saves $${cmp.interestSaved})`);
check(cmp.snowball.ok && cmp.snowball.payoffOrder[0].id === "store", "snowball clears the smallest balance first");
check(cmp.avalanche.ok && cmp.avalanche.payoffOrder.findIndex((p) => p.id === "card") < cmp.avalanche.payoffOrder.findIndex((p) => p.id === "car"), "avalanche clears the 27.99% card before the 6.5% car");
check(!!cmp.extraSaves && cmp.extraSaves.months > 0 && cmp.extraSaves.interest > 0, `+$100 a month saves time and interest (${cmp.extraSaves?.months} months, $${cmp.extraSaves?.interest})`);
check(cmp.avalanche.ok && cmp.avalanche.payoffOrder.length === 3 && cmp.avalanche.payoffOrder.every((p, i, a) => i === 0 || a[i - 1].month <= p.month), "every debt paid, payoff months in order");

console.log("=== Edge cases");
const below = simulate(debts, 300, "avalanche");
check(!below.ok && below.reason === "budget_below_minimums" && below.needed === 365, "budget under the minimums says how much is needed ($365)");
const never = simulate([d("card", 10000, 30, 200)], 200, "avalanche");
check(!never.ok && never.reason === "never_pays_off", "$200 a month can't beat 30% on $10,000: never pays off");
check(simulate([], 100, "snowball").ok, "no debts: done now");
check(simulate([d("x", 0, 20, 50)], 50, "avalanche").ok, "a $0 balance is already paid");
for (const bad of [d("x", -5, 10, 10), d("x", NaN, 10, 10), d("x", 100, 150, 10), d("x", 100, 10, Infinity)]) {
  const r = simulate([bad], 100, "avalanche");
  check(!r.ok && r.reason === "invalid_input", `invalid input rejected (${JSON.stringify(bad)})`);
}
check(!simulate([d("x", 100, 10, 10)], NaN, "avalanche").ok, "NaN budget rejected");
const huge = simulate([d("x", 10_000_000, 99, 1)], 1_000_000_000, "avalanche");
check(huge.ok && huge.months === 1, "a huge budget pays it all in month 1");

console.log("=== Format");
check(formatDuration(33) === "2 years 9 months" && formatDuration(12) === "1 year" && formatDuration(1) === "1 month" && formatDuration(0) === "now", "durations read naturally");

console.log("=== Flag (ships OFF)");
check(FLAGS.debtSimulator.envDefault === false, "debtSimulator is off by default");
check(flagValue("debtSimulator", {}) === false && flagValue("debtSimulator", { debtSimulator: true }) === true, "a stored choice overrides the default");

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
