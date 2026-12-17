import { seedRequests } from "./seed";
import type { RequestItem } from "./types";

/**
 * Storage boundary for requests. The service only talks to this interface,
 * so moving to a real database means writing one new implementation
 * (e.g. PrismaRequestRepository) and changing the export at the bottom.
 *
 * Methods are async on purpose: a database driver would be, and keeping the
 * signature honest now means callers don't change later.
 */
export interface RequestRepository {
  list(): Promise<RequestItem[]>;
  get(id: string): Promise<RequestItem | undefined>;
  save(item: RequestItem): Promise<void>;
  clear(): Promise<void>;
}

/** In-memory implementation. Data resets when the server restarts. */
export class InMemoryRequestRepository implements RequestRepository {
  constructor(private readonly items = new Map<string, RequestItem>()) {}

  async list() {
    return [...this.items.values()];
  }
  async get(id: string) {
    return this.items.get(id);
  }
  async save(item: RequestItem) {
    this.items.set(item.id, item);
  }
  async clear() {
    this.items.clear();
  }
}

/**
 * Kept on globalThis so Next.js dev hot-reloads don't wipe the data
 * between module reloads. Seeded with example requests, except in tests.
 */
const g = globalThis as unknown as { __requestRepo?: RequestRepository };
export const requestRepo: RequestRepository = (g.__requestRepo ??= new InMemoryRequestRepository(
  process.env.VITEST ? new Map() : seedRequests()
));
