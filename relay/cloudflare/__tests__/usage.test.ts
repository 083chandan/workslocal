import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDb } from '../src/db/index.js';
import { cleanupOldTunnelSessions } from '../src/db/queries.js';
import type { TunnelInfo } from '../src/tunnel/types.js';
import type { Env } from '../src/types.js';
import {
  recordApiKeyUse,
  recordTunnelClosed,
  recordTunnelOpened,
  recordTunnelRequest,
} from '../src/usage.js';

// ─── Mocks ───────────────────────────────────────────────

function createMockD1(run = vi.fn().mockResolvedValue({ success: true, meta: { changes: 1 } })): {
  db: D1Database;
  prepare: ReturnType<typeof vi.fn>;
  bind: ReturnType<typeof vi.fn>;
  run: ReturnType<typeof vi.fn>;
} {
  const statement = {
    run,
    first: vi.fn().mockResolvedValue(null),
    all: vi.fn().mockResolvedValue({ results: [] }),
    raw: vi.fn().mockResolvedValue([]),
  };
  const bind = vi.fn().mockReturnValue(statement);
  const prepare = vi.fn().mockReturnValue({ ...statement, bind });
  return { db: { prepare } as unknown as D1Database, prepare, bind, run };
}

function createMockEnv(overrides: Partial<Pick<Env, 'DB' | 'USAGE'>> = {}): Env {
  return {
    TUNNEL: {} as Env['TUNNEL'],
    DB: overrides.DB ?? createMockD1().db,
    KV: {} as KVNamespace,
    ...(overrides.USAGE ? { USAGE: overrides.USAGE } : {}),
    TUNNEL_DOMAINS: 'workslocal.exposed',
    API_VERSION: 'v1',
    ENVIRONMENT: 'test',
    CLERK_PUBLISHABLE_KEY: 'pk_test_placeholder',
    CLERK_SECRET_KEY: 'sk_test_placeholder',
  };
}

function createMockDataset(): {
  dataset: AnalyticsEngineDataset;
  writeDataPoint: ReturnType<typeof vi.fn>;
} {
  const writeDataPoint = vi.fn();
  return { dataset: { writeDataPoint } as unknown as AnalyticsEngineDataset, writeDataPoint };
}

const tunnel: TunnelInfo = {
  tunnelId: 'tun_123',
  subdomain: 'myapp',
  domain: 'workslocal.exposed',
  localPort: 3000,
  anonymousToken: null,
  userId: null,
  isPersistent: false,
  createdAt: '2026-12-14T10:00:00.000Z',
};

let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warnSpy.mockRestore();
});

// ─── recordTunnelRequest ─────────────────────────────────

describe('recordTunnelRequest', () => {
  it('writes a data point for a request forwarded through the tunnel', () => {
    const { dataset, writeDataPoint } = createMockDataset();
    const env = createMockEnv({ USAGE: dataset });

    recordTunnelRequest(env, {
      request: new Request('https://myapp.workslocal.exposed/api', { method: 'POST' }),
      response: new Response('ok', { status: 201, headers: { 'X-Tunnel-Response': 'true' } }),
      subdomain: 'myapp',
      domain: 'workslocal.exposed',
      durationMs: 42,
    });

    expect(writeDataPoint).toHaveBeenCalledWith({
      indexes: ['myapp.workslocal.exposed'],
      blobs: ['http', 'tunnel', 'POST', 'workslocal.exposed'],
      doubles: [201, 42],
    });
  });

  it('marks responses the relay produced itself as relay', () => {
    const { dataset, writeDataPoint } = createMockDataset();
    const env = createMockEnv({ USAGE: dataset });

    recordTunnelRequest(env, {
      request: new Request('https://gone.workslocal.exposed/'),
      response: new Response('{}', { status: 404 }),
      subdomain: 'gone',
      domain: 'workslocal.exposed',
      durationMs: 3,
    });

    expect(writeDataPoint).toHaveBeenCalledWith(
      expect.objectContaining({
        blobs: ['http', 'relay', 'GET', 'workslocal.exposed'],
        doubles: [404, 3],
      }),
    );
  });

  it('labels WebSocket upgrade requests as websocket', () => {
    const { dataset, writeDataPoint } = createMockDataset();
    const env = createMockEnv({ USAGE: dataset });

    recordTunnelRequest(env, {
      request: new Request('https://myapp.workslocal.exposed/socket', {
        headers: { Upgrade: 'websocket' },
      }),
      response: new Response('{}', { status: 502 }),
      subdomain: 'myapp',
      domain: 'workslocal.exposed',
      durationMs: 1,
    });

    expect(writeDataPoint).toHaveBeenCalledWith(
      expect.objectContaining({ blobs: ['websocket', 'relay', 'GET', 'workslocal.exposed'] }),
    );
  });

  it('caps the index at 96 characters', () => {
    const { dataset, writeDataPoint } = createMockDataset();
    const env = createMockEnv({ USAGE: dataset });

    recordTunnelRequest(env, {
      request: new Request('https://example.com/'),
      response: new Response('ok'),
      subdomain: 'a'.repeat(120),
      domain: 'workslocal.exposed',
      durationMs: 1,
    });

    const point = writeDataPoint.mock.calls[0]?.[0] as AnalyticsEngineDataPoint;
    expect(point.indexes?.[0]).toHaveLength(96);
  });

  it('does nothing when the USAGE binding is missing', () => {
    const env = createMockEnv();

    expect(() =>
      recordTunnelRequest(env, {
        request: new Request('https://myapp.workslocal.exposed/'),
        response: new Response('ok'),
        subdomain: 'myapp',
        domain: 'workslocal.exposed',
        durationMs: 1,
      }),
    ).not.toThrow();
  });

  it('logs and swallows errors from Analytics Engine', () => {
    const { dataset, writeDataPoint } = createMockDataset();
    writeDataPoint.mockImplementation(() => {
      throw new Error('AE unavailable');
    });
    const env = createMockEnv({ USAGE: dataset });

    expect(() =>
      recordTunnelRequest(env, {
        request: new Request('https://myapp.workslocal.exposed/'),
        response: new Response('ok'),
        subdomain: 'myapp',
        domain: 'workslocal.exposed',
        durationMs: 1,
      }),
    ).not.toThrow();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('AE unavailable'));
  });
});

