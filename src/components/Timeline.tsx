"use client";

import { useState } from "react";
import { fullTime, timeAgo } from "@/lib/format";
import type { HistoryEntry } from "@/lib/types";

function describe(h: HistoryEntry, name: string) {
  if (h.from === null) return `Created as a draft by ${name}`;
  return `${h.to} by ${name}`;
}

export function Timeline({
  history,
  names,
  defaultOpen = true,
}: {
  history: HistoryEntry[];
  names: Record<string, string>;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button className="timeline-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        History, {history.length} {history.length === 1 ? "entry" : "entries"}
      </button>
      {open && (
        <ol className="timeline">
          {history.map((h, i) => (
            <li key={i} className={`s-${h.to}`}>
              <span className="what">{describe(h, names[h.by] ?? h.by)}</span>
              <time className="when" dateTime={h.at} title={fullTime(h.at)}>
                {timeAgo(h.at)}
              </time>
              {h.reason && <p className="why">{h.reason}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
