"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { afterLayout, HEADER_PX, revealTop } from "@/lib/client/scroll";
import { BadgeCheck, Building2, Link2, MapPin, Scale, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";
import {
  COMPARE_TABS,
  compareRows,
  feeLine,
  gapToBest,
  money,
  openLine,
  parseAmount,
  valueLine,
  type CompareFilters,
  type CompareKind,
  type CompareRow,
} from "@/lib/client/compare";

const DEPOSIT_KINDS: CompareKind[] = ["savings", "cd", "checking"];
const formatDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full px-4 text-small font-medium ring-1 ring-inset outline-none transition-colors focus-visible:ring-4 focus-visible:ring-ring/40",
        on ? "bg-brand-100 text-brand-700 ring-brand-500" : "bg-card text-foreground ring-border hover:bg-brand-50",
      )}
    >
      {children}
    </button>
  );
}

function Row({ row, amount, deposit, gap }: { row: CompareRow; amount: number; deposit: boolean; gap: number | null }) {
  const p = row.product;
  const best = deposit && row.rank === 1 && row.net !== null;
  return (
    <li className={cn("flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-card sm:p-6", best && "ring-2 ring-primary")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
            <Building2 className="size-4" aria-hidden />
            {row.bank} · {row.bankKind}
            {row.nearCampus && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-brand-700">
                <MapPin className="size-3.5" aria-hidden /> Near campus
              </span>
            )}
          </span>
          <h3 className="text-lead font-semibold">{p.name}</h3>
          <p className="text-small text-muted-foreground">{p.forWho}</p>
        </div>
        {deposit && (
          <div className="flex flex-col items-start gap-1 sm:items-end">
            {best && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-semibold text-success">
                <Trophy className="size-3.5" aria-hidden /> Most interest
              </span>
            )}
            <span className={cn("text-lead font-semibold", row.yearlyInterest === null && "text-small font-medium text-muted-foreground")}>
              {valueLine(row, amount)}
            </span>
            {gap !== null && <span className="text-caption text-muted-foreground">{money(gap)} a year less interest than the top pick</span>}
          </div>
        )}
      </div>

      <dl className="grid grid-cols-1 gap-2 text-small sm:grid-cols-3">
        <div className="rounded-xl bg-muted/60 px-3 py-2">
          <dt className="text-caption text-muted-foreground">Rate</dt>
          <dd className="font-medium">{p.apy !== null && p.apy > 0 ? `${p.apy.toFixed(2)}% APY` : p.rateNote.replace(/ \(.*\)$/, "")}</dd>
        </div>
        <div className="rounded-xl bg-muted/60 px-3 py-2">
          <dt className="text-caption text-muted-foreground">Fees</dt>
          <dd className="font-medium">{feeLine(p)}</dd>
        </div>
        <div className="rounded-xl bg-muted/60 px-3 py-2">
          <dt className="text-caption text-muted-foreground">To open</dt>
          <dd className="font-medium">{openLine(p)}</dd>
        </div>
      </dl>

      <ul className="flex list-disc flex-col gap-1 pl-5 text-small">
        {p.keyTerms.slice(0, 3).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-info">
        <a
          href={p.sourceUrls[0]}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded underline-offset-2 hover:underline focus-visible:ring-4 focus-visible:ring-info/30 focus-visible:outline-none"
        >
          <Link2 className="size-4" aria-hidden /> See it at {row.bank}
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <BadgeCheck className="size-4" aria-hidden /> Checked {formatDate(p.verified)}
        </span>
      </div>
    </li>
  );
}

