import Link from "next/link";
import { ArrowRight, Landmark, Route, Shrub, Sprout, Target, TreeDeciduous } from "lucide-react";
import { TypedPhrase } from "@/components/landing/TypedPhrase";
import { LinkPendingIcon } from "@/components/layout/LinkPendingIcon";
import { SproutSays } from "@/components/sprout/SproutSays";
import { cn } from "@/lib/utils";
import { getCatalog } from "@/lib/server/catalog";
import { compareRows, money } from "@/lib/client/compare";
import { PROVIDER_IDS } from "@/data/providers";

const BENEFITS = [
  {
    icon: Target,
    title: "Built around what matters to you",
    body: "Share what you're working toward, and your plan takes shape around it.",
  },
  {
    icon: Route,
    title: "Always know your next step",
    body: "A clear path from today to your bigger goals, one step at a time.",
  },
  {
    icon: Landmark,
    title: "Walk in feeling prepared",
    body: "Compare real accounts from 7 banks and credit unions, then take your plan to whichever fits you.",
  },
] as const;

// Stage colors are semantic: success = start here, brand = next, warning = later.
// The growing icon sizes (seedling, shrub, tree) are a deliberate exception to "icon = line height".
const PREVIEW = [
  {
    stage: "Start here",
    text: "Move $20 into your travel fund",
    icon: Sprout,
    size: "size-4",
    dot: "bg-success-soft text-success",
    label: "text-success",
  },
  {
    stage: "Next",
    text: "Build your safety cushion",
    icon: Shrub,
    size: "size-5",
    dot: "bg-brand-100 text-brand-600",
    label: "text-brand-600",
  },
  {
    stage: "Later",
    text: "Your first home",
    icon: TreeDeciduous,
    size: "size-6",
    dot: "bg-warning-soft text-warning",
    label: "text-warning",
    when: "Once your cushion is in place",
  },
] as const;

