#!/usr/bin/env node

/**
 * Bitwarden MCP Server - Main entry point
 *
 *
 * Features:
 * - Personal vault operations (CLI-based)
 * - Organization management (API-based)
 * - Secure OAuth2 authentication with token caching
 * - Input validation and sanitization
 * - Comprehensive error handling
 */

import { fileURLToPath } from 'url';
import { realpathSync } from 'fs';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.js';

async function runServer(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Bitwarden MCP Server running on stdio');
}

// Only run the server if this file is executed directly
// Resolve symlinks so the check works when invoked via npm bin wrapper
const isMainModule =
  process.argv[1] != null &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  runServer().catch((error) => {
    console.error('Fatal error running server:', error);
    process.exit(1);
  });
}
