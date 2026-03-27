import { z } from 'zod';

import { subdomainSchema, tunnelDomainSchema } from './base.js';

// ─── Client → Server schemas ────────────────────────────

export const createTunnelMessageSchema = z.object({
  type: z.literal('create_tunnel'),
  local_port: z.number().int().min(1).max(65535),
  custom_name: subdomainSchema.optional(),
  domain: tunnelDomainSchema.optional(),
  client_version: z.string().min(1),
  anonymous_token: z.string().min(1).optional(),
  auth_token: z.string().min(1).optional(),
});

export const closeTunnelMessageSchema = z.object({
  type: z.literal('close_tunnel'),
  tunnel_id: z.string().min(1),
});

export const httpResponseMessageSchema = z.object({
  type: z.literal('http_response'),
  request_id: z.string().min(1),
  status_code: z.number().int().min(100).max(599),
  headers: z.record(z.string(), z.string()),
  body: z.string(),
});

export const pingMessageSchema = z.object({
  type: z.literal('ping'),
  timestamp: z.number(),
});

export const wsFrameMessageSchema = z.object({
  type: z.literal('ws_frame'),
  request_id: z.string().min(1),
  data: z.string(),
  is_binary: z.boolean(),
});

export const wsCloseMessageSchema = z.object({
  type: z.literal('ws_close'),
  request_id: z.string().min(1),
  code: z.number().int(),
  reason: z.string(),
});

/**
 * Discriminated union for all client → server messages.
 *
 * After safeParse, switch (msg.type) gives full type narrowing
 * in each case branch. Adding a new message type without handling
 * it causes a TypeScript exhaustive check error.
 */
export const clientMessageSchema = z.discriminatedUnion('type', [
  createTunnelMessageSchema,
  closeTunnelMessageSchema,
  httpResponseMessageSchema,
  pingMessageSchema,
  wsFrameMessageSchema,
  wsCloseMessageSchema,
]);

// ─── Server → Client schemas ────────────────────────────

export const tunnelCreatedMessageSchema = z.object({
  type: z.literal('tunnel_created'),
  tunnel_id: z.string().min(1),
  public_url: z.string().min(1),
  subdomain: z.string().min(1),
  domain: z.string().min(1),
  expires_at: z.string(),
  is_persistent: z.boolean().optional(),
  user_id: z.string().nullable().optional(),
});

export const tunnelClosedMessageSchema = z.object({
  type: z.literal('tunnel_closed'),
  tunnel_id: z.string().min(1),
  reason: z.string(),
});

export const httpRequestMessageSchema = z.object({
  type: z.literal('http_request'),
  request_id: z.string().min(1),
  method: z.string().min(1),
  path: z.string(),
  headers: z.record(z.string(), z.string()),
  body: z.string(),
  query: z.record(z.string(), z.string()),
});

export const pongMessageSchema = z.object({
  type: z.literal('pong'),
  timestamp: z.number(),
});

export const errorMessageSchema = z.object({
  type: z.literal('error'),
  code: z.string(),
  message: z.string(),
});

export const domainsUpdatedMessageSchema = z.object({
  type: z.literal('domains_updated'),
  domains: z.array(z.string()),
});

export const wsOpenMessageSchema = z.object({
  type: z.literal('ws_open'),
  request_id: z.string().min(1),
  path: z.string(),
  headers: z.record(z.string(), z.string()),
  query: z.record(z.string(), z.string()),
  protocol: z.string(),
});

/**
 * Discriminated union for all server → client messages.
 *
 * After safeParse, switch (msg.type) gives full type narrowing
 * in each case branch.
 */
export const serverMessageSchema = z.discriminatedUnion('type', [
  tunnelCreatedMessageSchema,
  tunnelClosedMessageSchema,
  httpRequestMessageSchema,
  pongMessageSchema,
  errorMessageSchema,
  domainsUpdatedMessageSchema,
  wsOpenMessageSchema,
  wsFrameMessageSchema,
  wsCloseMessageSchema,
]);
