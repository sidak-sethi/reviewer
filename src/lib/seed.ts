import type { HistoryEntry, RequestItem, Role, Status } from "./types";

/**
 * A few example requests so the app isn't empty on first load.
 * Only used outside tests (see repository.ts).
 */
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

type Step = [to: Status, by: string, role: Role, minutesAgo: number, reason?: string];

function build(id: string, title: string, description: string, owner: string, steps: Step[]): RequestItem {
  const history: HistoryEntry[] = steps.map(([to, by, role, m, reason], i) => ({
    from: i === 0 ? null : steps[i - 1][0],
    to,
    by,
    role,
    at: minutesAgo(m),
    ...(reason ? { reason } : {}),
  }));
  return {
    id,
    title,
    description,
    status: history[history.length - 1].to,
    createdBy: owner,
    createdAt: history[0].at,
    updatedAt: history[history.length - 1].at,
    history,
  };
}

export function seedRequests(): Map<string, RequestItem> {
  const items = [
    build(
      "seed-laptop",
      "Laptop for the new design hire",
      "Starts on Monday. A 14-inch machine with 32 GB of RAM is enough for Figma and the browser.",
      "creator-1",
      [
        ["Draft", "creator-1", "Creator", 180],
        ["Submitted", "creator-1", "Creator", 170],
        ["Approved", "reviewer-1", "Reviewer", 95],
      ]
    ),
    build(
      "seed-conference",
      "Ticket for React Summit",
      "Two days in Amsterdam in June. I'd write up the talks for the team afterwards.",
      "creator-1",
      [
        ["Draft", "creator-1", "Creator", 60],
        ["Submitted", "creator-1", "Creator", 45],
      ]
    ),
    build(
      "seed-monitor",
      "Second monitor for the support desk",
      "The current one flickers. Any 27-inch model will do.",
      "creator-2",
      [
        ["Draft", "creator-2", "Creator", 240],
        ["Submitted", "creator-2", "Creator", 230],
        ["Rejected", "reviewer-1", "Reviewer", 200, "IT has spares in storage. Ask them first."],
      ]
    ),
    build(
      "seed-offsite",
      "Team offsite venue deposit",
      "Holding a date in March. Still waiting on the final headcount before sending.",
      "creator-2",
      [["Draft", "creator-2", "Creator", 20]]
    ),
  ];
  return new Map(items.map((i) => [i.id, i]));
}
