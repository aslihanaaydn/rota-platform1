import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { RotaChatClient, RotaChatClientError } from "../dist/index.js";

const conversationId = "11111111-1111-4111-8111-111111111111";
const firstWorkerId = "22222222-2222-4222-8222-222222222222";
const secondWorkerId = "33333333-3333-4333-8333-333333333333";
const managerId = "44444444-4444-4444-8444-444444444444";
const messageId = "55555555-5555-4555-8555-555555555555";
const clientMessageId = "66666666-6666-4666-8666-666666666666";
const botSecret = "test-bot-secret-with-at-least-32-characters";

test("runs the work-order chat lifecycle against the bot contract", async () => {
  const requests = [];
  let conversationStatus = "active";
  const server = createServer(async (request, response) => {
    const body = await readJsonBody(request);
    requests.push({
      method: request.method,
      url: request.url,
      botSecret: request.headers["x-bot-secret"],
      body,
    });

    if (request.method === "POST" && request.url === "/api/bot/groups") {
      return sendJson(response, 201, {
        success: true,
        data: createConversation({ created: true, reused: false }),
      });
    }
    if (
      request.method === "GET" &&
      request.url === `/api/bot/groups/${conversationId}`
    ) {
      return sendJson(response, 200, {
        success: true,
        data: createConversation({ status: conversationStatus }),
      });
    }
    if (
      request.method === "POST" &&
      request.url === `/api/bot/groups/${conversationId}/participants`
    ) {
      return sendJson(response, 201, {
        success: true,
        data: [
          createParticipant(firstWorkerId),
          createParticipant(secondWorkerId),
        ],
      });
    }
    if (
      request.method === "POST" &&
      request.url === `/api/bot/groups/${conversationId}/messages`
    ) {
      return sendJson(response, 201, {
        success: true,
        data: createMessage(body),
      });
    }
    if (
      request.method === "POST" &&
      request.url === `/api/bot/groups/${conversationId}/embed-tokens`
    ) {
      return sendJson(response, 201, {
        success: true,
        data: {
          token: "header.payload.signature+/=",
          tokenType: "Embed",
          conversationId,
          userId: body.userId,
          issuedAt: "2026-08-05T09:00:00.000Z",
          expiresAt: "2026-08-05T09:05:00.000Z",
        },
      });
    }
    if (
      request.method === "PATCH" &&
      request.url === `/api/bot/groups/${conversationId}`
    ) {
      conversationStatus = body.status;
      return sendJson(response, 200, {
        success: true,
        data: createConversation({ status: body.status }),
      });
    }

    return sendJson(response, 404, {
      success: false,
      statusCode: 404,
      message: "Not found",
      error: "NOT_FOUND",
    });
  });

  const apiBaseUrl = await listen(server);
  const client = new RotaChatClient({
    apiBaseUrl: `${apiBaseUrl}/api/`,
    webBaseUrl: "https://chat.rota.example/",
    botSecret,
  });

  try {
    const group = await client.createWorkOrderGroup({
      workOrderId: "work-order-42",
      workOrderCode: "TM-EF-42",
      title: "Generator fuel delivery",
      participantIds: [firstWorkerId],
      managerIds: [managerId],
      description: "Erzurum field operation",
      initialBotMessage: "Work order opened and waiting for personnel.",
    });
    assert.equal(group.id, conversationId);

    await client.addParticipants(conversationId, {
      participantIds: [secondWorkerId],
    });
    await client.sendMessage(conversationId, {
      content: "Personnel is en route.",
      clientMessageId,
    });
    const embed = await client.createEmbedUrl(conversationId, firstWorkerId);
    assert.equal(
      embed.url,
      `https://chat.rota.example/embed/conversations/${conversationId}#token=header.payload.signature%2B%2F%3D`,
    );

    const completed = await client.completeWorkOrderChat(conversationId, {
      message: "Work order completed by the responsible manager.",
      clientMessageId: "77777777-7777-4777-8777-777777777777",
    });
    assert.equal(completed.conversation.status, "archived");
    assert.equal(completed.alreadyArchived, false);

    const retriedCompletion = await client.completeWorkOrderChat(
      conversationId,
      {
        message: "Work order completed by the responsible manager.",
        clientMessageId: "77777777-7777-4777-8777-777777777777",
      },
    );
    assert.equal(retriedCompletion.alreadyArchived, true);
    assert.equal(retriedCompletion.message, null);

    assert.deepEqual(requests, [
      {
        method: "POST",
        url: "/api/bot/groups",
        botSecret,
        body: {
          name: "TM-EF-42 | Generator fuel delivery",
          description: "Erzurum field operation",
          participantIds: [firstWorkerId],
          managerIds: [managerId],
          memberCanSendMessages: true,
          membersCanLeave: false,
          sourceName: "RotaTakip",
          externalRef: "rotatakip:work-order:work-order-42",
          initialBotMessage: "Work order opened and waiting for personnel.",
        },
      },
      {
        method: "POST",
        url: `/api/bot/groups/${conversationId}/participants`,
        botSecret,
        body: { participantIds: [secondWorkerId] },
      },
      {
        method: "POST",
        url: `/api/bot/groups/${conversationId}/messages`,
        botSecret,
        body: {
          content: "Personnel is en route.",
          clientMessageId,
        },
      },
      {
        method: "POST",
        url: `/api/bot/groups/${conversationId}/embed-tokens`,
        botSecret,
        body: { userId: firstWorkerId, ttlSeconds: 300 },
      },
      {
        method: "GET",
        url: `/api/bot/groups/${conversationId}`,
        botSecret,
        body: undefined,
      },
      {
        method: "POST",
        url: `/api/bot/groups/${conversationId}/messages`,
        botSecret,
        body: {
          content: "Work order completed by the responsible manager.",
          clientMessageId: "77777777-7777-4777-8777-777777777777",
        },
      },
      {
        method: "PATCH",
        url: `/api/bot/groups/${conversationId}`,
        botSecret,
        body: { status: "archived" },
      },
      {
        method: "GET",
        url: `/api/bot/groups/${conversationId}`,
        botSecret,
        body: undefined,
      },
    ]);
  } finally {
    await close(server);
  }
});

