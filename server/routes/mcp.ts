import { consola } from 'consola';
import { counterName, rateLimitIp } from '../utils/poemRateLimit';
import { formFacts, trackServerEvent } from '../utils/analytics';
import { handleMcpMessage, JSON_RPC_ERRORS, mcpClientFromUserAgent, MCP_PROTOCOL_VERSIONS, type McpOutcome } from '../utils/mcp';

// The public MCP server (rules in server/utils/mcp.ts). Not under /api, so the
// API guard does not refuse it: assistants call it from their own servers,
// and web clients (such as the MCP Inspector) from other origins. It changes
// nothing and stores nothing, so any origin may call it.

/** Larger than any real request: the tool's longest field is 2,000 characters. */
const BODY_LIMIT = 64 * 1024;

/** The page that tells people how to add the server in ChatGPT and Claude. */
const INFO_PAGE = '/ai-assistent';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version',
  'access-control-max-age': 86400,
};

interface RateLimitBindingLike {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, { ...CORS_HEADERS, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });

  if (event.method === 'OPTIONS') {
    setResponseStatus(event, 204);
    return '';
  }
  if (event.method === 'GET' || event.method === 'HEAD') {
    // A person who opens the address in a browser gets the page about it. An
    // MCP client that asks for an event stream gets 405: this server sends none.
    if ((getHeader(event, 'accept') ?? '').includes('text/html')) return sendRedirect(event, INFO_PAGE, 302);
  }
  if (event.method !== 'POST') {
    setResponseHeader(event, 'allow', 'POST, OPTIONS');
    setResponseStatus(event, 405);
    return { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Method not allowed: this server answers POST only' } };
  }

  // Without the header, a legacy client is taken as 2025-03-26 (the spec allows it).
  const version = getHeader(event, 'mcp-protocol-version');
  if (version && !(MCP_PROTOCOL_VERSIONS as readonly string[]).includes(version)) {
    setResponseStatus(event, 400);
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: JSON_RPC_ERRORS.unsupportedVersion, message: 'Unsupported protocol version', data: { supported: [...MCP_PROTOCOL_VERSIONS], requested: version } },
    };
  }

  const { cloudflare } = event.context as { cloudflare?: { env?: { MCP_BURST?: RateLimitBindingLike } } };
  const limiter = cloudflare?.env?.MCP_BURST;
  if (limiter) {
    const ip = getHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown';
    const key = await counterName({ kind: 'ip', id: rateLimitIp(ip) }, useRuntimeConfig(event).accessCookieSecret);
    if (!(await limiter.limit({ key: `MCP_BURST:${key}` })).success) {
      consola.warn('Rate limit: MCP_BURST /mcp');
      setResponseHeader(event, 'retry-after', 60);
      setResponseStatus(event, 429);
      return { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Too many requests. Please wait a minute.' } };
    }
  }

  const length = Number(getHeader(event, 'content-length') ?? 0);
  const body = await readRawBody(event, 'utf8');
  if (!Number.isFinite(length) || length > BODY_LIMIT || (body?.length ?? 0) > BODY_LIMIT) {
    setResponseStatus(event, 413);
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } };
  }

  let message: unknown;
  try {
    message = JSON.parse(body ?? '');
  } catch {
    setResponseStatus(event, 400);
    return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } };
  }

  const context = {
    client: mcpClientFromUserAgent(getHeader(event, 'user-agent')),
    headers: { protocolVersion: version, method: getHeader(event, 'mcp-method'), name: getHeader(event, 'mcp-name') },
  };
  // Batches exist only in 2025-03-26; later versions send one message per POST.
  const batch = Array.isArray(message);
  const messages: unknown[] = Array.isArray(message) ? message : [message];
  const outcomes: McpOutcome[] = messages.map(item => handleMcpMessage(item, context));

  for (const { tracked } of outcomes) {
    if (tracked?.kind === 'connect') {
      trackServerEvent(event, 'MCP connect', { path: '/mcp', detail: tracked.client, source: 'mcp', medium: tracked.client });
    } else if (tracked?.kind === 'tool') {
      const { fields } = tracked;
      trackServerEvent(event, 'MCP tool', {
        path: '/mcp',
        detail: tracked.client,
        source: 'mcp',
        medium: tracked.client,
        style: fields.style ?? 'funny',
        rhymeScheme: fields.rhymeScheme ?? 'AABB',
        language: fields.language ?? 'dutch',
        lines: fields.lines,
        ...formFacts({ ...fields, greeting: fields.greeting ?? true }),
      });
    }
  }

  const responses = outcomes.map(outcome => outcome.response).filter(response => response !== null);
  if (!responses.length) {
    setResponseStatus(event, 202);
    return '';
  }
  setResponseHeader(event, 'content-type', 'application/json');
  if (!batch && outcomes[0]?.status) setResponseStatus(event, outcomes[0].status);
  return batch ? responses : responses[0];
});
