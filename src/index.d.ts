export type QueryValue =
  string | number | boolean | readonly (string | number)[] | null | undefined;
export type Query = Record<string, QueryValue>;

export interface JsonEnvelope<T = unknown> {
  data: T;
  request_id: string;
}

export interface MailLogger {
  debug(message: string, metadata?: Record<string, unknown>): unknown;
  warn(message: string, metadata?: Record<string, unknown>): unknown;
  error(message: string, metadata?: Record<string, unknown>): unknown;
}

export interface WebSocketFactory {
  new (url: string): WebSocket;
}

export interface MailClientOptions {
  baseUrl: string;
  getAccessToken: (options?: { signal: AbortSignal }) => string | Promise<string>;
  fetchImpl?: typeof fetch;
  WebSocketImpl?: WebSocketFactory;
  timeoutMs?: number;
  logger?: MailLogger;
}

export interface MailEvent {
  event_id: string;
  cursor?: string;
  event_type: string;
  occurred_at?: string;
  payload: unknown;
}

export interface ReplyUpdatedEvent extends MailEvent {
  event_type: "reply.updated";
  payload: { message_id: string; revision: number };
}

export interface EventConnectionOptions {
  teamMailV1?: boolean;
  after?: string;
  consumerId?: string;
  onEvent(event: MailEvent): void | Promise<void>;
  onError?(error: Error): void;
  onState?(change: EventConnectionStateChange): void;
  autoReconnect?: boolean;
  retryDelayMs?: number;
  maxReconnectDelayMs?: number;
  WebSocketImpl?: WebSocketFactory;
  logger?: MailLogger;
}

export type EventConnectionState =
  "connecting" | "authenticated" | "reconnecting" | "closed" | "failed";

export interface EventConnectionStateChange {
  state: EventConnectionState;
  previousState: EventConnectionState;
  closeCode?: number;
  retryDelayMs?: number;
  attempt?: number;
  error?: Error;
}

export interface EventConnection {
  readonly state: EventConnectionState;
  readonly ready: Promise<void>;
  readonly cursor: string | null;
  close(): void;
}

export interface MailSendRequest {
  from?: string;
  to?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject?: string;
  text?: string;
  body?: string;
  html?: string;
  attachments?: unknown[];
  idempotencyKey?: string;
  once?: boolean;
  confirmationToken?: string;
  replyToMessageId?: string;
  replyMode?: "reply" | "reply-all" | "forward";
  forwardMessageId?: string;
  [field: string]: unknown;
}

export interface DiscordLink {
  discord_channel_id: string;
  discord_message_id: string;
}

export interface DiscordLinkSaveInput {
  discordChannelId: string;
  discordMessageId: string;
}

export interface InboundDiscordLinkSaveResult {
  message_id: string;
  discord_links: DiscordLink[];
}

export interface SentDiscordLinkSaveResult {
  outbound_id: string;
  discord_links: DiscordLink[];
}

export interface DiscordMailLookupResult {
  mail_kind: "inbound" | "sent";
  mail_id: string;
}

export type MailPage = Query & {
  since?: string;
  before?: string;
  beforeId?: string;
  after?: string;
  afterId?: string;
  includeDeleted?: boolean;
};
export interface MailRow {
  [field: string]: unknown;
  message_id?: string;
  outbound_id?: string;
  origin?: "smtp" | "local" | "unknown";
  from?: string | null;
  envelope_sender?: string | null;
  reply_to?: string | null;
  dmarc?: "pass" | "none" | "not_applicable" | "unknown";
  flags?: string[];
  to?: string[];
  cc?: string[];
  status?: string;
  deleted_at?: string | null;
  includeDeleted?: boolean;
}
export interface ReplyHistory {
  replies: MailRow[];
}
export interface MailboxInspection extends ReplyHistory {
  readonly inspect: Inspection;
  message: MailRow;
  attachments: Record<string, unknown>[];
}
export interface ReplyPreview extends MailRow {
  confirmationToken?: string | null;
  subject: string;
  warnings: string[];
}
export interface InspectionOptions {
  attachmentsCursor?: string;
  repliesCursor?: string;
  webhooksCursor?: string;
  historyCursor?: string;
}
export interface Verification {
  status: string;
  flags: string[];
  [field: string]: unknown;
}
export interface ReplyStatus {
  alreadyReplied: boolean;
  replies: {
    outboundId: string;
    sourceId: string;
    revision?: number | null;
    status: string | null;
    [field: string]: unknown;
  }[];
}
export interface WebhookStatus {
  webhooks: { requestCount: number | null; state: string; [field: string]: unknown }[];
}
export interface Inspection extends ReplyStatus, WebhookStatus {
  verification: Verification;
  message: { message_id: string; text: string | null; [field: string]: unknown };
  cursors: Partial<Record<"attachments" | "replies" | "webhooks" | "history", string>>;
  attachments: unknown[];
  history: unknown[];
}

export interface MailboxWebhookStatus {
  webhooks: {
    status: "pending" | "retrying" | "sent" | "failed";
    attempts: number;
    state: string;
    requestCount: number | null;
    [field: string]: unknown;
  }[];
}

