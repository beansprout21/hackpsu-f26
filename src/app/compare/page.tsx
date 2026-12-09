import type { Metadata } from "next";
import { CompareView } from "@/components/compare/CompareView";
import { getCatalog } from "@/lib/server/catalog";

export const metadata: Metadata = { title: "Compare accounts · Sprout" };

export default function ComparePage() {
  const catalog = [...getCatalog()];
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <p className="text-small font-semibold tracking-wide text-brand-700 uppercase">Compare accounts</p>
        <h1 className="text-title font-semibold tracking-tight">Every bank side by side, in dollars</h1>
        <p className="max-w-2xl text-body text-muted-foreground">
          Sprout is independent: no bank pays for placement. Each option comes from the bank&apos;s own page, with the date we
          checked it. Want a pick made for you? <a href="/intake" className="font-semibold text-brand-700 underline-offset-2 hover:underline">Start your plan</a>.
        </p>
      </header>
      <CompareView catalog={catalog} />
    </main>
  );
}