// ─── Tunnel sessions ─────────────────────────────────────

describe('recordTunnelOpened', () => {
  it('inserts a tunnel_sessions row, anonymous tunnels included', async () => {
    const { db, prepare, bind } = createMockD1();
    const env = createMockEnv({ DB: db });

    await recordTunnelOpened(env, tunnel, '0.1.3');

    expect(prepare).toHaveBeenCalledWith(expect.stringMatching(/^insert into "tunnel_sessions"/));
    expect(bind).toHaveBeenCalledWith(
      'tun_123',
      null,
      'myapp',
      'workslocal.exposed',
      0,
      '0.1.3',
      '2026-12-14T10:00:00.000Z',
    );
  });

  it('logs and swallows D1 failures', async () => {
    const { db } = createMockD1(vi.fn().mockRejectedValue(new Error('D1 down')));
    const env = createMockEnv({ DB: db });

    await expect(recordTunnelOpened(env, tunnel, '0.1.3')).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('D1 down'));
  });
});

describe('recordTunnelClosed', () => {
  it('sets closed_at and close_reason on an open session', async () => {
    const { db, prepare, bind } = createMockD1();
    const env = createMockEnv({ DB: db });

    await recordTunnelClosed(env, 'tun_123', 'client_disconnected');

    expect(prepare).toHaveBeenCalledWith(
      expect.stringMatching(
        /^update "tunnel_sessions" set "closed_at" = \?, "close_reason" = \? where .*"closed_at" is null/,
      ),
    );
    expect(bind).toHaveBeenCalledWith(expect.any(String), 'client_disconnected', 'tun_123');
  });

  it('logs and swallows D1 failures', async () => {
    const { db } = createMockD1(vi.fn().mockRejectedValue(new Error('D1 down')));
    const env = createMockEnv({ DB: db });

    await expect(recordTunnelClosed(env, 'tun_123', 'alarm_expired')).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('D1 down'));
  });
});

describe('cleanupOldTunnelSessions', () => {
  it('deletes sessions older than the retention window and returns the count', async () => {
    const { db, prepare } = createMockD1(
      vi.fn().mockResolvedValue({ success: true, meta: { changes: 7 } }),
    );

    const removed = await cleanupOldTunnelSessions(createDb(db), 90);

    expect(removed).toBe(7);
    expect(prepare).toHaveBeenCalledWith(
      expect.stringMatching(
        /^delete from "tunnel_sessions" where "tunnel_sessions"\."created_at" < \?/,
      ),
    );
  });
});

// ─── API keys ────────────────────────────────────────────

describe('recordApiKeyUse', () => {
  it('updates last_used_at only for unrevoked keys not touched recently', async () => {
    const { db, prepare, bind } = createMockD1();
    const env = createMockEnv({ DB: db });

    await recordApiKeyUse(env, 'hash_abc');

    const sql = prepare.mock.calls[0]?.[0] as string;
    expect(sql).toMatch(/^update "api_keys" set "last_used_at" = \?/);
    expect(sql).toContain('"api_keys"."revoked_at" is null');
    expect(sql).toContain('"api_keys"."last_used_at" is null or "api_keys"."last_used_at" < ?');

    const [now, keyHash, threshold] = bind.mock.calls[0] as [string, string, string];
    expect(keyHash).toBe('hash_abc');
    expect(Date.parse(now) - Date.parse(threshold)).toBe(15 * 60 * 1000);
  });

  it('logs and swallows D1 failures', async () => {
    const { db } = createMockD1(vi.fn().mockRejectedValue(new Error('D1 down')));
    const env = createMockEnv({ DB: db });

    await expect(recordApiKeyUse(env, 'hash_abc')).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('D1 down'));
  });
});
