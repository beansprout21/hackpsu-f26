"use client";

import { useMemo, useState } from "react";
import { CalendarCheck, Plus, TrendingDown, Trash2 } from "lucide-react";
import { compareStrategies, formatDuration, type DebtInput, type SimResult, type Strategy } from "@/lib/client/debt";
import { cn } from "@/lib/utils";

interface Row {
  id: string;
  name: string;
  balance: string;
  apr: string;
  min: string;
}

const num = (s: string) => {
  const n = Number(s.replace(/[$,%\s]/g, ""));
  return s.trim() === "" ? NaN : n;
};
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

let nextId = 3;
const STARTER: Row[] = [
  { id: "d1", name: "Credit card", balance: "1,200", apr: "24.99", min: "40" },
  { id: "d2", name: "Car loan", balance: "6,500", apr: "6.9", min: "210" },
];

function Field({ label, value, onChange, prefix, suffix, wide }: { label: string; value: string; onChange: (v: string) => void; prefix?: string; suffix?: string; wide?: boolean }) {
  return (
    <label className={cn("flex flex-col gap-1 text-caption font-medium text-muted-foreground", wide && "col-span-2 sm:col-span-1")}>
      {label}
      <span className="relative">
        {prefix && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-small text-muted-foreground">{prefix}</span>}
        <input
          value={value}
          inputMode={wide ? "text" : "decimal"}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-10 w-full rounded-lg border border-input bg-background text-small text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            prefix ? "pl-6" : "pl-3",
            suffix ? "pr-7" : "pr-3",
          )}
        />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-small text-muted-foreground">{suffix}</span>}
      </span>
    </label>
  );
}

function Outcome({ title, result, highlight }: { title: string; result: SimResult; highlight?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-xl p-4", highlight ? "bg-brand-50 ring-1 ring-brand-500/40" : "bg-muted/60")}>
      <span className="text-caption font-semibold tracking-wide text-muted-foreground uppercase">{title}</span>
      {result.ok ? (
        <>
          <span className="text-lead font-semibold">Debt-free in {formatDuration(result.months)}</span>
          <span className="text-small text-muted-foreground">{usd(result.totalInterest)} in interest</span>
        </>
      ) : (
        <span className="text-small font-medium text-warning">
          {result.reason === "budget_below_minimums"
            ? `Minimums add up to ${usd(result.needed ?? 0)} a month. Raise the monthly amount to at least that.`
            : result.reason === "never_pays_off"
              ? "At this amount the interest grows faster than you pay. Try a bigger monthly amount."
              : "Check the numbers: balances, rates (0 to 100%) and payments must be valid."}
        </span>
      )}
    </div>
  );
}