// Compare accounts: every bank's version of one product type, side by side, ranked only by published
// facts. For savings, CDs and checking, the user's own balance turns APYs into dollars a year.
export function CompareView({ catalog }: { catalog: Product[] }) {
  const [kind, setKind] = useState<CompareKind>("savings");
  const [raw, setRaw] = useState("2,000");
  const [filters, setFilters] = useState<CompareFilters>({ noMonthlyFee: false, zeroToOpen: false, nearCampus: false });
  const amount = parseAmount(raw);
  const deposit = DEPOSIT_KINDS.includes(kind);
  const rows = useMemo(() => compareRows(catalog, kind, amount, filters), [catalog, kind, amount, filters]);
  const tab = COMPARE_TABS.find((t) => t.id === kind)!;
  const banks = new Set(rows.map((r) => r.bank)).size;
  // Deposit tabs: a quiet divider where published rates end, so "no rate" cards don't read as ranked last on merit.
  const firstUnknown = deposit ? rows.findIndex((r) => r.yearlyInterest === null) : -1;
  // Switching account type from far down the list: bring the tabs back into view instead of leaving
  // the reader past the end of a shorter list.
  const topRef = useRef<HTMLDivElement>(null);
  const pick = (k: CompareKind) => {
    setKind(k);
    afterLayout(() => revealTop(topRef.current, HEADER_PX + 16));
  };
  const flip = (k: keyof CompareFilters) => setFilters((f) => ({ ...f, [k]: !f[k] }));

  return (
    <div className="flex flex-col gap-6">
      <div ref={topRef} role="tablist" aria-label="Account type" className="flex gap-2 overflow-x-auto pb-1">
        {COMPARE_TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={t.id === kind}
            onClick={() => pick(t.id)}
            className={cn(
              "h-10 shrink-0 rounded-xl px-4 text-small font-semibold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-ring/40",
              t.id === kind ? "bg-primary text-primary-foreground shadow-card" : "bg-card text-foreground ring-1 ring-border ring-inset hover:bg-brand-50",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-card sm:p-6" aria-label="Compare settings">
        <p className="text-body">{tab.blurb}</p>
        <div className="flex flex-wrap items-end gap-4">
          {deposit && (
            <label className="flex flex-col gap-1 text-small font-medium">
              If you keep this much in it
              <span className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">$</span>
                <input
                  inputMode="decimal"
                  value={raw}
                  onChange={(e) => setRaw(e.target.value)}
                  className="h-11 w-44 rounded-xl border border-input bg-background pr-3 pl-7 text-body outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  aria-describedby="compare-amount-help"
                />
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-2" aria-label="Filters">
            <Toggle on={filters.noMonthlyFee} onClick={() => flip("noMonthlyFee")}>No monthly fee</Toggle>
            <Toggle on={filters.zeroToOpen} onClick={() => flip("zeroToOpen")}>$0 to open</Toggle>
            <Toggle on={filters.nearCampus} onClick={() => flip("nearCampus")}>Branch near campus</Toggle>
          </div>
        </div>
        {deposit && (
          <p id="compare-amount-help" className="text-caption text-muted-foreground">
            Dollars a year = your balance × the published APY. Fees are shown before waivers. Rates change, so confirm with the bank.
          </p>
        )}
      </section>

      <p className="flex items-center gap-2 text-small text-muted-foreground" aria-live="polite">
        <Scale className="size-4" aria-hidden />
        {rows.length === 0
          ? "Nothing matches these filters. Try turning one off."
          : `${rows.length} ${rows.length === 1 ? "option" : "options"} from ${banks} ${banks === 1 ? "bank" : "banks"}, ranked by published facts only.`}
      </p>

      <ol className="flex flex-col gap-4">
        {rows.map((r, i) => (
          <Fragment key={r.product.id}>
            {i === firstUnknown && (
              <li role="presentation" className="flex flex-col gap-1 border-t border-border pt-6">
                <span className="text-body font-semibold">No rate published online</span>
                <span className="text-small text-muted-foreground">
                  Sprout couldn&apos;t find a rate on these banks&apos; own pages, so it won&apos;t guess. They&apos;re listed by fees, then opening amount. Check the rate with the bank.
                </span>
              </li>
            )}
            <Row row={r} amount={amount} deposit={deposit} gap={deposit ? gapToBest(rows, r) : null} />
          </Fragment>
        ))}
      </ol>
    </div>
  );
}
