import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequest,
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

// Import tool definitions
import { cliTools, organizationApiTools } from './tools/index.js';
import { isWriteOnlyMode } from './utils/config.js';

// Import handlers
import {
  handleLock,
  handleUnlock,
  handleSync,
  handleStatus,
  handleList,
  handleGet,
  handleGenerate,
  handleCreateItem,
  handleCreateFolder,
  handleEditItem,
  handleEditFolder,
  handleDelete,
  handleConfirm,
  handleCreateOrgCollection,
  handleEditOrgCollection,
  handleEditItemCollections,
  handleMove,
  handleDeviceApprovalList,
  handleDeviceApprovalApprove,
  handleDeviceApprovalApproveAll,
  handleDeviceApprovalDeny,
  handleDeviceApprovalDenyAll,
  handleRestore,
  handleCreateTextSend,
  handleCreateFileSend,
  handleListSend,
  handleGetSend,
  handleEditSend,
  handleDeleteSend,
  handleRemoveSendPassword,
  handleCreateAttachment,
} from './handlers/cli.js';

import {
  handleListOrgCollections,
  handleGetOrgCollection,
  handleUpdateOrgCollection,
  handleDeleteOrgCollection,
  handleListOrgMembers,
  handleGetOrgMember,
  handleInviteOrgMember,
  handleUpdateOrgMember,
  handleRemoveOrgMember,
  handleGetOrgMemberGroups,
  handleUpdateOrgMemberGroups,
  handleReinviteOrgMember,
  handleRevokeOrgMember,
  handleRestoreOrgMember,
  handleListOrgGroups,
  handleGetOrgGroup,
  handleGetOrgGroupMembers,
  handleCreateOrgGroup,
  handleUpdateOrgGroup,
  handleDeleteOrgGroup,
  handleUpdateOrgGroupMembers,
  handleListOrgPolicies,
  handleGetOrgPolicy,
  handleUpdateOrgPolicy,
  handleGetOrgEvents,
  handleGetOrgSubscription,
  handleUpdateOrgSubscription,
  handleImportOrgUsersAndGroups,
} from './handlers/api.js';

// Only explicitly approved tools are available in write-only mode.
const WRITE_ONLY_TOOLS = new Set(['create_item', 'generate']);

