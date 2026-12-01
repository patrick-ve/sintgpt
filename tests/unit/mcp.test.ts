import { describe, expect, it } from 'vitest';
import {
  decodeHeaderValue,
  handleMcpMessage,
  mcpClientFromUserAgent,
  LEGACY_VERSIONS,
  MCP_TOOL_NAME,
  type McpClient,
} from '../../server/utils/mcp';
import { parsePrefillHash } from '../../utils/formPrefill';

const request = (method: string, params?: Record<string, unknown>, id: number | string = 1) =>
  ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });

const legacy = (message: unknown, client: McpClient = 'other') => handleMcpMessage(message, { client });

const callTool = (args: Record<string, unknown>) =>
  legacy(request('tools/call', { name: MCP_TOOL_NAME, arguments: args }), 'chatgpt');

// A request of the modern era (2026-07-28): versioning in _meta, repeated in the headers.
const MODERN = '2026-07-28';
const modernMeta = { 'io.modelcontextprotocol/protocolVersion': MODERN, 'io.modelcontextprotocol/clientCapabilities': {} };
const modern = (method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
  handleMcpMessage(
    request(method, { ...params, _meta: modernMeta }),
    {
      client: 'other',
      headers: { protocolVersion: MODERN, method, ...(typeof params.name === 'string' ? { name: params.name } : {}), ...headers },
    },
  );

type Result = { result: Record<string, any> };

describe('legacy era: initialize first', () => {
  it('answers initialize with the version the client asked for, when it knows it', () => {
    const { response, tracked } = legacy(request('initialize', { protocolVersion: '2025-06-18', capabilities: {} }), 'claude');
    expect(response).toMatchObject({ jsonrpc: '2.0', id: 1, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} } } });
    expect(tracked).toEqual({ kind: 'connect', client: 'claude' });
  });

  it('answers an unknown or modern version with its newest legacy one', () => {
    expect(legacy(request('initialize', { protocolVersion: '1999-01-01' })).response)
      .toMatchObject({ result: { protocolVersion: LEGACY_VERSIONS[0] } });
    expect(legacy(request('initialize', { protocolVersion: MODERN })).response)
      .toMatchObject({ result: { protocolVersion: LEGACY_VERSIONS[0] } });
  });

  it('gives no answer to notifications and to responses', () => {
    expect(legacy({ jsonrpc: '2.0', method: 'notifications/initialized' }).response).toBeNull();
    expect(legacy({ jsonrpc: '2.0', id: 5, result: {} }).response).toBeNull();
  });

  it('answers ping, and an unknown method with -32601', () => {
    expect(legacy(request('ping')).response).toEqual({ jsonrpc: '2.0', id: 1, result: {} });
    expect(legacy(request('sampling/createMessage')).response).toMatchObject({ error: { code: -32601 } });
  });

  it('refuses a message that is not JSON-RPC', () => {
    expect(legacy({ id: 3, method: 'ping' }).response).toMatchObject({ id: 3, error: { code: -32600 } });
    expect(legacy('hello').response).toMatchObject({ id: null, error: { code: -32600 } });
  });

  it('lists the one tool, read-only, with a JSON Schema for its input', () => {
    const tools = (legacy(request('tools/list')).response as unknown as Result).result.tools;
    expect(tools.map((tool: { name: string }) => tool.name)).toEqual([MCP_TOOL_NAME]);
    expect(tools[0].annotations.readOnlyHint).toBe(true);
    expect(tools[0].inputSchema).toMatchObject({ type: 'object', required: ['name'] });
    expect(tools[0].inputSchema).not.toHaveProperty('$schema');
  });
});

describe('the poem tool', () => {
  it('returns a link that fills in the form, and no poem', () => {
    const { response, tracked } = callTool({ name: 'Jan', funFacts: 'Fietst altijd door rood', style: 'roast', lines: 10 });
    const result = (response as unknown as Result).result;
    expect(result.isError).toBeUndefined();
    const url = new URL(result.structuredContent.url);
    expect(url.searchParams.get('utm_source')).toBe('mcp');
    expect(url.searchParams.get('utm_medium')).toBe('chatgpt');
    expect(parsePrefillHash(url.hash)).toEqual({ name: 'Jan', funFacts: 'Fietst altijd door rood', style: 'roast', lines: 12 });
    expect(result.content[0].text).toContain(result.structuredContent.url);
    expect(result.content[0].text).toContain('ongeveer een minuut');
    expect(tracked).toMatchObject({ kind: 'tool', client: 'chatgpt', fields: { style: 'roast' } });
  });

  it('answers in English for an English poem', () => {
    expect(JSON.stringify(callTool({ name: 'Emma', language: 'english' }).response)).toContain('about a minute');
  });

  it('turns a bad input into a tool error the assistant can correct', () => {
    const { response, tracked } = callTool({ name: '', style: 'epic' });
    expect(response).toMatchObject({ result: { isError: true } });
    expect(JSON.stringify(response)).toContain('style');
    expect(tracked).toBeUndefined();
  });

  it('refuses an unknown tool', () => {
    expect(legacy(request('tools/call', { name: 'write_essay', arguments: {} })).response).toMatchObject({ error: { code: -32602 } });
  });
});

