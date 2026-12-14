import { createDb } from './db/index.js';
import { closeTunnelSession, insertTunnelSession, touchApiKey } from './db/queries.js';
import type { TunnelInfo } from './tunnel/types.js';
import type { Env } from './types.js';
import { createWorkerLogger } from './utils/logger.js';

/**
 * Usage tracking. Nothing here may break request handling: every
 * function swallows and logs its own errors.
 *
 * - Tunnel requests → Workers Analytics Engine (USAGE binding)
 * - Tunnel sessions → D1 `tunnel_sessions`
 * - API key use     → D1 `api_keys.last_used_at`
 */

const log = createWorkerLogger('usage');

/** Minimum gap between last_used_at writes for the same key. */
export const API_KEY_TOUCH_INTERVAL_MS = 15 * 60 * 1000;

/** Rows in tunnel_sessions older than this are deleted by the daily cron. */
export const TUNNEL_SESSION_RETENTION_DAYS = 90;

/** Analytics Engine caps an index at 96 bytes. */
const MAX_INDEX_LENGTH = 96;

/**
 * Drizzle wraps D1 errors as "Failed query: <sql> params: <values>", which
 * hides the real cause and would put values such as key hashes in the logs.
 */
function describeError(err: unknown): string {
  if (err instanceof Error) {
    return err.cause instanceof Error ? err.cause.message : err.message;
  }
  return String(err);
}

// ─── Tunnel requests (Analytics Engine) ──────────────────

export interface TunnelRequestEvent {
  request: Request;
  response: Response;
  subdomain: string;
  domain: string;
  durationMs: number;
}

/**
 * Write one data point per request to a tunnel host.
 *
 * Column layout (keep the order stable; queries depend on it):
 *   index1  = "<subdomain>.<domain>"
 *   blob1   = 'http' | 'websocket'
 *   blob2   = 'tunnel' (forwarded to the CLI) | 'relay' (answered by the relay:
 *             rate limited, tunnel offline, timeout, error)
 *   blob3   = HTTP method
 *   blob4   = tunnel domain
 *   double1 = response status code
 *   double2 = time spent in the relay, ms
 */
export function recordTunnelRequest(env: Env, event: TunnelRequestEvent): void {
  if (!env.USAGE) return;

  const { request, response, subdomain, domain, durationMs } = event;
  const isWebSocket = request.headers.get('Upgrade')?.toLowerCase() === 'websocket';
  const forwarded = response.status === 101 || response.headers.get('X-Tunnel-Response') === 'true';

  try {
    env.USAGE.writeDataPoint({
      indexes: [`${subdomain}.${domain}`.slice(0, MAX_INDEX_LENGTH)],
      blobs: [
        isWebSocket ? 'websocket' : 'http',
        forwarded ? 'tunnel' : 'relay',
        request.method,
        domain,
      ],
      doubles: [response.status, durationMs],
    });
  } catch (err) {
    log.warn('Failed to record tunnel request', {
      subdomain,
      domain,
      err: describeError(err),
    });
  }
}

// ─── Tunnel sessions (D1) ────────────────────────────────

export async function recordTunnelOpened(
  env: Env,
  tunnel: TunnelInfo,
  clientVersion: string,
): Promise<void> {
  try {
    await insertTunnelSession(createDb(env.DB), {
      id: tunnel.tunnelId,
      userId: tunnel.userId,
      subdomain: tunnel.subdomain,
      domain: tunnel.domain,
      isPersistent: tunnel.isPersistent,
      clientVersion,
      createdAt: tunnel.createdAt,
    });
  } catch (err) {
    log.warn('Failed to record tunnel session', {
      tunnelId: tunnel.tunnelId,
      err: describeError(err),
    });
  }
}

export async function recordTunnelClosed(
  env: Env,
  tunnelId: string,
  reason: string,
): Promise<void> {
  try {
    await closeTunnelSession(createDb(env.DB), tunnelId, reason);
  } catch (err) {
    log.warn('Failed to record tunnel close', {
      tunnelId,
      reason,
      err: describeError(err),
    });
  }
}

// ─── API keys (D1) ───────────────────────────────────────

export async function recordApiKeyUse(env: Env, keyHash: string): Promise<void> {
  try {
    await touchApiKey(createDb(env.DB), keyHash, API_KEY_TOUCH_INTERVAL_MS);
  } catch (err) {
    log.warn('Failed to record API key use', {
      err: describeError(err),
    });
  }
}