test("returns a typed error without exposing the bot secret", async () => {
  const server = createServer((_request, response) => {
    sendJson(response, 401, {
      success: false,
      statusCode: 401,
      message: "Unauthorized",
      error: "UNAUTHORIZED",
    });
  });
  const apiBaseUrl = await listen(server);
  const client = new RotaChatClient({ apiBaseUrl, botSecret });

  try {
    await assert.rejects(client.getGroup(conversationId), (error) => {
      assert.ok(error instanceof RotaChatClientError);
      assert.equal(error.statusCode, 401);
      assert.equal(error.errorCode, "UNAUTHORIZED");
      assert.equal(error.message, "Unauthorized");
      assert.equal(error.message.includes(botSecret), false);
      return true;
    });
  } finally {
    await close(server);
  }
});

test("sends a desired work-order group state through the sync endpoint", async () => {
  let capturedRequest;
  const server = createServer(async (request, response) => {
    capturedRequest = {
      method: request.method,
      url: request.url,
      botSecret: request.headers["x-bot-secret"],
      body: await readJsonBody(request),
    };
    sendJson(response, 200, {
      success: true,
      data: {
        conversation: createConversation({ status: "archived" }),
        created: false,
        addedParticipantIds: [secondWorkerId],
        removedParticipantIds: [firstWorkerId],
        roleUpdatedParticipantIds: [],
        updatedFields: ["status"],
      },
    });
  });
  const apiBaseUrl = await listen(server);
  const client = new RotaChatClient({ apiBaseUrl, botSecret });

  try {
    const result = await client.syncWorkOrderGroup({
      workOrderId: "work-order-42",
      workOrderCode: "TM-EF-42",
      title: "Generator fuel delivery",
      participantIds: [secondWorkerId],
      managerIds: [managerId],
      description: "Erzurum field operation",
      status: "archived",
    });

    assert.equal(result.created, false);
    assert.deepEqual(result.updatedFields, ["status"]);
    assert.deepEqual(capturedRequest, {
      method: "PUT",
      url: "/bot/groups/sync",
      botSecret,
      body: {
        externalRef: "rotatakip:work-order:work-order-42",
        name: "TM-EF-42 | Generator fuel delivery",
        description: "Erzurum field operation",
        participantIds: [secondWorkerId],
        managerIds: [managerId],
        memberCanSendMessages: true,
        membersCanLeave: false,
        sourceName: "RotaTakip",
        status: "archived",
      },
    });
  } finally {
    await close(server);
  }
});

function createConversation(overrides = {}) {
  return {
    id: conversationId,
    type: "group",
    name: "TM-EF-42 | Generator fuel delivery",
    description: "Erzurum field operation",
    createdBy: "88888888-8888-4888-8888-888888888888",
    externalRef: "rotatakip:work-order:work-order-42",
    isBotManaged: true,
    sourceName: "RotaTakip",
    memberCanSendMessages: true,
    membersCanLeave: false,
    status: "active",
    isBookmarked: false,
    isArchived: false,
    isMuted: false,
    parentConversationId: null,
    participants: [createParticipant(firstWorkerId)],
    createdAt: "2026-08-05T09:00:00.000Z",
    updatedAt: "2026-08-05T09:00:00.000Z",
    ...overrides,
  };
}

function createParticipant(userId) {
  return {
    userId,
    role: "member",
    joinedAt: "2026-08-05T09:00:00.000Z",
    lastReadAt: null,
    leftAt: null,
  };
}

function createMessage(body) {
  return {
    id: messageId,
    clientMessageId: body.clientMessageId ?? null,
    conversationId,
    senderId: "88888888-8888-4888-8888-888888888888",
    replyToMessageId: null,
    replyTo: null,
    content: body.content,
    messageType: "user",
    isForwarded: false,
    createdAt: "2026-08-05T09:00:00.000Z",
    updatedAt: null,
    deletedAt: null,
    attachments: [],
  };
}

async function readJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : undefined;
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}
