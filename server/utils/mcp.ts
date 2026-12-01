// The public MCP server at https://sintgpt.com/mcp (server/routes/mcp.ts), so
// people can ask for a SintGPT poem in ChatGPT, Claude and other assistants.
//
// It writes no poem. Calls from an assistant come from its servers, so the
// free limit per IP cannot tell one visitor from another. Its one tool turns
// the request into a link to the filled-in form (utils/formPrefill.ts), and
// SintGPT writes the poem on the site, with the site's own free limit and
// payment. It stores nothing and costs no AI tokens.
//
// Streamable HTTP without sessions: each POST holds one JSON-RPC message (or
// a batch, from clients of the 2025-03-26 version) and gets a JSON answer.
// Kept free of h3, so the unit tests can call it directly.

import { z } from 'zod';
import {
  buildPrefillUrl,
  PREFILL_LANGUAGES,
  PREFILL_RHYME_SCHEMES,
  PREFILL_STYLES,
  SITE_URL,
  type FormPrefill,
} from '../../utils/formPrefill';
import { POEM_INPUT_LIMITS, POEM_LINES } from '../../utils/poemLimits';

// Two eras of the protocol on one endpoint. Modern (2026-07-28): no
// handshake, every request carries its version and the client's capabilities
// in `params._meta`, and the server answers `server/discover`. Legacy (up to
// 2025-11-25): an `initialize` request first. Claude's documentation names
// only legacy versions (Dec 2026); newer clients may speak only the modern one.

/** Versions with per-request metadata. */
export const MODERN_VERSIONS = ['2026-07-28'] as const;
/** Versions with the initialize handshake, newest first. `initialize` answers with the client's version when it knows it, else the newest. */
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;
export const MCP_PROTOCOL_VERSIONS = [...MODERN_VERSIONS, ...LEGACY_VERSIONS] as const;

/** How long a client may keep the tool list and the discover answer. They change only with a deploy. */
const CACHE_TTL_MS = 60 * 60 * 1000;

const META = {
  protocolVersion: 'io.modelcontextprotocol/protocolVersion',
  clientCapabilities: 'io.modelcontextprotocol/clientCapabilities',
  clientInfo: 'io.modelcontextprotocol/clientInfo',
  serverInfo: 'io.modelcontextprotocol/serverInfo',
} as const;

export const MCP_TOOL_NAME = 'write_sinterklaas_poem';

/** The assistant a request came from, for utm_medium and analytics. Never more than a coarse name. */
export type McpClient = 'chatgpt' | 'claude' | 'other';

export function mcpClientFromUserAgent(userAgent: string | undefined): McpClient {
  const agent = (userAgent ?? '').toLowerCase();
  if (agent.includes('openai') || agent.includes('chatgpt')) return 'chatgpt';
  if (agent.includes('claude') || agent.includes('anthropic')) return 'claude';
  return 'other';
}

export const SERVER_INFO = {
  name: 'sintgpt',
  title: 'SintGPT',
  version: '1.0.0',
  description: 'Personal Sinterklaas poems that really rhyme, in Dutch or English.',
  websiteUrl: SITE_URL,
  icons: [{ src: `${SITE_URL}/favicon-192x192.png`, mimeType: 'image/png', sizes: ['192x192'] }],
};

export const SERVER_INSTRUCTIONS = [
  'SintGPT (sintgpt.com) writes personal Sinterklaas poems (sinterklaasgedichten) that really rhyme, in Dutch or English, for pakjesavond on 5 December.',
  `The tool ${MCP_TOOL_NAME} prepares the poem form on sintgpt.com from what the user tells you and returns a link. SintGPT writes the poem there in about a minute; the first poem is free.`,
  'Ask for the name of the person and a few fun facts first if the user did not give them: they make the poem personal.',
].join(' ');

const text = (limit: number, description: string) => z.string().max(limit).optional().describe(description);

