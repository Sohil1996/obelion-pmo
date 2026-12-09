"use client";

import { Page } from "@/components/shell";
import { Avatar, Button, Callout, Chip, Progress, ProjectIcon, PropertyList, SectionTitle, StatCard, Tag, cx } from "@/components/ui";
import { AlertTriangle } from "lucide-react";
import type { Tone } from "@/lib/types";

const CORE = [
  ["Background", "--bg", "#FFFFFF", "#191919"],
  ["Sidebar", "--side", "#F7F7F5", "#202020"],
  ["Callout", "--callout", "#F7F6F3", "#252525"],
  ["Line", "--line", "#E9E9E7", "#2F2F2F"],
  ["Text", "--text", "#37352F", "#E6E6E4"],
  ["Muted", "--muted", "#6B6A66", "#A3A3A0"],
  ["Faint", "--faint", "#9B9A97", "#7D7D7A"],
  ["Accent", "--accent", "#2383E2", "#529CCA"],
] as const;

const TONES: { tone: Tone; meaning: string }[] = [
  { tone: "gray", meaning: "Pending, Todo" },
  { tone: "blue", meaning: "In progress" },
  { tone: "green", meaning: "Done, On track" },
  { tone: "yellow", meaning: "Due soon, At risk" },
  { tone: "orange", meaning: "Overdue" },
  { tone: "red", meaning: "Blocked, Missed" },
  { tone: "purple", meaning: "Approval" },
  { tone: "pink", meaning: "Accent for people" },
];

