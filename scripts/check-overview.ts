// Runs Maya (and Jordan + edge fixtures) through the engine and buildOverview(), and checks the
// "Maya check" in docs/DASHBOARD.md v2 + issue #94 acceptance line by line. Run: npx tsx scripts/check-overview.ts
import studentProfile from "../src/data/mocks/profile.student.json";
import familyProfile from "../src/data/mocks/profile.family.json";
import { jordan, maya } from "../src/data/personas";
import { buildOverview, overviewSteps, statedGap, type OverviewModel } from "../src/lib/client/overview";
import { starterChips } from "../src/lib/client/chatCopy";
import { ASK_SPROUT_STARTERS } from "../src/lib/client/planCopy";
import { aboutTime, timeSpan } from "../src/lib/client/time";
import { CUSHION_SIZED_NOTE, ESTIMATE_BASIS } from "../src/components/intake/copy";
import { readFileSync } from "node:fs";
import { fallbackProfile } from "../src/lib/ai/profile";
import { buildPlanSkeleton } from "../src/lib/server/engine/plan";
import { GoalProfileSchema } from "../src/types/schemas";
import type { FinancialSnapshot, GoalProfile, IntakeAnswers } from "../src/types";

let failures = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`);
};

const mayaProfile = GoalProfileSchema.parse(studentProfile);
const jordanProfile = GoalProfileSchema.parse(familyProfile);
const run = (snapshot: FinancialSnapshot, profile: GoalProfile = mayaProfile, intake: IntakeAnswers = maya.intake) =>
  buildOverview(buildPlanSkeleton(profile, snapshot, intake), profile, snapshot);

const print = (name: string, o: OverviewModel) => {
  console.log(`\n=== ${name}`);
  console.log(`  persona   ${o.persona.label}: ${o.persona.tagline}`);
  console.log(`  month     ${o.month.sentence} bar ${JSON.stringify(o.month.bar)}`);
  console.log(`  cushion   ${o.cushion.title} | ${o.cushion.progressLine} | pct ${o.cushion.pct} milestone ${o.cushion.milestone}`);
  for (const g of o.goals) console.log(`  goal      [${g.tone}] ${g.line}${g.lever ? ` -> "${g.lever.label}" / "${g.lever.askSprout}"` : ""}`);
  for (const s of o.steps) {
    const extra = [s.feeLine && `fee: ${s.feeLine}`, s.url && `url: ${s.url}`, s.unlock, s.askSprout && `ask: ${s.askSprout}`].filter(Boolean).join(" | ");
    console.log(`  step ${s.n}    [${s.kind}/${s.stage}] ${s.title}: ${s.detail}${extra ? ` (${extra})` : ""}`);
  }
};

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

// Maya check (DASHBOARD.md v2, #94)
const m = run(maya.snapshot);
print("Maya", m);
console.log("\n=== Maya check (docs/DASHBOARD.md v2, #94)");
check(m.persona.label === "Experience Collector" && m.persona.tagline === "You'd rather have stories than stuff, so let's fund the stories.", "Persona chip: Experience Collector + taxonomy tagline");
check(m.nextMove.title === "Move $20 into your travel fund right now." && m.nextMove.detail === "You'll put $80 a month toward it. This starts it." && !m.nextMove.link, "Next move: rule D5 templates ($80), no link");
check(m.month.sentence === "Your $1,133 a month: $650 for fixed costs, $483 to work with.", `Month: "${m.month.sentence}"`);
check(m.month.income === 1133 && m.month.fixed === 650 && m.month.toWorkWith === 483, "Month numbers: $1,133 / $650 / $483");
check(JSON.stringify(m.month.bar) === JSON.stringify({ fixed: 650, cushion: 113, goals: 113, guiltFree: 257 }), "Month bar (4 parts): $650 / $113 / $113 / $257");
check(m.cushion.title === "Your safety cushion: $1,950", `Cushion title: "${m.cushion.title}"`);
check(m.cushion.progressLine === "$400 of $1,950 · 1 month covered in 3 months · full in 14 months", `Cushion: "${m.cushion.progressLine}"`);
check(m.cushion.saved === 400 && m.cushion.target === 1950 && m.cushion.milestone === 650 && m.cushion.milestoneInMonths === 3 && m.cushion.fullInMonths === 14 && !m.cushion.met && m.cushion.pct === 21, "Cushion numbers: $400 / $1,950, milestone $650 in 3, full in 14, 21%");
check(m.cushion.reason === "If money stops coming in for up to 3 months, your rent and bills are still covered." && m.cushion.note === "Already have savings set aside? It counts.", "Cushion reason + note");
const travel = m.goals.find((g) => g.goalId === "travel");
check(travel?.line === "Travel fund is $129 a month away." && travel.tone === "gap", `Goals: "${travel?.line}"`);
check(travel?.lever?.label === "See what moving $129 from guilt-free does" && travel.lever.askSprout === "What if I move $129 a month from guilt-free to my travel fund?", `P1 lever: "${travel?.lever?.label}"`);
const credit = m.goals.find((g) => g.goalId === "credit_building");
check(credit?.line === "Credit building: costs time, not money. Start by checking your free credit report." && !credit.lever, `Credit line (habit): "${credit?.line}"`);
const home = m.goals.find((g) => g.goalId === "first_home");
check(home?.line === "Home fund: $33 a month going in." && home.tone === "on_path" && !home.lever, `Home line: "${home?.line}"`);
check(m.goals.filter((g) => g.lever).length === 1, "Exactly one lever button (P1)");

const four = overviewSteps(m);
check(four.length === 4 && four.map((s) => s.n).join() === "1,2,3,4", "Overview shows 4 numbered steps");
check(four[0].kind === "move" && four[0].title === m.nextMove.title && four[0].askSprout === "Why this first?", `Step 1: move "${four[0].title}"`);
check(
  four[1].kind === "product" && four[1].productId === "pnc-virtual-wallet-student" && four[1].title === "Open PNC Virtual Wallet Student to hold it" &&
    /No monthly service fee/.test(four[1].feeLine ?? "") && four[1].url === "https://pnc.com/vwstudentsummary",
  `Step 2: "${four[1].title}" (fee line + URL)`,
);
check(four[2].kind === "product" && four[2].productId === "psecu-certificates" && four[2].stage === "next" && !!four[2].feeLine && !!four[2].url, `Step 3: "${four[2].title}"`);
check(
  four[3].kind === "product" && four[3].productId === "capital-one-platinum-secured" && four[3].stage === "later" &&
    /^Unlocks when your savings reach \$699/.test(four[3].unlock ?? "") && /first paycheck/.test(four[3].unlock ?? ""),
  `Step 4: "${four[3].title}" (${four[3].unlock})`,
);
check(m.steps.some((s) => s.kind === "habit" && s.title === "Check your free credit report" && s.url === "https://www.annualcreditreport.com"), "Credit habit step follows in the full list (Roadmap)");
check(m.steps.filter((s) => s.kind === "product").every((s) => words(s.detail) <= 20 && !!s.url), "Product steps: one sentence <= 20 words, catalog URL");
check(m.fnbFit?.productId === m.steps[1].productId && m.path.map((p) => p.productId).join() === "pnc-virtual-wallet-student,psecu-certificates,capital-one-platinum-secured", "Deprecated fnbFit/path mirror steps 2-4");
check(JSON.stringify(ASK_SPROUT_STARTERS) === JSON.stringify(["Why this first?", "What if I save $50 more a month?", "When can I get a credit card?"]), "Ask Sprout starter questions");

console.log("\n=== Time formatter (DASHBOARD.md v2)");
check([1, 14, 23].map(aboutTime).join("|") === "about 1 month|about 14 months|about 23 months", "Under 24 months: months");
check([24, 30, 192, 144].map(aboutTime).join("|") === "about 2 years|about 3 years|about 16 years|about 12 years", "24+ months: whole years, rounded");
check(aboutTime(682) === "more than 50 years" && timeSpan(601) === "more than 50 years" && timeSpan(600) === "50 years", "Over 50 years: capped");

console.log("\n=== Fixtures");
const broke = run({ ...maya.snapshot, monthlyFixedCosts: 1200 });
print("Surplus <= 0 (fixed $1,200)", broke);
check(broke.month.sentence === "Right now your costs use everything coming in. Your next move finds some breathing room.", "Surplus <= 0: month sentence");
check(broke.nextMove.title === "Open your bank app and find last week's 3 biggest buys." && broke.steps[0].title === broke.nextMove.title, "Surplus <= 0: Step one row 1 is step 1");
check(JSON.stringify(broke.month.bar) === JSON.stringify({ fixed: 1200, cushion: 0, goals: 0, guiltFree: 0 }), "Surplus <= 0: bar is all fixed costs");
const full = run({ ...maya.snapshot, savingsBalance: 2500 });
print("Cushion met (savings $2,500)", full);
check(full.cushion.met && full.cushion.progressLine === "Your safety cushion is full. Every savings dollar now goes to your goals." && full.cushion.pct === 100, "Cushion met: full sentence, 100%");
const passed = run({ ...maya.snapshot, savingsBalance: 800 });
check(passed.cushion.progressLine === "$800 of $1,950 · full in 11 months", `Milestone passed: dropped from the line ("${passed.cushion.progressLine}")`);
const creditGoal = mayaProfile.goals.find((g) => g.id === "credit_building")!;
const credit1Intake: IntakeAnswers = { ...maya.intake, goals: [{ id: "credit_building", priority: 1, horizonMonths: 12, why: "" }] };
const credit1Profile: GoalProfile = { ...mayaProfile, goals: [{ ...creditGoal, priority: 1 }] };
const c1 = run(maya.snapshot, credit1Profile, credit1Intake);
print("Credit habit only", c1);
check(c1.nextMove.title === "Check your free credit report now." && c1.nextMove.link === "https://www.annualcreditreport.com", "Rule D2 Step one (no money goals) carries the annualcreditreport.com link");
check(!c1.steps.some((s) => s.kind === "habit" && s.title === "Check your free credit report"), "Credit habit is not repeated after Step one");
// Duplicate goal ids in a profile (e.g. an AI profile repeating a goal) still give one line each.
const dupProfile: GoalProfile = { ...mayaProfile, goals: [...mayaProfile.goals, { ...mayaProfile.goals[2], priority: 3 }] };
const dup = run(maya.snapshot, dupProfile);
check(new Set(dup.goals.map((g) => g.goalId)).size === dup.goals.length, "Duplicate goal ids: one line per goal id");

const j = run(jordan.snapshot, jordanProfile, jordan.intake);
print("Jordan", j);
check(j.goals.every((g) => g.goalId !== "emergency_fund"), "Jordan: emergency_fund goal is the safety cushion block, not a goal line");
check(j.steps[1]?.productId === "capital-one-360-checking" && j.steps[1].title === "Open Capital One 360 Checking to hold it", `Jordan: step 2 is the top now account, not a tool (${j.steps[1]?.title})`);
check(j.month.sentence === "Your $2,400 a month: $1,650 for fixed costs, $750 to work with.", `Jordan month: "${j.month.sentence}"`);

console.log("\n=== Wording rules (all runs)");
for (const [name, o] of [["Maya", m], ["Surplus <= 0", broke], ["Cushion met", full], ["Credit habit only", c1], ["Jordan", j]] as const) {
  check(o.goals.slice(1).every((g) => g.tone !== "gap" && !g.lever && !/off track|behind|short/i.test(g.line)), `${name}: no gap tone, lever, or off-track wording below P1`);
  const all = [
    o.nextMove.title,
    o.nextMove.detail,
    o.month.sentence,
    o.cushion.title,
    o.cushion.progressLine,
    ...o.goals.map((g) => g.line),
    ...o.steps.flatMap((s) => [s.title, s.detail, s.feeLine ?? "", s.unlock ?? ""]),
  ];
  check(!all.some((t) => /\b(only|just|behind|should have|can't afford|waste)\b/i.test(t)), `${name}: no banned voice words`);
  check(!all.some((t) => /(?<!safety )\bcushion\b/i.test(t)), `${name}: always "safety cushion"`);
  check(!all.some((t) => /10\+/.test(t)), `${name}: no "10+ years"`);
  check(!o.goals.some((g) => /(credit building|everyday banking):.*\$/i.test(g.line)), `${name}: no dollars on habit lines`);
}

// #107 (SPROUT.md v3.3): habits only -> the whole savings share goes to the safety cushion; once the cushion is met the
// share stays as "Savings". Never "your savings goal", never a "Goals" segment with no money goal.
console.log("\n=== Habits only (#107)");
{
  const habitsOnly = (lifeStage: IntakeAnswers["lifeStage"], goals: IntakeAnswers["goals"], snapshot: FinancialSnapshot) => {
    const intake: IntakeAnswers = { ...maya.intake, lifeStage, values: ["simplicity"], goals };
    const profile = fallbackProfile(intake);
    const plan = buildPlanSkeleton(profile, snapshot, intake);
    return { plan, o: buildOverview(plan, profile, snapshot) };
  };
  const savingsGoalText = (plan: ReturnType<typeof buildPlanSkeleton>, o: OverviewModel) =>
    [plan.headline, plan.sproutSays, ...plan.spendingPlan.map((b) => b.note), o.month.sentence, ...o.goals.map((g) => g.line)].some((t) =>
      /your savings goal/i.test(t),
    );

  // Browser reproduction: credit building + everyday banking, $900/mo work-study, $500 fixed, $300 saved (cushion $1,500 not met).
  const notMet = habitsOnly(
    "student",
    [
      { id: "credit_building", priority: 1, horizonMonths: 12, why: "" },
      { id: "everyday_banking", priority: 2, horizonMonths: 12, why: "" },
    ],
    { hasSteadyIncome: false, incomeSources: [{ kind: "work_study", amount: 900, frequency: "monthly" }], monthlyFixedCosts: 500, monthlyDebtPayments: 0, savingsBalance: 300, creditBand: "building", isFnbCustomer: false },
  );
  check(
    notMet.o.month.bar.cushion === 180 && notMet.o.month.bar.goals === 0 && notMet.plan.allocation.length === 0,
    "habits only, cushion not met: all $180 of savings to the safety cushion, $0 goals (got cushion $" + notMet.o.month.bar.cushion + ", goals $" + notMet.o.month.bar.goals + ")",
  );
  check(notMet.plan.headline === "$180 a month toward your safety cushion" && !savingsGoalText(notMet.plan, notMet.o), 'habits only, cushion not met: headline "' + notMet.plan.headline + '", no "your savings goal"');
  check(notMet.o.month.goalsLabel === "Savings", 'habits only: the goals segment is labeled "Savings" (got "' + notMet.o.month.goalsLabel + '")');

  // Cushion-met reproduction (gen-253): young family, credit building only, $5,885/mo, $1,211 fixed, $20,529 saved.
  const met = habitsOnly(
    "young_family",
    [{ id: "credit_building", priority: 1, horizonMonths: 15, why: "" }],
    { hasSteadyIncome: true, incomeSources: [{ kind: "family", amount: 5885, frequency: "monthly" }], monthlyFixedCosts: 1211, monthlyDebtPayments: 0, savingsBalance: 20529, creditBand: "excellent", isFnbCustomer: true },
  );
  check(
    met.plan.headline === "$" + met.o.month.bar.goals.toLocaleString("en-US") + " a month in savings, ready for your next goal" && met.o.month.bar.cushion === 0 && !savingsGoalText(met.plan, met.o),
    'habits only, cushion met: headline "' + met.plan.headline + '", no "your savings goal"',
  );
  check(run(maya.snapshot).month.goalsLabel === "Goals", 'Maya (money goals): the goals segment stays "Goals"');
}

// #112: the intake shows no amount for the safety cushion; its note states the engine's rule, max($1,000, 3 x costs).
console.log("\n=== Intake safety cushion note (#112)");
{
  const jordanPlan = buildPlanSkeleton(jordanProfile, jordan.snapshot, jordan.intake);
  const tiny = buildPlanSkeleton(mayaProfile, { ...maya.snapshot, monthlyFixedCosts: 100, monthlyDebtPayments: 0 }, maya.intake);
  const jordanCosts = jordan.snapshot.monthlyFixedCosts + jordan.snapshot.monthlyDebtPayments;
  check(!ESTIMATE_BASIS.emergency_fund, 'no "Sprout\'s estimate" basis for the safety cushion (no "a student\'s basic costs")');
  check(
    /three months/.test(CUSHION_SIZED_NOTE) && /at least \$1,000/.test(CUSHION_SIZED_NOTE) && jordanPlan.cushionTarget === 3 * jordanCosts && tiny.cushionTarget === 1000,
    'cushion note matches the engine: "' + CUSHION_SIZED_NOTE + '" (Jordan $' + jordanPlan.cushionTarget + ", $100 costs -> $" + tiny.cushionTarget + ")",
  );
}

// #113: the landing preview's "Start here" is the hero plan's real Step one (rule D: a personal move, never "open an
// account"), and the cushion is called the safety cushion.
console.log("\n=== Landing preview (#113)");
{
  const landing = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
  const previewText = (stage: string) => landing.match(new RegExp('stage: "' + stage + '",\\s*text: "([^"]+)"'))?.[1] ?? "";
  const start = previewText("Start here");
  const mayaStepOne = run(maya.snapshot).nextMove.title;
  check(!/^open\b/i.test(start) && mayaStepOne.startsWith(start), 'Start here = Maya\'s Step one: "' + start + '" / "' + mayaStepOne + '"');
  check(/safety cushion/.test(previewText("Next")), 'Next names the safety cushion: "' + previewText("Next") + '"');
}

// #159 (DASHBOARD.md v2.1): a gap is stated only when guilt-free money can close it (turn_up_dial offered).
console.log("\n=== Gap stated only when closable (#159)");
{
  const mayaPlan = buildPlanSkeleton(mayaProfile, maya.snapshot, maya.intake);
  const mayaChips = starterChips(mayaPlan, mayaProfile, maya.snapshot).map((c) => c.question);
  check(run(maya.snapshot).goals.find((g) => g.goalId === "travel")?.line === "Travel fund is $129 a month away.", "Maya: travel line unchanged ($129 gap fits her guilt-free)");
  check(mayaChips.includes("How do I close the $129 gap for my travel fund?"), `Maya: gap chip unchanged (${JSON.stringify(mayaChips)})`);

  // Ben 8:44 AM: $92 a month to work with and a family goal said "Family fund is $154 a month away."
  const intake: IntakeAnswers = { ...maya.intake, goals: [{ id: "family", priority: 1, horizonMonths: 24, why: "" }] };
  const profile = fallbackProfile(intake);
  const snapshot: FinancialSnapshot = { ...maya.snapshot, incomeSources: [{ kind: "family", amount: 742, frequency: "monthly" }] };
  const plan = buildPlanSkeleton(profile, snapshot, intake);
  const o = buildOverview(plan, profile, snapshot);
  const family = o.goals.find((g) => g.goalId === "family");
  const alloc = plan.allocation.find((a) => a.goalId === "family");
  const chips = starterChips(plan, profile, snapshot).map((c) => c.question);
  console.log(`  $${plan.monthlySurplus} to work with; family needs $${alloc?.requiredMonthly}, gets $${alloc?.monthlyAmount}; line: "${family?.line}"${family?.lever ? ` -> "${family.lever.label}"` : ""}`);
  check(plan.monthlySurplus === 92, `regression: $92 a month to work with (got $${plan.monthlySurplus})`);
  check(!!alloc && !alloc.onTrack && statedGap(alloc) === null, "regression: family is off track and the gap is not closable");
  check(!!family && !/a month away/.test(family.line) && family.tone !== "gap", `regression: no stated gap ("${family?.line}")`);
  check(!chips.some((q) => /close the \$/.test(q)) && chips.includes("How can I reach my family fund sooner?"), `regression: chip "How can I reach my family fund sooner?" (${JSON.stringify(chips)})`);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
