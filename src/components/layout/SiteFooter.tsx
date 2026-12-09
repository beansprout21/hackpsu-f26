import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-muted">
      <div className="mx-auto flex w-full max-w-[90rem] flex-col gap-1 px-4 py-6 lg:px-10 text-caption text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="font-medium text-foreground">
          Educational prototype. Not financial advice. Sprout is independent: no bank pays for placement. Nothing is stored unless you choose to save it.
        </p>
        <p>
          Sprout compares accounts from FNB, PNC, Chase, Capital One, Ally, Citizens, and PSECU. It is a student prototype, not affiliated with any of them. Product facts come from each bank&apos;s own pages, with the date checked.{" "}
          <Link href="/settings" className="font-medium text-foreground underline-offset-2 hover:underline">Settings</Link>
        </p>
      </div>
    </footer>
  );
}
