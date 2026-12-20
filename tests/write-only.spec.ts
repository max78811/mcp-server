import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Server } from '@modelcontextprotocol/sdk/server/index.js';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createServer } from '../src/server.js';
import { cliTools, organizationApiTools } from '../src/tools/index.js';
import { _resetBwInvocationCacheForTests } from '../src/utils/bw-cli.js';
import { isWriteOnlyMode } from '../src/utils/config.js';

const allTools = [...cliTools, ...organizationApiTools];
const allowed = ['create_item', 'generate'];
const denied = allTools.filter((tool) => !allowed.includes(tool.name));

describe('write-only configuration', () => {
  it('is opt-in through the environment or command-line flag', () => {
    expect(isWriteOnlyMode('false', [])).toBe(false);
    expect(isWriteOnlyMode('true', [])).toBe(true);
    expect(isWriteOnlyMode('false', ['--write-only'])).toBe(true);
    expect(() => isWriteOnlyMode('yes', [])).toThrow('BW_MCP_WRITE_ONLY');
  });
});

describe('write-only MCP server', () => {
  let server: Server;
  let client: Client;
  let dir: string;
  let log: string;
  const savedCliPath = process.env['BW_CLI_PATH'];

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-only-mcp-'));
    log = path.join(dir, 'commands.jsonl');
    const fakeBw = path.join(dir, 'bw.js');
    fs.writeFileSync(
      fakeBw,
      `const fs = require('fs');
      const args = process.argv.slice(2);
      fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(args) + '\\n');
      if (args[0] === 'create') {
        const item = JSON.parse(Buffer.from(args[2], 'base64').toString());
        if (item.name === 'fail') {
          console.error('private CLI detail');
          process.exit(1);
        }
        console.log(JSON.stringify({ ...item, id: 'new-id' }));
      } else if (args[0] === 'generate') {
        console.log('freshly-generated-password');
      } else {
        console.log('existing-secret');
      }`,
    );
    process.env['BW_CLI_PATH'] = fakeBw;
    _resetBwInvocationCacheForTests();
  });

  afterEach(async () => {
    await client?.close();
    await server?.close();
    if (savedCliPath === undefined) delete process.env['BW_CLI_PATH'];
    else process.env['BW_CLI_PATH'] = savedCliPath;
    _resetBwInvocationCacheForTests();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  async function connect(writeOnly: boolean) {
    server = createServer(writeOnly);
    client = new Client({ name: 'write-only-test', version: '1.0.0' });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
  }

  it('advertises only the allowed tools and rejects every other direct call', async () => {
    await connect(true);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(allowed);
    for (const name of [...denied.map((tool) => tool.name), 'unknown_tool']) {
      const result = await client.callTool({ name, arguments: {} });
      expect(result).toMatchObject({
        isError: true,
        content: [
          { type: 'text', text: 'Tool is disabled in write-only mode.' },
        ],
      });
    }
    expect(fs.existsSync(log)).toBe(false);
  });

  it('creates new items without echoing their credentials and generates passwords', async () => {
    await connect(true);
    const item = {
      name: 'New login',
      type: 1,
      login: { username: 'new-user', password: 'new-password' },
    };
    const created = await client.callTool({
      name: 'create_item',
      arguments: item,
    });
    expect(created).toMatchObject({
      isError: false,
      content: [{ type: 'text', text: 'Item created successfully.' }],
    });
    const generated = await client.callTool({
      name: 'generate',
      arguments: { length: 20 },
    });
    expect(generated).toMatchObject({
      isError: false,
      content: [{ type: 'text', text: 'freshly-generated-password' }],
    });
    const commands = fs
      .readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(commands).toEqual([
      ['create', 'item', Buffer.from(JSON.stringify(item)).toString('base64')],
      ['generate', '--length', '20'],
    ]);
  });

  it('suppresses raw diagnostics on failed creation', async () => {
    await connect(true);
    const result = await client.callTool({
      name: 'create_item',
      arguments: { name: 'fail', type: 1, login: {} },
    });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result)).not.toContain('private CLI detail');
  });

  it('preserves the full tool list and read behavior when disabled', async () => {
    await connect(false);
    const { tools } = await client.listTools();
    expect(tools).toEqual(allTools);
    const result = await client.callTool({
      name: 'get',
      arguments: { object: 'password', id: 'old-item' },
    });
    expect(result).toMatchObject({
      isError: false,
      content: [{ type: 'text', text: 'existing-secret' }],
    });
  });
});
