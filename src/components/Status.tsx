import type { Status } from "@/lib/types";

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge s-${status}`}>{status}</span>;
}

/** Rubber stamp for final statuses. `land` plays the stamp-down motion once. */
export function Stamp({ status, land = false, className = "" }: { status: Status; land?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`stamp s-${status} ${land ? "stamp-land" : ""} ${className}`}>
      {status}
    </span>
  );
}

export const FINAL: readonly Status[] = ["Approved", "Rejected", "Cancelled"];