export default function DesignSystemPage() {
  return (
    <Page width="wide" crumbs={[{ label: "Design system" }]}>
      <div>
        <div className="mb-1.5 text-[13px] text-muted">Obelion PMO · v1</div>
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">Design system</h1>
        <p className="mt-2 max-w-2xl text-base text-muted">
          Calm and document-like: warm greys, one blue accent, colour only where it carries meaning. Tokens live in{" "}
          <code className="rounded bg-callout px-1 py-0.5 text-[13px]">src/app/globals.css</code>; components in{" "}
          <code className="rounded bg-callout px-1 py-0.5 text-[13px]">src/components/ui.tsx</code>.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <SectionTitle>Brand</SectionTitle>
        <div className="grid gap-3 md:grid-cols-2">
          {(["light", "dark"] as const).map((mode) => (
            <div
              key={mode}
              className={cx("flex flex-wrap items-center gap-6 rounded-xl border border-line px-6 py-7", mode === "light" ? "bg-white" : "bg-[#191919]")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/brand/logo-${mode}.svg`} alt={`Obelion PMO logo, ${mode} background`} height={44} width={206} />
              <span className="flex-1" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/brand/icon-${mode}.svg`} alt={`App icon, ${mode}`} height={44} width={44} />
            </div>
          ))}
        </div>
        <p className="text-[13px] text-muted">
          Files in <code className="rounded bg-callout px-1 py-0.5">public/brand/</code>. The mark uses a green-to-cyan gradient, deepened slightly on white so it keeps its contrast. The favicon follows the browser&apos;s light or dark setting.
        </p>
      </section>

      <div className="grid gap-8 md:grid-cols-3">
        <section className="flex flex-col gap-3">
          <SectionTitle>Type · Inter</SectionTitle>
          {[
            ["Title", "text-4xl font-bold tracking-[-0.02em]", "Page title"],
            ["Heading", "text-xl font-semibold", "Section heading"],
            ["Lead", "text-base text-muted", "Page summary"],
            ["Body", "text-sm", "Body and tables, 14px"],
            ["Caption", "text-xs text-muted", "Labels, 12px"],
          ].map(([n, c, s]) => (
            <div key={n} className="flex items-baseline gap-3">
              <span className="w-16 shrink-0 text-xs text-muted">{n}</span>
              <span className={c}>{s}</span>
            </div>
          ))}
        </section>
        <section className="flex flex-col gap-3">
          <SectionTitle>Spacing · 4px base</SectionTitle>
          {[4, 8, 12, 16, 24, 32, 48].map((n) => (
            <div key={n} className="flex items-center gap-3">
              <span className="w-8 text-xs text-muted">{n}</span>
              <span className="h-2.5 rounded-sm bg-tone-blue-bg" style={{ width: n * 3 }} />
            </div>
          ))}
        </section>
        <section className="flex flex-col gap-3">
          <SectionTitle>Radius</SectionTitle>
          <div className="flex flex-wrap gap-4">
            {[
              [4, "tags"],
              [6, "controls"],
              [8, "cards"],
              [12, "dialogs"],
            ].map(([r, l]) => (
              <div key={r} className="flex flex-col items-center gap-1.5">
                <div className="size-14 border border-line bg-callout" style={{ borderRadius: r as number }} />
                <span className="text-xs text-muted">
                  {r} · {l}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {(["light", "dark"] as const).map((mode) => (
          <div key={mode} className={cx(mode, "flex flex-col gap-7 rounded-xl border border-line bg-bg p-6 text-text")}>
            <div className="text-base font-semibold capitalize">{mode}</div>

            <section className="flex flex-col gap-2.5">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted">Surface &amp; text</h3>
              <div className="grid grid-cols-4 gap-2.5">
                {CORE.map(([name, v, light, dark]) => (
                  <div key={v} className="flex flex-col gap-1">
                    <div className="h-11 rounded-md border border-line" style={{ background: `var(${v})` }} />
                    <span className="text-xs font-medium">{name}</span>
                    <span className="font-mono text-[11px] text-muted">{mode === "light" ? light : dark}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-2.5">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted">Status colours</h3>
              <div className="flex flex-wrap gap-2">
                {TONES.map((t) => (
                  <Tag key={t.tone} tone={t.tone}>
                    {t.meaning}
                  </Tag>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-2.5">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted">Controls</h3>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary">Primary</Button>
                <Button>Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Chip on onClick={() => {}}>Selected 7</Chip>
                <Chip on={false} onClick={() => {}}>Filter 3</Chip>
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted">Content</h3>
              <Callout icon={<AlertTriangle size={18} />}>
                <strong className="font-semibold">Callout.</strong> One sentence on what&apos;s wrong and what to do.
              </Callout>
              <PropertyList
                rows={[
                  { label: "Status", value: <Tag tone="green">Active</Tag> },
                  { label: "Lead", value: <span className="flex items-center gap-2"><Avatar name="Rana Khalil" tone="purple" size={20} />Rana Khalil</span> },
                  { label: "Project", value: <span className="flex items-center gap-2"><ProjectIcon letter="P" tone="purple" />PNU Cloud</span> },
                ]}
              />
              <div className="grid grid-cols-2 gap-3">
                <StatCard label="Items done" value={3} unit="of 24" caption="Released or marked done" />
                <div className="flex flex-col justify-center gap-1.5">
                  <span className="text-[13px] text-muted">45 min · target 15 · lower is better</span>
                  <Progress value={0.33} tone="red" label="Example" />
                </div>
              </div>
            </section>
          </div>
        ))}
      </div>

      <section className="flex flex-col gap-3">
        <SectionTitle>Rules</SectionTitle>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
          <li>One number, one definition. Counts come from <code>src/lib/selectors.ts</code>, never from a screen.</li>
          <li>KPIs carry a direction, so &ldquo;lower is better&rdquo; never shows as 100% done.</li>
          <li>One lifecycle for items, releases and gates: Requirements → Design → Development → Testing → UAT → Pre-release → Released.</li>
          <li>Dates read &ldquo;30 Sep 2026&rdquo; everywhere, with relative time beside them when it matters.</li>
          <li>Every empty state says what&apos;s missing and offers the action that fills it.</li>
          <li>Colour always comes with a word: tags say &ldquo;Overdue&rdquo;, not just orange.</li>
          <li>No developer text in the product: no API counts, test totals or internal notes.</li>
        </ol>
      </section>
    </Page>
  );
}
