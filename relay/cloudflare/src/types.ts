/**
 * Cloudflare Worker environment bindings.
 * These match the bindings defined in wrangler.toml.
 */
export interface Env {
  // Durable Objects
  TUNNEL: DurableObjectNamespace;

  // D1 Database
  DB: D1Database;

  // KV Namespace
  KV: KVNamespace;

  // Workers Analytics Engine — one data point per tunnel request.
  // Optional so a missing binding never breaks request handling.
  USAGE?: AnalyticsEngineDataset;

  // Environment variables (from [vars] in wrangler.toml)
  TUNNEL_DOMAINS: string;
  API_VERSION: string;
  ENVIRONMENT: string;

  // Secrets (set via `wrangler secret put`)
  CLERK_SECRET_KEY: string;
  CLERK_PUBLISHABLE_KEY: string;
}