describe('modern era: versioning per request', () => {
  it('answers server/discover with the versions, the server info and a cache time', () => {
    const { response, status, tracked } = modern('server/discover');
    expect(status).toBeUndefined();
    const result = (response as unknown as Result).result;
    expect(result).toMatchObject({ resultType: 'complete', capabilities: { tools: {} }, cacheScope: 'public' });
    expect(result.supportedVersions).toContain(MODERN);
    expect(result.ttlMs).toBeGreaterThan(0);
    expect(result._meta['io.modelcontextprotocol/serverInfo'].name).toBe('sintgpt');
    expect(tracked?.kind).toBe('connect');
  });

  it('lists and calls the tool with resultType complete', () => {
    expect(modern('tools/list').response).toMatchObject({ result: { resultType: 'complete', tools: [{ name: MCP_TOOL_NAME }], cacheScope: 'public' } });
    const { response } = modern('tools/call', { name: MCP_TOOL_NAME, arguments: { name: 'Jan' } });
    expect(response).toMatchObject({ result: { resultType: 'complete', structuredContent: { url: expect.stringContaining('sintgpt.com') } } });
  });

  it('refuses headers that do not match the body with 400 and -32020', () => {
    expect(modern('tools/list', {}, { method: 'tools/call' })).toMatchObject({ status: 400, response: { error: { code: -32020 } } });
    expect(modern('tools/list', {}, { protocolVersion: '2025-11-25' })).toMatchObject({ status: 400, response: { error: { code: -32020 } } });
    expect(modern('tools/call', { name: MCP_TOOL_NAME, arguments: { name: 'Jan' } }, { name: 'other_tool' }))
      .toMatchObject({ status: 400, response: { error: { code: -32020 } } });
  });

  it('accepts a tool name header in the base64 form', () => {
    const encoded = `=?base64?${btoa(MCP_TOOL_NAME)}?=`;
    expect(modern('tools/call', { name: MCP_TOOL_NAME, arguments: { name: 'Jan' } }, { name: encoded }).status).toBeUndefined();
    expect(decodeHeaderValue('=?base64?w6lsw6k=?=')).toBe('élé');
  });

  it('refuses an unknown version with 400, -32022 and the supported versions', () => {
    const outcome = handleMcpMessage(
      request('tools/list', { _meta: { ...modernMeta, 'io.modelcontextprotocol/protocolVersion': '2099-01-01' } }),
      { client: 'other', headers: { protocolVersion: '2099-01-01', method: 'tools/list' } },
    );
    expect(outcome).toMatchObject({ status: 400, response: { error: { code: -32022, data: { requested: '2099-01-01' } } } });
    expect((outcome.response as unknown as { error: { data: { supported: string[] } } }).error.data.supported).toContain(MODERN);
  });

  it('refuses a request without client capabilities with 400 and -32602', () => {
    const outcome = handleMcpMessage(
      request('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': MODERN } }),
      { client: 'other', headers: { protocolVersion: MODERN, method: 'tools/list' } },
    );
    expect(outcome).toMatchObject({ status: 400, response: { error: { code: -32602 } } });
  });

  it('answers an unknown method with 404', () => {
    expect(modern('resources/list')).toMatchObject({ status: 404, response: { error: { code: -32601 } } });
  });

  it('takes the assistant from clientInfo when the User-Agent does not tell', () => {
    const { tracked } = handleMcpMessage(
      request('server/discover', { _meta: { ...modernMeta, 'io.modelcontextprotocol/clientInfo': { name: 'claude-ai', version: '1' } } }),
      { client: 'other', headers: { protocolVersion: MODERN, method: 'server/discover' } },
    );
    expect(tracked).toEqual({ kind: 'connect', client: 'claude' });
  });
});

describe('mcpClientFromUserAgent', () => {
  it('knows the big assistants and nothing more', () => {
    expect(mcpClientFromUserAgent('openai-mcp/1.0.0')).toBe('chatgpt');
    expect(mcpClientFromUserAgent('Claude-User')).toBe('claude');
    expect(mcpClientFromUserAgent('node')).toBe('other');
    expect(mcpClientFromUserAgent(undefined)).toBe('other');
  });
});
