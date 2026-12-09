"use client";

import { FlaskConical } from "lucide-react";
import { FLAGS, useFlag, type FlagId } from "@/lib/client/flags";
import { useHydrated } from "@/lib/client/state";
import { cn } from "@/lib/utils";

function FlagRow({ id }: { id: FlagId }) {
  const [on, set] = useFlag(id);
  const flag = FLAGS[id];
  return (
    <li className="flex items-start justify-between gap-6 rounded-2xl bg-card p-5 shadow-card">
      <div className="flex flex-col gap-1">
        <span className="text-body font-semibold">{flag.label}</span>
        <span className="text-small text-muted-foreground">{flag.description}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={flag.label}
        onClick={() => set(!on)}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full outline-none transition-colors focus-visible:ring-4 focus-visible:ring-ring/40",
          on ? "bg-primary-active" : "bg-muted-foreground/30",
        )}
      >
        <span className={cn("inline-block size-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-6" : "translate-x-1")} />
      </button>
    </li>
  );
}

export default function SettingsPage() {
  const hydrated = useHydrated();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-small font-semibold tracking-wide text-brand-700 uppercase">
          <FlaskConical className="size-4" aria-hidden /> Settings
        </p>
        <h1 className="text-title font-semibold tracking-tight">Try new features</h1>
        <p className="text-body text-muted-foreground">New tools start switched off. Turn one on to try it; the choice is saved in this browser only.</p>
      </header>
      {hydrated && (
        <ul className="flex flex-col gap-3">
          {(Object.keys(FLAGS) as FlagId[]).map((id) => (
            <FlagRow key={id} id={id} />
          ))}
        </ul>
      )}
    </main>
  );
}
