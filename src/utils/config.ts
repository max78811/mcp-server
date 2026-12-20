/**
 * Configuration and constants for the Bitwarden MCP Server
 */

// API Configuration
export const API_BASE_URL =
  process.env['BW_API_BASE_URL'] || 'https://api.bitwarden.com';
export const IDENTITY_URL =
  process.env['BW_IDENTITY_URL'] || 'https://identity.bitwarden.com';
export const CLIENT_ID = process.env['BW_CLIENT_ID'];
export const CLIENT_SECRET = process.env['BW_CLIENT_SECRET'];

/** Read the access policy once at server startup. Invalid values fail closed. */
export function isWriteOnlyMode(
  value = process.env['BW_MCP_WRITE_ONLY'],
  args = process.argv.slice(2),
): boolean {
  if (value !== undefined && value !== 'true' && value !== 'false') {
    throw new Error('BW_MCP_WRITE_ONLY must be true or false.');
  }

  return value === 'true' || args.includes('--write-only');
}