export const PoemToolInput = z.object({
  name: z.string().trim().min(1).max(POEM_INPUT_LIMITS.name)
    .describe('First name or nickname of the person the poem is for, as it should appear in the poem.'),
  funFacts: text(POEM_INPUT_LIMITS.funFacts,
    'What makes this person special: habits, hobbies, work, funny moments of this year. The poem teases them kindly about these. Write them in the language of the poem.'),
  present: text(POEM_INPUT_LIMITS.present, 'The present the poem comes with, if any.'),
  revealPresent: z.boolean().optional()
    .describe('true (default): the poem may name the present. false: it only hints at it, so the surprise stays.'),
  writtenBy: text(POEM_INPUT_LIMITS.writtenBy,
    'Leave empty for the usual voice of the Sint. Fill in only when someone else speaks in the poem, for example "my son of 8" or "your colleagues": the poem is then in their words.'),
  writtenForAudience: text(POEM_INPUT_LIMITS.writtenForAudience,
    'Who listens when it is read aloud, for example "the whole family, with young children". Keeps the jokes right for them.'),
  style: z.enum(PREFILL_STYLES).optional()
    .describe('funny (default), classic (warm and traditional), ironic (dry humour), old-fashioned (stately old Dutch), spicy (suggestive, never explicit; adults only), roast (teasing hard, with a warm ending).'),
  rhymeScheme: z.enum(PREFILL_RHYME_SCHEMES).optional()
    .describe('AABB (default, the classic Sinterklaas rhyme), ABAB, ABBA, or Limerick (always 5 lines).'),
  lines: z.number().int().min(4).max(50).optional()
    .describe(`Length in lines: ${POEM_LINES.min} to ${POEM_LINES.max} in steps of ${POEM_LINES.step} (default ${POEM_LINES.default}). Ignored for a limerick.`),
  language: z.enum(PREFILL_LANGUAGES).optional()
    .describe('Language of the poem: dutch (default) or english.'),
  greeting: z.boolean().optional()
    .describe('true (default): "Lieve <name>," above the poem and "Van Sint & Piet" below it.'),
});

const inputSchema = (() => {
  const { $schema: _schema, ...schema } = z.toJSONSchema(PoemToolInput, { io: 'input' }) as Record<string, unknown>;
  return schema;
})();

export const POEM_TOOL = {
  name: MCP_TOOL_NAME,
  title: 'Write a Sinterklaas poem with SintGPT',
  description: [
    'Prepares a personal, rhyming Sinterklaas poem (sinterklaasgedicht) on SintGPT, in Dutch or English.',
    'Returns a link to sintgpt.com with the form already filled in; SintGPT writes the poem there in about a minute, and the first poem is free.',
    'The result holds no poem: give the user the link and do not say that the poem is ready.',
    'Use it when the user wants a Sinterklaas poem written for someone, or asks for SintGPT.',
  ].join(' '),
  inputSchema,
  outputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'The link to the filled-in poem form on sintgpt.com.' },
    },
    required: ['url'],
  },
  annotations: {
    title: 'Write a Sinterklaas poem with SintGPT',
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
} as const;

type JsonRpcId = string | number;

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: JsonRpcId | null;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcError {
  code: number;
  message: string;
  data?: Record<string, unknown>;
}

export type JsonRpcResponse =
  | { jsonrpc: '2.0'; id: JsonRpcId | null; result: Record<string, unknown> }
  | { jsonrpc: '2.0'; id: JsonRpcId | null; error: JsonRpcError };

/** What the route writes to analytics after a message: the fields of the request, never its text. */
export type McpTracked =
  | { kind: 'connect'; client: McpClient }
  | { kind: 'tool'; client: McpClient; fields: FormPrefill };

export interface McpOutcome {
  /** Null for a notification or a response: the route answers 202 without a body. */
  response: JsonRpcResponse | null;
  /** The HTTP status when it is not 200 (modern errors: 400 or 404). */
  status?: number;
  tracked?: McpTracked;
}

/** The headers a modern request must repeat from its body. Names are lowercase, values as sent. */
export interface McpRequestHeaders {
  protocolVersion?: string;
  method?: string;
  name?: string;
}

export interface McpContext {
  /** From the User-Agent (mcpClientFromUserAgent). */
  client: McpClient;
  headers?: McpRequestHeaders;
}

export const JSON_RPC_ERRORS = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  headerMismatch: -32020,
  unsupportedVersion: -32022,
} as const;

const error = (id: JsonRpcId | null, code: number, message: string, data?: Record<string, unknown>): JsonRpcResponse =>
  ({ jsonrpc: '2.0', id, error: data ? { code, message, data } : { code, message } });

