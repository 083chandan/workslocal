import { and, eq, isNull, lt, or } from 'drizzle-orm';

import { generateId } from '../utils/id.js';

import { apiKeys, tunnelDomains, tunnelSessions, tunnels, users } from './schema.js';

import type { WorksLocalDb } from './index.js';

// ─── Tunnel Domains ────────────────────────────────────

export async function getActiveDomains(db: WorksLocalDb): Promise<string[]> {
  const rows = await db
    .select({ domain: tunnelDomains.domain })
    .from(tunnelDomains)
    .where(eq(tunnelDomains.isActive, true));
  return rows.map((r) => r.domain);
}

// ─── Tunnels (for authenticated users - ) ────────

export async function findTunnelBySubdomain(
  db: WorksLocalDb,
  subdomain: string,
  domain: string,
): Promise<
  | {
      id: string;
      userId: string | null;
      subdomain: string;
      domain: string;
      reserved: boolean;
      lastActivity: string | null;
      createdAt: string;
    }
  | undefined
> {
  return db
    .select()
    .from(tunnels)
    .where(and(eq(tunnels.subdomain, subdomain), eq(tunnels.domain, domain)))
    .get();
}

export async function reserveSubdomain(
  db: WorksLocalDb,
  userId: string,
  subdomain: string,
  domain: string,
): Promise<{
  id: string;
  domain: string;
  createdAt: string;
  userId: string | null;
  subdomain: string;
  reserved: boolean;
  lastActivity: string | null;
}> {
  const id = generateId();
  return db
    .insert(tunnels)
    .values({
      id,
      userId,
      subdomain,
      domain,
      reserved: true,
    })
    .onConflictDoUpdate({
      target: [tunnels.subdomain, tunnels.domain],
      set: { userId, reserved: true, lastActivity: new Date().toISOString() },
    })
    .returning()
    .get();
}

export async function getUserTunnelCount(db: WorksLocalDb, userId: string): Promise<number> {
  const rows = await db
    .select()
    .from(tunnels)
    .where(and(eq(tunnels.userId, userId), eq(tunnels.reserved, true)));
  return rows.length;
}

export async function cleanupStaleTunnels(db: WorksLocalDb, staleDaysAgo: number): Promise<number> {
  const cutoff = new Date(Date.now() - staleDaysAgo * 24 * 60 * 60 * 1000).toISOString();
  const result = await db
    .delete(tunnels)
    .where(and(eq(tunnels.reserved, true), lt(tunnels.lastActivity, cutoff)));
  return (result as { meta?: { changes?: number } }).meta?.changes ?? 0;
}

// ─── Users () ────────────────────────────────────

export async function findUserById(
  db: WorksLocalDb,
  id: string,
): Promise<
  | {
      id: string;
      email: string;
      defaultDomain: string;
      createdAt: string;
    }
  | undefined
> {
  return db.select().from(users).where(eq(users.id, id)).get();
}

// ─── API Keys () ─────────────────────────────────

export async function findApiKeyByHash(
  db: WorksLocalDb,
  keyHash: string,
): Promise<
  | {
      id: string;
      userId: string;
      keyHash: string;
      prefix: string;
      name: string;
      lastUsedAt: string | null;
      revokedAt: string | null;
      createdAt: string;
    }
  | undefined
> {
  return db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
    .get();
}

export async function createUserIfNotExists(
  db: WorksLocalDb,
  id: string,
  email: string,
): Promise<void> {
  await db.insert(users).values({ id, email }).onConflictDoUpdate({
    target: users.id,
    set: { email },
  });
}

export async function createApiKey(
  db: WorksLocalDb,
  data: { id: string; userId: string; keyHash: string; prefix: string; name: string },
): Promise<void> {
  await db.insert(apiKeys).values(data);
}

export async function listApiKeys(
  db: WorksLocalDb,
  userId: string,
): Promise<
  {
    id: string;
    userId: string;
    keyHash: string;
    prefix: string;
    name: string;
    lastUsedAt: string | null;
    revokedAt: string | null;
    createdAt: string;
  }[]
> {
  return db
    .select()
    .from(apiKeys)
    .where(
      and(
        eq(apiKeys.userId, userId),
        // isNull doesn't work well with D1, check for null string
      ),
    )
    .all();
}

export async function revokeApiKey(
  db: WorksLocalDb,
  keyId: string,
  userId: string,
): Promise<boolean> {
  const result = await db
    .update(apiKeys)
    .set({ revokedAt: new Date().toISOString() })
    .where(and(eq(apiKeys.id, keyId), eq(apiKeys.userId, userId)));
  return ((result as { meta?: { changes?: number } }).meta?.changes ?? 0) > 0;
}

/**
 * Set last_used_at on an unrevoked key, at most once per `minIntervalMs`
 * so a busy key does not write to D1 on every request.
 */
export async function touchApiKey(
  db: WorksLocalDb,
  keyHash: string,
  minIntervalMs: number,
): Promise<void> {
  const now = new Date();
  const threshold = new Date(now.getTime() - minIntervalMs).toISOString();
  await db
    .update(apiKeys)
    .set({ lastUsedAt: now.toISOString() })
    .where(
      and(
        eq(apiKeys.keyHash, keyHash),
        isNull(apiKeys.revokedAt),
        or(isNull(apiKeys.lastUsedAt), lt(apiKeys.lastUsedAt, threshold)),
      ),
    );
}

export async function getUserApiKeyCount(db: WorksLocalDb, userId: string): Promise<number> {
  const rows = await db
    .select()
    .from(apiKeys)
    .where(
      and(
        eq(apiKeys.userId, userId),
        // Not revoked
      ),
    );
  return rows.filter((r) => !r.revokedAt).length;
}

export async function updateTunnelActivity(
  db: WorksLocalDb,
  subdomain: string,
  domain: string,
): Promise<void> {
  await db
    .update(tunnels)
    .set({ lastActivity: new Date().toISOString() })
    .where(and(eq(tunnels.subdomain, subdomain), eq(tunnels.domain, domain)));
}

export async function getUserTunnels(
  db: WorksLocalDb,
  userId: string,
): Promise<
  {
    subdomain: string;
    domain: string;
    lastActivity: string | null;
    createdAt: string;
  }[]
> {
  return db
    .select({
      subdomain: tunnels.subdomain,
      domain: tunnels.domain,
      lastActivity: tunnels.lastActivity,
      createdAt: tunnels.createdAt,
    })
    .from(tunnels)
    .where(eq(tunnels.userId, userId))
    .all();
}

// ─── Tunnel Sessions (usage tracking) ──────────────────

export async function insertTunnelSession(
  db: WorksLocalDb,
  data: {
    id: string;
    userId: string | null;
    subdomain: string;
    domain: string;
    isPersistent: boolean;
    clientVersion: string;
    createdAt: string;
  },
): Promise<void> {
  await db.insert(tunnelSessions).values(data).onConflictDoNothing();
}

export async function closeTunnelSession(
  db: WorksLocalDb,
  id: string,
  reason: string,
): Promise<void> {
  await db
    .update(tunnelSessions)
    .set({ closedAt: new Date().toISOString(), closeReason: reason })
    .where(and(eq(tunnelSessions.id, id), isNull(tunnelSessions.closedAt)));
}

export async function cleanupOldTunnelSessions(
  db: WorksLocalDb,
  retentionDays: number,
): Promise<number> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
  const result = await db.delete(tunnelSessions).where(lt(tunnelSessions.createdAt, cutoff));
  return (result as { meta?: { changes?: number } }).meta?.changes ?? 0;
}