export interface MailClient {
  request(path: string, options?: RequestInit): Promise<Response>;
  requestJson<T = unknown>(path: string, options?: RequestInit): Promise<T>;
  auth: {
    requestBrowserToken(): Promise<
      JsonEnvelope<{
        access_token: string;
        token_type: "Bearer";
        expires_in: number;
      }>
    >;
  };
  status(): Promise<
    JsonEnvelope<{ capabilities?: { teamMailV1?: boolean }; [field: string]: unknown }>
  >;
  inbox: { list(filters?: Query): Promise<JsonEnvelope<unknown>> };
  messages: {
    verifyMessage(id: string): Promise<JsonEnvelope<{ verification: Verification }>>;
    getReplyStatus(id: string): Promise<JsonEnvelope<ReplyStatus>>;
    resolveMessage(
      id: string,
      input?: Record<string, unknown>,
    ): Promise<JsonEnvelope<{ resolvedAt: string }>>;
    inspectMessage(
      id: string,
      options?: InspectionOptions,
    ): Promise<JsonEnvelope<MailboxInspection>>;
    getReplies(
      id: string,
      options?: Pick<MailPage, "before" | "beforeId" | "after" | "afterId"> & { limit?: number },
    ): Promise<JsonEnvelope<ReplyHistory>>;
    getWebhookStatus(id: string): Promise<JsonEnvelope<MailboxWebhookStatus>>;
    previewReply(id: string, body?: MailSendRequest): Promise<JsonEnvelope<ReplyPreview>>;
    list(
      filters?: MailPage,
    ): Promise<
      JsonEnvelope<{ messages: MailRow[]; includeDeleted?: boolean; [field: string]: unknown }>
    >;
    unreadCount(): Promise<JsonEnvelope<unknown>>;
    get(
      id: string | number,
      options?: { includeDeleted?: boolean },
    ): Promise<JsonEnvelope<MailRow>>;
    headers(id: string | number): Promise<JsonEnvelope<unknown>>;
    thread(id: string | number): Promise<JsonEnvelope<unknown>>;
    update(id: string | number, changes: Record<string, unknown>): Promise<JsonEnvelope<unknown>>;
    delete(id: string | number): Promise<JsonEnvelope<unknown>>;
    saveDiscordLink(
      id: string | number,
      link: DiscordLinkSaveInput,
    ): Promise<JsonEnvelope<InboundDiscordLinkSaveResult>>;
  };
  search(query: string): Promise<JsonEnvelope<unknown>>;
  sent: {
    list(
      filters?: MailPage,
    ): Promise<
      JsonEnvelope<{ messages: MailRow[]; includeDeleted?: boolean; [field: string]: unknown }>
    >;
    get(
      id: string | number,
      options?: { includeDeleted?: boolean },
    ): Promise<JsonEnvelope<MailRow>>;
    status(id: string | number): Promise<JsonEnvelope<unknown>>;
    retry(id: string | number): Promise<JsonEnvelope<unknown>>;
    cancel(id: string | number): Promise<JsonEnvelope<unknown>>;
    delete(id: string | number): Promise<JsonEnvelope<unknown>>;
    retryUncertain(
      id: string | number,
      options: { deliveryId: string; confirmDuplicateRisk: true },
    ): Promise<JsonEnvelope<unknown>>;
    saveDiscordLink(
      id: string | number,
      link: DiscordLinkSaveInput,
    ): Promise<JsonEnvelope<SentDiscordLinkSaveResult>>;
  };
  discordLinks: {
    find(
      discordChannelId: string,
      discordMessageId: string,
    ): Promise<JsonEnvelope<DiscordMailLookupResult>>;
  };
  domains: {
    list(): Promise<JsonEnvelope<unknown>>;
    create(domain: string): Promise<JsonEnvelope<unknown>>;
    delete(domain: string): Promise<JsonEnvelope<unknown>>;
  };
  send(message: MailSendRequest): Promise<JsonEnvelope<unknown>>;
  reply(
    id: string,
    fields: MailSendRequest & { confirmationToken?: string; idempotencyKey: string; once: boolean },
  ): Promise<JsonEnvelope<{ outboundId: string }>>;
  replyMultipart(id: string, formData: FormData): Promise<JsonEnvelope<{ outboundId: string }>>;
  sendMultipart(formData: FormData): Promise<JsonEnvelope<unknown>>;
  attachments: { download(id: string | number): Promise<Response> };
  events: {
    read(options?: {
      teamMailV1?: boolean;
      after?: string;
      consumerId?: string;
      limit?: number;
    }): Promise<JsonEnvelope<{ events: MailEvent[]; [field: string]: unknown }>>;
    acknowledge(consumerId: string, cursor: string): Promise<JsonEnvelope<unknown>>;
  };
  connectEvents(options: EventConnectionOptions): EventConnection;
}

declare class MailApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly payload: unknown;
}

declare function createMailClient(options: MailClientOptions): MailClient;

declare const mailClient: {
  createMailClient: typeof createMailClient;
  MailApiError: typeof MailApiError;
};

export default mailClient;
