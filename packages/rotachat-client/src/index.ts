import type {
  AddRotaChatParticipantsInput,
  ApiSuccessResponse,
  CreateRotaChatGroupInput,
  CreateRotaChatMessageInput,
  CreateWorkOrderChatInput,
  RotaChatApiErrorBody,
  RotaChatConversation,
  RotaChatCreatedGroup,
  RotaChatEmbedToken,
  RotaChatMessage,
  RotaChatParticipant,
  SyncRotaChatGroupInput,
  SyncRotaChatGroupResult,
  UpdateRotaChatGroupInput,
} from "@rota/contracts";

export interface RotaChatClientOptions {
  apiBaseUrl: string;
  botSecret: string;
  webBaseUrl?: string;
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}

export interface CompleteWorkOrderChatInput {
  message: string;
  clientMessageId: string;
}

export interface CompletedWorkOrderChat {
  message: RotaChatMessage | null;
  conversation: RotaChatConversation;
  alreadyArchived: boolean;
}

export class RotaChatClientError extends Error {
  constructor(
    message: string,
    readonly statusCode: number | null,
    readonly errorCode: string,
    readonly responseBody?: unknown,
  ) {
    super(message);
    this.name = "RotaChatClientError";
  }
}

export class RotaChatClient {
  private readonly apiBaseUrl: string;
  private readonly webBaseUrl?: string;
  private readonly botSecret: string;
  private readonly timeoutMs: number;
  private readonly fetchImplementation: typeof globalThis.fetch;

