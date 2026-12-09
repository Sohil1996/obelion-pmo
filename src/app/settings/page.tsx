"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { Page } from "@/components/shell";
import { Avatar, Button, SectionTitle, cx } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useTheme, type ThemePref } from "@/lib/theme";
import { byId } from "@/lib/selectors";

export default function SettingsPage() {
  const { state, actions } = useStore();
  const { pref, setPref } = useTheme();
  const me = byId(state.users, state.currentUserId)!;

  const options: { id: ThemePref; label: string; icon: React.ReactNode }[] = [
    { id: "light", label: "Light", icon: <Sun size={16} /> },
    { id: "dark", label: "Dark", icon: <Moon size={16} /> },
    { id: "system", label: "Match system", icon: <Monitor size={16} /> },
  ];

  return (
    <Page crumbs={[{ label: "Settings" }]}>
      <div>
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">Settings</h1>
        <p className="mt-2 text-base text-muted">Your account and how the workspace looks.</p>
      </div>

      <section className="flex flex-col gap-4">
        <SectionTitle>Account</SectionTitle>
        <div className="flex items-center gap-4">
          <Avatar name={me.name} tone={me.tone} size={48} />
          <div>
            <div className="font-medium">{me.name}</div>
            <div className="text-[13px] text-muted">{me.email}</div>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle>Appearance</SectionTitle>
        <div className="grid max-w-xl grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={pref === o.id}
              onClick={() => setPref(o.id)}
              className={cx(
                "flex flex-col items-center gap-2 rounded-lg border px-3 py-4 text-sm",
                pref === o.id ? "border-accent bg-tone-blue-bg/40 font-medium" : "border-line text-muted hover:bg-hover",
              )}
            >
              {o.icon}
              {o.label}
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle>Team</SectionTitle>
        <ul className="border-t border-line">
          {state.users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 border-b border-line py-2.5 text-sm">
              <Avatar name={u.name} tone={u.tone} size={28} />
              <span className="flex-1 font-medium">{u.name}</span>
              <span className="text-muted">{u.email}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle>Demo data</SectionTitle>
        <p className="max-w-xl text-sm text-muted">
          This prototype saves your changes in this browser only. Resetting brings back the original sample projects, tasks and gates.
        </p>
        <div>
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm("Reset all demo data? Your changes in this browser will be lost.")) actions.reset();
            }}
          >
            Reset demo data
          </Button>
        </div>
      </section>
    </Page>
  );
}