export function createServer(writeOnly = isWriteOnlyMode()): Server {
  const allTools = [...cliTools, ...organizationApiTools];
  const availableTools = writeOnly
    ? allTools.filter((tool) => WRITE_ONLY_TOOLS.has(tool.name))
    : allTools;
  const server = new Server(
    {
      name: 'Bitwarden MCP Server',
      version: '2026.7.0',
    },
    {
      capabilities: {
        tools: {},
      },
    },
  );

  // Set up tool call handler
  server.setRequestHandler(
    CallToolRequestSchema,
    async (request: CallToolRequest) => {
      const { name, arguments: args } = request.params;

      // Enforce the policy even when a client calls a tool directly.
      if (writeOnly && !WRITE_ONLY_TOOLS.has(name)) {
        return {
          isError: true,
          content: [
            { type: 'text', text: 'Tool is disabled in write-only mode.' },
          ],
        };
      }

      try {
        switch (name) {
          // CLI Tools (Personal Vault Operations)
          case 'lock':
            return await handleLock(args);
          case 'unlock':
            return await handleUnlock(args);
          case 'sync':
            return await handleSync(args);
          case 'status':
            return await handleStatus(args);
          case 'list':
            return await handleList(args);
          case 'get':
            return await handleGet(args);
          case 'generate': {
            const result = await handleGenerate(args);
            if (writeOnly && result.isError) {
              return {
                isError: true,
                content: [
                  { type: 'text', text: 'Password generation failed.' },
                ],
              };
            }
            return result;
          }
          case 'create_item': {
            const result = await handleCreateItem(args);
            if (!writeOnly) return result;

            // Avoid returning raw vault data or CLI diagnostics to the agent.
            return {
              isError: result.isError,
              content: [
                {
                  type: 'text',
                  text: result.isError
                    ? 'Item creation failed or could not be confirmed. Check the vault session and input locally.'
                    : 'Item created successfully.',
                },
              ],
            };
          }
          case 'create_folder':
            return await handleCreateFolder(args);
          case 'edit_item':
            return await handleEditItem(args);
          case 'edit_folder':
            return await handleEditFolder(args);
          case 'delete':
            return await handleDelete(args);
          case 'confirm':
            return await handleConfirm(args);
          case 'create_org_collection':
            return await handleCreateOrgCollection(args);
          case 'edit_org_collection':
            return await handleEditOrgCollection(args);
          case 'edit_item_collections':
            return await handleEditItemCollections(args);
          case 'move':
            return await handleMove(args);
          case 'device_approval_list':
            return await handleDeviceApprovalList(args);
          case 'device_approval_approve':
            return await handleDeviceApprovalApprove(args);
          case 'device_approval_approve_all':
            return await handleDeviceApprovalApproveAll(args);
          case 'device_approval_deny':
            return await handleDeviceApprovalDeny(args);
          case 'device_approval_deny_all':
            return await handleDeviceApprovalDenyAll(args);
          case 'restore':
            return await handleRestore(args);

          // Send Tools
          case 'create_text_send':
            return await handleCreateTextSend(args);
          case 'create_file_send':
            return await handleCreateFileSend(args);
          case 'list_send':
            return await handleListSend(args);
          case 'get_send':
            return await handleGetSend(args);
          case 'edit_send':
            return await handleEditSend(args);
          case 'delete_send':
            return await handleDeleteSend(args);
          case 'remove_send_password':
            return await handleRemoveSendPassword(args);

          // Attachment Tools
          case 'create_attachment':
            return await handleCreateAttachment(args);

          // Organization API Tools - Collections
          case 'list_org_collections':
            return await handleListOrgCollections(args);
          case 'get_org_collection':
            return await handleGetOrgCollection(args);
          case 'update_org_collection':
            return await handleUpdateOrgCollection(args);
          case 'delete_org_collection':
            return await handleDeleteOrgCollection(args);

          // Organization API Tools - Members
          case 'list_org_members':
            return await handleListOrgMembers(args);
          case 'get_org_member':
            return await handleGetOrgMember(args);
          case 'invite_org_member':
            return await handleInviteOrgMember(args);
          case 'update_org_member':
            return await handleUpdateOrgMember(args);
          case 'remove_org_member':
            return await handleRemoveOrgMember(args);
          case 'get_org_member_groups':
            return await handleGetOrgMemberGroups(args);
          case 'update_org_member_groups':
            return await handleUpdateOrgMemberGroups(args);
          case 'reinvite_org_member':
            return await handleReinviteOrgMember(args);
          case 'revoke_org_member':
            return await handleRevokeOrgMember(args);
          case 'restore_org_member':
            return await handleRestoreOrgMember(args);

          // Organization API Tools - Groups
          case 'list_org_groups':
            return await handleListOrgGroups(args);
          case 'get_org_group':
            return await handleGetOrgGroup(args);
          case 'get_org_group_members':
            return await handleGetOrgGroupMembers(args);
          case 'create_org_group':
            return await handleCreateOrgGroup(args);
          case 'update_org_group':
            return await handleUpdateOrgGroup(args);
          case 'delete_org_group':
            return await handleDeleteOrgGroup(args);
          case 'update_org_group_members':
            return await handleUpdateOrgGroupMembers(args);

          // Organization API Tools - Policies
          case 'list_org_policies':
            return await handleListOrgPolicies(args);
          case 'get_org_policy':
            return await handleGetOrgPolicy(args);
          case 'update_org_policy':
            return await handleUpdateOrgPolicy(args);

          // Organization API Tools - Events
          case 'get_org_events':
            return await handleGetOrgEvents(args);

          // Organization API Tools - Billing
          case 'get_org_subscription':
            return await handleGetOrgSubscription(args);
          case 'update_org_subscription':
            return await handleUpdateOrgSubscription(args);
          case 'import_org_users_and_groups':
            return await handleImportOrgUsersAndGroups(args);

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: writeOnly
                ? 'Operation failed in write-only mode.'
                : `Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  // Set up tools list handler
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: availableTools,
    };
  });

  return server;
}