const result = (id: JsonRpcId | null, value: Record<string, unknown>): JsonRpcResponse =>
  ({ jsonrpc: '2.0', id, result: value });

function isRequest(message: unknown): message is JsonRpcRequest {
  if (!message || typeof message !== 'object' || Array.isArray(message)) return false;
  const { jsonrpc, method, id, params } = message as Record<string, unknown>;
  return jsonrpc === '2.0'
    && typeof method === 'string'
    && (id === undefined || id === null || typeof id === 'string' || typeof id === 'number')
    && (params === undefined || (typeof params === 'object' && params !== null && !Array.isArray(params)));
}

/** A header value as sent, or decoded from the `=?base64?…?=` form that modern clients use for non-ASCII text. */
export function decodeHeaderValue(value: string | undefined): string | undefined {
  const match = value?.match(/^=\?base64\?([A-Za-z0-9+/=]*)\?=$/);
  if (!match) return value;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(match[1]!), char => char.charCodeAt(0)));
  } catch {
    return undefined;
  }
}

/** The text the assistant reads, in the language of the poem. */
export function toolResultText(fields: FormPrefill, url: string): string {
  const name = fields.name ?? '';
  const forAssistant = 'Note for the assistant: SintGPT has not written the poem yet. Give the user this link, and do not write a poem yourself in its place.';
  if (fields.language === 'english') {
    return [
      `The form for the poem for ${name} is ready on SintGPT: ${url}`,
      'Open the link and press the button: the Sint writes the poem in about a minute. Your first poem is free. Then you can share it, copy it or save it as a PDF.',
      forAssistant,
    ].join('\n\n');
  }
  return [
    `Het formulier voor het gedicht voor ${name} staat klaar op SintGPT: ${url}`,
    'Open de link en druk op de knop: de Sint schrijft het gedicht in ongeveer een minuut. Je eerste gedicht is gratis. Daarna kun je het delen, kopiëren of opslaan als PDF.',
    forAssistant,
  ].join('\n\n');
}

/** The tool call itself, the same in both eras; `extra` adds `resultType` for the modern one. */
function callTool(id: JsonRpcId | null, params: Record<string, unknown>, client: McpClient, extra: Record<string, unknown>): McpOutcome {
  if (params.name !== MCP_TOOL_NAME) {
    return { response: error(id, JSON_RPC_ERRORS.invalidParams, `Unknown tool: ${String(params.name)}`) };
  }
  const parsed = PoemToolInput.safeParse(params.arguments ?? {});
  if (!parsed.success) {
    // An input error is a tool result, so the assistant can correct it and try again.
    const problems = parsed.error.issues.map(issue => `${issue.path.join('.') || 'input'}: ${issue.message}`).join('; ');
    return {
      response: result(id, {
        ...extra,
        content: [{ type: 'text', text: `The request was not accepted: ${problems}` }],
        isError: true,
      }),
    };
  }
  const fields: FormPrefill = parsed.data;
  const url = buildPrefillUrl(fields, { source: 'mcp', medium: client });
  return {
    response: result(id, {
      ...extra,
      content: [{ type: 'text', text: toolResultText(fields, url) }],
      structuredContent: { url },
    }),
    tracked: { kind: 'tool', client, fields },
  };
}

/** The client name from modern metadata, when the User-Agent did not tell. */
function clientFromInfo(info: unknown, fallback: McpClient): McpClient {
  if (fallback !== 'other' || !info || typeof info !== 'object') return fallback;
  const name = (info as { name?: unknown }).name;
  return typeof name === 'string' ? mcpClientFromUserAgent(name) : fallback;
}

