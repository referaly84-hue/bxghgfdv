export type BotBindingKind =
  | "webhook"
  | "polling"
  | "menu_button"
  | "commands"
  | "description"
  | "short_description";

export interface BotBindingItem {
  id: string;
  kind: BotBindingKind;
  provider: string;
  severity: "critical" | "warning" | "info";
  title: string;
  target: string;
  explanation: string;
  canUnbindViaApi: boolean;
}

export interface BotCommandEntry {
  command: string;
  description: string;
}

export interface BotInspectionState {
  ok: true;
  inspectedAt: string;
  bot: {
    id: number;
    username: string;
    firstName: string;
    displayName: string;
    canJoinGroups: boolean;
    canReadAllGroupMessages: boolean;
    supportsInlineQueries: boolean;
    hasMainWebApp: boolean;
  };
  webhook: {
    url: string;
    provider: string | null;
    hasCustomCertificate: boolean;
    pendingUpdateCount: number;
    ipAddress: string;
    lastErrorDate: number;
    lastErrorMessage: string;
    maxConnections: number;
    allowedUpdates: string[];
  };
  pollingStatus: {
    checked: boolean;
    conflict409: boolean;
    detail: string;
    pendingPreviewCount: number;
  };
  commandsByScope: {
    default: BotCommandEntry[];
    all_private_chats: BotCommandEntry[];
    all_group_chats: BotCommandEntry[];
    all_chat_administrators: BotCommandEntry[];
  };
  menuButton: {
    type?: string;
    text?: string;
    web_app?: { url?: string };
  };
  profile: {
    description: string;
    shortDescription: string;
  };
  bindings: BotBindingItem[];
}

export interface UnbindActionResult {
  step: string;
  ok: boolean;
  detail: string;
}

export interface UnbindOptions {
  deleteWebhook: boolean;
  dropPendingUpdates: boolean;
  deleteCommands: boolean;
  resetMenuButton: boolean;
  clearDescription: boolean;
  clearShortDescription: boolean;
}
