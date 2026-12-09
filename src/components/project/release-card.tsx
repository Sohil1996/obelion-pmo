"use client";

import Link from "next/link";
import { Button, Tag, cx } from "../ui";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/dates";
import { byId, gateApprover, gateWaitingDays, nextPhase, releaseDaysLate } from "@/lib/selectors";
import { GATE_APPROVER, PHASES, type Release } from "@/lib/types";

export function ReleaseCard({ release, compact }: { release: Release; compact?: boolean }) {
  const { state, actions, toast } = useStore();
  const idx = PHASES.indexOf(release.phase);
  const late = releaseDaysLate(release);
  const approver = gateApprover(state, release);
  const approverUser = byId(state.users, approver?.userId);
  const isMe = approver?.userId === state.currentUserId;
  const next = nextPhase(release.phase);
  const nextRole = next ? GATE_APPROVER[next] : null;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className={cx("font-semibold", compact ? "text-xl" : "text-base")}>
          Release v{release.version} <span className="font-normal text-muted">· {release.name}</span>
        </h3>
        <span className="flex-1" />
        <span className="text-[13px] text-muted">
          Target {formatDate(release.targetDate)}
          {late > 0 && <span className="text-tone-red"> · {late} days late</span>}
        </span>
      </div>

      <ol className="grid grid-cols-7 gap-1.5" aria-label={`Lifecycle, currently ${release.phase}`}>
        {PHASES.map((p, i) => (
          <li key={p} className="flex min-w-0 flex-col gap-1.5" aria-current={i === idx ? "step" : undefined}>
            <div
              className={cx(
                "h-1.5 rounded-full",
                i < idx || release.phase === "Released" ? "bg-fill-green" : i === idx ? "bg-accent" : "bg-tone-gray-bg",
              )}
            />
            <span className={cx("truncate text-xs", i === idx ? "font-semibold text-text" : "text-muted")}>{p}</span>
          </li>
        ))}
      </ol>

      {release.gate ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-callout px-4 py-3 text-sm">
          <Tag tone="purple">Gate</Tag>
          <span className="min-w-[220px] flex-1">
            {release.phase} → {release.gate.to}{" "}
            {approverUser ? (
              <>
                is waiting on <strong className="font-semibold">{approver!.role}</strong> ({isMe ? "you" : approverUser.name})
              </>
            ) : (
              <>
                needs a <strong className="font-semibold">{approver?.role}</strong>, but nobody has that role.{" "}
                <Link href={`/projects/${release.projectId}?tab=people`} className="text-link hover:underline">
                  Assign one
                </Link>
              </>
            )}{" "}
            · requested {formatDate(release.gate.requestedAt)} ({gateWaitingDays(release)} days ago)
          </span>
          {isMe ? (
            <>
              <Button onClick={() => actions.rejectGate(release.id)}>Send back</Button>
              <Button variant="primary" onClick={() => actions.approveGate(release.id)}>
                Approve
              </Button>
            </>
          ) : (
            approverUser && <Button onClick={() => toast(`Reminder sent to ${approverUser.name}`)}>Send reminder</Button>
          )}
        </div>
      ) : next ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <span className="flex-1">
            Next: {release.phase} → {next}, approved by {nextRole}.
          </span>
          <Button onClick={() => actions.requestGate(release.id)}>Request {next} gate</Button>
        </div>
      ) : (
        <p className="text-sm text-muted">Released. No more gates.</p>
      )}
    </div>
  );
}