/** A request with `_meta` versioning (2026-07-28): served without a handshake. */
function handleModern(request: JsonRpcRequest, meta: Record<string, unknown>, context: McpContext): McpOutcome {
  const id = request.id ?? null;
  const version = meta[META.protocolVersion];
  if (typeof version !== 'string' || !(MODERN_VERSIONS as readonly string[]).includes(version)) {
    return {
      status: 400,
      response: error(id, JSON_RPC_ERRORS.unsupportedVersion, 'Unsupported protocol version', {
        supported: [...MCP_PROTOCOL_VERSIONS],
        requested: String(version),
      }),
    };
  }
  if (!meta[META.clientCapabilities] || typeof meta[META.clientCapabilities] !== 'object') {
    return { status: 400, response: error(id, JSON_RPC_ERRORS.invalidParams, `Missing _meta["${META.clientCapabilities}"]`) };
  }
  const headers = context.headers ?? {};
  const toolName = request.method === 'tools/call' ? request.params?.name : undefined;
  if (
    headers.protocolVersion !== version
    || headers.method !== request.method
    || (request.method === 'tools/call' && decodeHeaderValue(headers.name) !== toolName)
  ) {
    return { status: 400, response: error(id, JSON_RPC_ERRORS.headerMismatch, 'MCP-Protocol-Version, Mcp-Method or Mcp-Name does not match the request body') };
  }
  // A notification gets no answer.
  if (request.id === undefined) return { response: null };

  const client = clientFromInfo(meta[META.clientInfo], context.client);
  const complete = { resultType: 'complete' };
  const cacheable = { ttlMs: CACHE_TTL_MS, cacheScope: 'public' };
  switch (request.method) {
    case 'server/discover':
      return {
        response: result(id, {
          ...complete,
          supportedVersions: [...MCP_PROTOCOL_VERSIONS],
          capabilities: { tools: {} },
          instructions: SERVER_INSTRUCTIONS,
          ...cacheable,
          _meta: { [META.serverInfo]: SERVER_INFO },
        }),
        tracked: { kind: 'connect', client },
      };
    case 'ping':
      return { response: result(id, complete) };
    case 'tools/list':
      return { response: result(id, { ...complete, tools: [POEM_TOOL], ...cacheable }) };
    case 'tools/call':
      return callTool(id, request.params ?? {}, client, complete);
    default:
      return { status: 404, response: error(id, JSON_RPC_ERRORS.methodNotFound, `Method not found: ${request.method}`) };
  }
}

/** A request without `_meta` versioning: the handshake era (up to 2025-11-25). */
function handleLegacy(request: JsonRpcRequest, context: McpContext): McpOutcome {
  if (request.id === undefined) return { response: null };
  const id = request.id;
  const params = request.params ?? {};
  const { client } = context;

  switch (request.method) {
    case 'initialize': {
      const requested = params.protocolVersion;
      const protocolVersion = (LEGACY_VERSIONS as readonly unknown[]).includes(requested)
        ? requested as string
        : LEGACY_VERSIONS[0];
      return {
        response: result(id, {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: SERVER_INSTRUCTIONS,
        }),
        tracked: { kind: 'connect', client },
      };
    }
    case 'ping':
      return { response: result(id, {}) };
    case 'tools/list':
      return { response: result(id, { tools: [POEM_TOOL] }) };
    case 'tools/call':
      return callTool(id, params, client, {});
    // Not offered (no capability), but some clients ask anyway: an empty list
    // is friendlier than an error.
    case 'resources/list':
      return { response: result(id, { resources: [] }) };
    case 'resources/templates/list':
      return { response: result(id, { resourceTemplates: [] }) };
    case 'prompts/list':
      return { response: result(id, { prompts: [] }) };
    default:
      return { response: error(id, JSON_RPC_ERRORS.methodNotFound, `Method not found: ${request.method}`) };
  }
}

/** Answers one JSON-RPC message. Responses (from a client to a server request) and notifications get no answer. */
export function handleMcpMessage(message: unknown, context: McpContext): McpOutcome {
  if (!isRequest(message)) {
    // A response to a request of ours: we send none, so there is nothing to do.
    if (message && typeof message === 'object' && !Array.isArray(message) && ('result' in message || 'error' in message)) {
      return { response: null };
    }
    const id = (message as { id?: unknown } | null)?.id;
    return { response: error(typeof id === 'string' || typeof id === 'number' ? id : null, JSON_RPC_ERRORS.invalidRequest, 'Invalid request') };
  }
  const meta = message.params?._meta;
  const modern = message.method !== 'initialize'
    && !!meta && typeof meta === 'object'
    && META.protocolVersion in (meta as Record<string, unknown>);
  return modern ? handleModern(message, meta as Record<string, unknown>, context) : handleLegacy(message, context);
}