  constructor(options: RotaChatClientOptions) {
    this.apiBaseUrl = normalizeBaseUrl(options.apiBaseUrl, "apiBaseUrl");
    this.webBaseUrl = options.webBaseUrl
      ? normalizeBaseUrl(options.webBaseUrl, "webBaseUrl")
      : undefined;
    this.botSecret = requireValue(options.botSecret, "botSecret");
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.fetchImplementation = options.fetch ?? globalThis.fetch;

    if (!this.fetchImplementation) {
      throw new TypeError("A Fetch API implementation is required");
    }
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new TypeError("timeoutMs must be a positive number");
    }
  }

  createGroup(input: CreateRotaChatGroupInput) {
    return this.request<RotaChatCreatedGroup>("bot/groups", {
      method: "POST",
      body: input,
    });
  }

  createWorkOrderGroup(input: CreateWorkOrderChatInput) {
    const name = `${input.workOrderCode} | ${input.title}`;
    if (name.length > 80) {
      throw new TypeError("Work-order chat name cannot exceed 80 characters");
    }

    return this.createGroup({
      name,
      description: input.description,
      participantIds: input.participantIds,
      managerIds: input.managerIds,
      memberCanSendMessages: true,
      membersCanLeave: false,
      sourceName: "RotaTakip",
      externalRef: `rotatakip:work-order:${input.workOrderId}`,
      initialBotMessage: input.initialBotMessage,
    });
  }

  syncGroup(input: SyncRotaChatGroupInput) {
    return this.request<SyncRotaChatGroupResult>("bot/groups/sync", {
      method: "PUT",
      body: input,
    });
  }

  syncWorkOrderGroup(
    input: CreateWorkOrderChatInput & {
      status?: SyncRotaChatGroupInput["status"];
    },
  ) {
    const name = `${input.workOrderCode} | ${input.title}`;
    if (name.length > 80) {
      throw new TypeError("Work-order chat name cannot exceed 80 characters");
    }

    return this.syncGroup({
      externalRef: `rotatakip:work-order:${input.workOrderId}`,
      name,
      description: input.description,
      participantIds: input.participantIds,
      managerIds: input.managerIds,
      memberCanSendMessages: true,
      membersCanLeave: false,
      sourceName: "RotaTakip",
      status: input.status,
      initialBotMessage: input.initialBotMessage,
    });
  }

  getGroup(conversationId: string) {
    return this.request<RotaChatConversation>(
      `bot/groups/${encodePathSegment(conversationId)}`,
    );
  }

  listParticipants(conversationId: string) {
    return this.request<RotaChatParticipant[]>(
      `bot/groups/${encodePathSegment(conversationId)}/participants`,
    );
  }

  addParticipants(conversationId: string, input: AddRotaChatParticipantsInput) {
    return this.request<RotaChatParticipant[]>(
      `bot/groups/${encodePathSegment(conversationId)}/participants`,
      { method: "POST", body: input },
    );
  }

  removeParticipant(conversationId: string, userId: string) {
    return this.request<RotaChatParticipant[]>(
      `bot/groups/${encodePathSegment(conversationId)}/participants/${encodePathSegment(userId)}`,
      { method: "DELETE" },
    );
  }

  setParticipantRole(
    conversationId: string,
    userId: string,
    role: "manager" | "member",
  ) {
    return this.request<RotaChatConversation>(
      `bot/groups/${encodePathSegment(conversationId)}/participants/${encodePathSegment(userId)}/role`,
      { method: "PATCH", body: { role } },
    );
  }

  sendMessage(conversationId: string, input: CreateRotaChatMessageInput) {
    return this.request<RotaChatMessage>(
      `bot/groups/${encodePathSegment(conversationId)}/messages`,
      { method: "POST", body: input },
    );
  }

  updateMessage(conversationId: string, messageId: string, content: string) {
    return this.request<RotaChatMessage>(
      `bot/groups/${encodePathSegment(conversationId)}/messages/${encodePathSegment(messageId)}`,
      { method: "PATCH", body: { content } },
    );
  }

  deleteMessage(conversationId: string, messageId: string) {
    return this.request<RotaChatMessage>(
      `bot/groups/${encodePathSegment(conversationId)}/messages/${encodePathSegment(messageId)}`,
      { method: "DELETE" },
    );
  }

  updateGroup(conversationId: string, input: UpdateRotaChatGroupInput) {
    return this.request<RotaChatConversation>(
      `bot/groups/${encodePathSegment(conversationId)}`,
      { method: "PATCH", body: input },
    );
  }

  archiveGroup(conversationId: string) {
    return this.updateGroup(conversationId, { status: "archived" });
  }

  async completeWorkOrderChat(
    conversationId: string,
    input: CompleteWorkOrderChatInput,
  ): Promise<CompletedWorkOrderChat> {
    const currentConversation = await this.getGroup(conversationId);
    if (currentConversation.status === "archived") {
      return {
        message: null,
        conversation: currentConversation,
        alreadyArchived: true,
      };
    }

    const message = await this.sendMessage(conversationId, {
      content: input.message,
      clientMessageId: input.clientMessageId,
    });
    const conversation = await this.archiveGroup(conversationId);
    return { message, conversation, alreadyArchived: false };
  }

  issueEmbedToken(conversationId: string, userId: string, ttlSeconds = 300) {
    return this.request<RotaChatEmbedToken>(
      `bot/groups/${encodePathSegment(conversationId)}/embed-tokens`,
      { method: "POST", body: { userId, ttlSeconds } },
    );
  }

  buildEmbedUrl(conversationId: string, token: string, webBaseUrl?: string) {
    const baseUrl = webBaseUrl
      ? normalizeBaseUrl(webBaseUrl, "webBaseUrl")
      : this.webBaseUrl;
    if (!baseUrl) {
      throw new TypeError("webBaseUrl is required to build an iframe URL");
    }

    return `${baseUrl}/embed/conversations/${encodePathSegment(conversationId)}#token=${encodeURIComponent(token)}`;
  }

  async createEmbedUrl(
    conversationId: string,
    userId: string,
    ttlSeconds = 300,
  ) {
    const embedToken = await this.issueEmbedToken(
      conversationId,
      userId,
      ttlSeconds,
    );
    return {
      ...embedToken,
      url: this.buildEmbedUrl(conversationId, embedToken.token),
    };
  }

  private async request<T>(
    path: string,
    options: { method?: string; body?: unknown } = {},
  ): Promise<T> {
    const method = options.method ?? "GET";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImplementation(
        `${this.apiBaseUrl}/${path}`,
        {
          method,
          signal: controller.signal,
          headers: {
            Accept: "application/json",
            "x-bot-secret": this.botSecret,
            ...(options.body === undefined
              ? {}
              : { "Content-Type": "application/json" }),
          },
          body:
            options.body === undefined
              ? undefined
              : JSON.stringify(options.body),
        },
      );
      const responseBody = await readResponseBody(response);

      if (!response.ok) {
        const apiError = asApiError(responseBody);
        throw new RotaChatClientError(
          formatApiError(apiError, response.status),
          response.status,
          apiError?.error ?? "ROTACHAT_REQUEST_FAILED",
          responseBody,
        );
      }

      if (!isSuccessResponse<T>(responseBody)) {
        throw new RotaChatClientError(
          "RotaChat returned an invalid success response",
          response.status,
          "INVALID_ROTACHAT_RESPONSE",
          responseBody,
        );
      }

      return responseBody.data;
    } catch (error) {
      if (error instanceof RotaChatClientError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new RotaChatClientError(
          `RotaChat request timed out after ${this.timeoutMs}ms`,
          null,
          "ROTACHAT_TIMEOUT",
        );
      }
      throw new RotaChatClientError(
        error instanceof Error ? error.message : "RotaChat request failed",
        null,
        "ROTACHAT_NETWORK_ERROR",
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}

function normalizeBaseUrl(value: string, field: string) {
  const required = requireValue(value, field);
  try {
    return new URL(required).toString().replace(/\/$/, "");
  } catch {
    throw new TypeError(`${field} must be an absolute URL`);
  }
}

function requireValue(value: string, field: string) {
  const normalized = value?.trim();
  if (!normalized) {
    throw new TypeError(`${field} is required`);
  }
  return normalized;
}

function encodePathSegment(value: string) {
  return encodeURIComponent(requireValue(value, "path parameter"));
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function isSuccessResponse<T>(value: unknown): value is ApiSuccessResponse<T> {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    value.success === true &&
    "data" in value
  );
}

function asApiError(value: unknown): RotaChatApiErrorBody | undefined {
  return typeof value === "object" && value !== null
    ? (value as RotaChatApiErrorBody)
    : undefined;
}

function formatApiError(
  error: RotaChatApiErrorBody | undefined,
  statusCode: number,
) {
  if (Array.isArray(error?.message)) {
    return error.message.join(", ");
  }
  return error?.message ?? `RotaChat request failed with status ${statusCode}`;
}