// Debt payoff simulator (flag: debtSimulator). Educational estimate from the numbers typed here; nothing is sent anywhere.
export function DebtSimulator({ monthlyDebtPayments }: { monthlyDebtPayments: number }) {
  const [rows, setRows] = useState<Row[]>(STARTER);
  const [budgetRaw, setBudgetRaw] = useState(String(Math.max(Math.round(monthlyDebtPayments), 300)));
  const [extraRaw, setExtraRaw] = useState("50");
  const [strategy, setStrategy] = useState<Strategy>("avalanche");

  const budget = num(budgetRaw);
  const extra = Math.max(0, num(extraRaw) || 0);
  const cmp = useMemo(() => {
    const debts: DebtInput[] = rows.map((r) => ({ id: r.id, name: r.name || "Debt", balance: num(r.balance), apr: num(r.apr), minPayment: num(r.min) }));
    return compareStrategies(debts, budget, extra);
  }, [rows, budget, extra]);
  const chosen = strategy === "avalanche" ? cmp.avalanche : cmp.snowball;
  const set = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <section aria-labelledby="debt-sim" className="flex flex-col gap-6 rounded-2xl bg-card p-6 shadow-card">
      <div className="flex flex-col gap-1">
        <h2 id="debt-sim" className="flex items-center gap-2 text-small font-semibold tracking-wide text-muted-foreground uppercase">
          <TrendingDown className="size-4" aria-hidden /> Debt payoff simulator
          <span className="rounded-full bg-brand-100 px-2 py-0.5 text-caption tracking-normal text-brand-700 normal-case">Beta</span>
        </h2>
        <p className="text-small text-muted-foreground">Type what you owe. Sprout shows when you&apos;re debt-free and what each choice costs. Nothing you type leaves this page.</p>
      </div>

      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.id} className="grid grid-cols-2 items-end gap-3 rounded-xl border border-border p-3 sm:grid-cols-[1.4fr_1fr_0.8fr_0.9fr_auto]">
            <Field label="Name" value={r.name} onChange={(v) => set(r.id, { name: v })} wide />
            <Field label="Balance" prefix="$" value={r.balance} onChange={(v) => set(r.id, { balance: v })} />
            <Field label="APR" suffix="%" value={r.apr} onChange={(v) => set(r.id, { apr: v })} />
            <Field label="Minimum / mo" prefix="$" value={r.min} onChange={(v) => set(r.id, { min: v })} />
            <button
              type="button"
              onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
              className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label={`Remove ${r.name || "debt"}`}
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setRows((rs) => [...rs, { id: `d${nextId++}`, name: "", balance: "", apr: "", min: "" }])}
        className="inline-flex h-10 items-center gap-2 self-start rounded-lg px-3 text-small font-semibold text-brand-700 ring-1 ring-border outline-none ring-inset hover:bg-brand-50 focus-visible:ring-4 focus-visible:ring-ring/40"
      >
        <Plus className="size-4" aria-hidden /> Add a debt
      </button>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="I can put toward debt each month" prefix="$" value={budgetRaw} onChange={setBudgetRaw} />
        <Field label="What if I add" prefix="$" value={extraRaw} onChange={setExtraRaw} />
        <div className="flex flex-col gap-1 text-caption font-medium text-muted-foreground">
          Pay extra toward
          <div role="radiogroup" aria-label="Strategy" className="grid h-10 grid-cols-2 rounded-lg bg-muted p-1">
            {(["avalanche", "snowball"] as const).map((s) => (
              <button
                key={s}
                role="radio"
                type="button"
                aria-checked={strategy === s}
                onClick={() => setStrategy(s)}
                className={cn("rounded-md text-small font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50", strategy === s ? "bg-card text-foreground shadow-card" : "text-muted-foreground")}
              >
                {s === "avalanche" ? "Highest rate" : "Smallest balance"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2" aria-live="polite">
        <Outcome title={strategy === "avalanche" ? "Highest rate first" : "Smallest balance first"} result={chosen} highlight />
        {cmp.extra && <Outcome title={`With ${usd(extra)} more a month`} result={cmp.extra} />}
      </div>

      {cmp.avalanche.ok && cmp.snowball.ok && (
        <p className="text-small">
          {cmp.interestSaved && cmp.interestSaved >= 1
            ? `Paying the highest rate first saves ${usd(cmp.interestSaved)} in interest. Smallest balance first clears a debt sooner, which some people find motivating.`
            : "Both orders cost about the same here, so pick the one that keeps you going."}
          {cmp.extraSaves && cmp.extraSaves.months > 0 && ` Adding ${usd(extra)} a month gets you there ${formatDuration(cmp.extraSaves.months)} sooner and saves ${usd(cmp.extraSaves.interest)}.`}
        </p>
      )}

      {chosen.ok && chosen.payoffOrder.length > 0 && (
        <ol className="flex flex-col gap-2">
          {chosen.payoffOrder.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 text-small">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success-soft text-caption font-semibold text-success">{i + 1}</span>
              <span className="flex-1 font-medium">{p.name}</span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <CalendarCheck className="size-4" aria-hidden /> paid off in {formatDuration(p.month)}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-caption text-muted-foreground">Estimate: interest is APR ÷ 12 each month on the balance; your lender&apos;s math and fees can differ.</p>
    </section>
  );
}