function StartButton({ className }: { className?: string }) {
  return (
    <Link
      href="/intake"
      className={cn(
        "group inline-flex h-14 w-full items-center justify-center rounded-xl bg-primary px-8 text-lead font-semibold text-primary-foreground shadow-card transition-[background-color,box-shadow,transform] duration-200 outline-none select-none",
        "hover:bg-primary-hover hover:shadow-raised active:translate-y-px active:bg-primary-active",
        "focus-visible:ring-4 focus-visible:ring-ring/40 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        "sm:w-auto motion-reduce:transition-none",
        className,
      )}
    >
      <span className="inline-flex items-center gap-2">
        Start my plan
        <LinkPendingIcon className="size-6">
          <ArrowRight
            className="size-6 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none"
            aria-hidden
          />
        </LinkPendingIcon>
      </span>
    </Link>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-12 sm:px-6 sm:py-20 lg:px-10">
      <section className="grid items-center gap-12 md:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <h1 className="text-title font-semibold text-balance sm:text-display">
              {/* Screen readers get the sentence once; what's shown is decorative. Phones (#180) keep
                  the original static sentence; the typing word is sm+ only. */}
              <span className="sr-only">Most banks start with your credit score. Sprout starts with your life.</span>
              <span aria-hidden className="sm:block">
                Most banks start with your credit score.{" "}
              </span>
              <span aria-hidden className="text-brand-700 sm:hidden">
                Sprout starts with your life.
              </span>
              <span aria-hidden className="hidden text-brand-700 sm:block">
                <TypedPhrase />
              </span>
            </h1>
            <p className="max-w-prose text-lead text-muted-foreground">
              Tell Sprout what you&apos;re working toward and get a step-by-step plan, starting with
              something you can do this week.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <StartButton className="sm:self-start" />
            <span className="text-small text-muted-foreground">
              Swipe what you value → Set your goals → Get your plan
            </span>
            <Link
              href="/compare"
              className="self-start rounded text-small font-semibold text-brand-700 underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Just comparing? See every bank side by side
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-6 rounded-3xl bg-card p-6 shadow-card">
          <SproutSays>
            Hi, I&apos;m Sprout! Let&apos;s start with what you want, like a trip, a safety cushion,
            or your first place. The numbers come after.
          </SproutSays>
          <p className="-mb-2 text-caption text-muted-foreground">Your plan will look like this</p>
          <ol className="flex flex-col" aria-label="Example plan">
            {PREVIEW.map(({ icon: Icon, ...item }, i) => (
              <li key={item.stage} className="flex gap-4">
                <div className="flex flex-col items-center" aria-hidden>
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", item.dot)}>
                    <Icon className={item.size} />
                  </span>
                  {i < PREVIEW.length - 1 && <span className="my-1 w-0.5 flex-1 rounded-full bg-border" />}
                </div>
                <div className={cn("flex min-w-0 flex-col pt-1", i < PREVIEW.length - 1 && "pb-6")}>
                  <span className={cn("text-caption font-semibold tracking-wide uppercase", item.label)}>
                    {item.stage}
                  </span>
                  <span className="text-small">{item.text}</span>
                  {"when" in item && <span className="text-caption text-muted-foreground">{item.when}</span>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <SavingsSpread />

      <section aria-label="Why Sprout" className="mt-16 grid gap-8 border-t border-border pt-10 sm:grid-cols-3">
        {BENEFITS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <Icon className="size-6 shrink-0 text-brand-600" aria-hidden />
              <h2 className="text-body font-semibold">{title}</h2>
            </div>
            <p className="max-w-[38ch] text-small text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}

const SPREAD_AMOUNT = 2000;

// The landing's one proof point, computed from the verified catalog at build time: what the same
// balance earns in a year across savings accounts with a published rate. Bank-neutral: it shows the
// spread, names only the top earner, and links to the full side-by-side table.
function SavingsSpread() {
  const rows = compareRows(getCatalog(), "savings", SPREAD_AMOUNT, { noMonthlyFee: false, zeroToOpen: false, nearCampus: false })
    .filter((r) => r.yearlyInterest !== null)
    .sort((a, b) => b.yearlyInterest! - a.yearlyInterest!);
  if (rows.length < 2) return null;
  const hi = rows[0];
  const lo = rows[rows.length - 1];
  if (hi.yearlyInterest! <= lo.yearlyInterest!) return null;
  const banks = PROVIDER_IDS.length;
  const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(SPREAD_AMOUNT);
  return (
    <section aria-labelledby="spread" className="mt-14 rounded-3xl bg-brand-700 px-6 py-10 text-white sm:mt-20 sm:px-12 sm:py-14">
      <div className="grid items-end gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-4">
          <h2 id="spread" className="text-title font-semibold text-balance">
            The same {amount} in savings earns {money(lo.yearlyInterest!)} a year at one bank and {money(hi.yearlyInterest!)} at another.
          </h2>
          <p className="max-w-prose text-body text-brand-100">
            Sprout puts every account it tracks from {banks} banks and credit unions in dollars, using each bank&apos;s own
            published terms and the date it checked them. No bank pays to be listed or ranked.
          </p>
          <Link
            href="/compare"
            className="mt-2 inline-flex h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-body font-semibold text-brand-700 outline-none transition-colors hover:bg-brand-50 focus-visible:ring-4 focus-visible:ring-white/50"
          >
            Compare savings accounts
            <ArrowRight className="size-5" aria-hidden />
          </Link>
        </div>
        <figure className="flex flex-col gap-3" aria-label={`Yearly interest on ${amount}, published rates`}>
          <figcaption className="text-small text-brand-100">Interest in one year on {amount}, published rates</figcaption>
          <ul className="flex flex-col gap-3">
            {rows.map((r) => {
              const pct = Math.max(1.5, (r.yearlyInterest! / hi.yearlyInterest!) * 100);
              return (
                <li key={r.product.id} className="flex flex-col gap-1.5 text-small">
                  <span className="flex items-baseline justify-between gap-3">
                    <span>{r.product.name}</span>
                    <span className="font-semibold tabular-nums">{money(r.yearlyInterest!)}</span>
                  </span>
                  <span className="h-2 rounded-full bg-white/15" aria-hidden>
                    <span className="block h-2 rounded-full bg-brand-200" style={{ width: `${pct}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-caption text-brand-100">
            {rows.length} of the savings accounts Sprout tracks publish a rate online. The rest are in the table, marked &quot;check with the bank&quot;.
          </p>
        </figure>
      </div>
    </section>
  );
}
