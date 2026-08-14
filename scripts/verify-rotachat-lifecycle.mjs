import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

const envFile = process.env.ROTAPLATFORM_ENV_FILE
  ? resolve(process.env.ROTAPLATFORM_ENV_FILE)
  : existsSync(resolve(".env"))
    ? resolve(".env")
    : resolve(".env.docker.dev");

loadEnvironment(envFile);

const rotaTakipApi = stripTrailingSlash(
  process.env.ROTATAKIP_SMOKE_API_URL ?? "http://127.0.0.1:3100/api",
);
const rotaChatApi = stripTrailingSlash(
  process.env.ROTACHAT_SMOKE_API_URL ?? "http://127.0.0.1:3000/api",
);
const password = process.env.ROTAPLATFORM_DEMO_PASSWORD ?? "rota1234";
const adminEmail =
  process.env.ROTAPLATFORM_SMOKE_ADMIN_EMAIL ?? "emir.admin@rota.demo";
const preferredPersonnelEmail =
  process.env.ROTAPLATFORM_SMOKE_PERSONNEL_EMAIL ?? "emir.personel@rota.demo";
const managerEmail =
  process.env.ROTAPLATFORM_SMOKE_MANAGER_EMAIL ?? "emir.il@rota.demo";
const botSecret = process.env.BOT_WEBHOOK_SECRET;

if (!botSecret) {
  throw new Error(`BOT_WEBHOOK_SECRET is missing from ${envFile}.`);
}

const suffix = `${Date.now()}-${process.pid}`;
const code = `SMOKE-${suffix}`;

async function run() {
  console.log(`RotaChat lifecycle smoke test: ${code}`);
  const admin = await login(adminEmail);
  await cleanupStaleSmokeOrders(admin.accessToken);
  const personnelProfile = await resolveAvailablePersonnel(
    admin.accessToken,
    preferredPersonnelEmail,
  );
  const personnelEmail = personnelProfile.email;
  const personnel = await login(personnelEmail);
  const chatPersonnel = await chatLogin(personnelEmail);
  const chatManager = await chatLogin(managerEmail);
  assert.equal(admin.user.role, "superadmin");
  assert.equal(personnel.user.role, "personnel");
  assert.ok(personnel.user.personnelId, "Personnel profile is not linked.");

  const personnelContext = await apiRequest(
    rotaChatApi,
    "/operations/context",
    { token: chatPersonnel.accessToken },
  );
  assert.equal(personnelContext.platformRole, "personnel");
  assert.equal(personnelContext.personnelId, personnel.user.personnelId);
  assert.equal(personnelContext.canClaim, true);

  const managerContext = await apiRequest(rotaChatApi, "/operations/context", {
    token: chatManager.accessToken,
  });
  assert.equal(managerContext.platformRole, "province_manager");
  assert.equal(managerContext.canClaim, false);

  const sites = await apiRequest(rotaTakipApi, "/sites", {
    token: admin.accessToken,
  });
  assert.ok(sites.length > 0, "No shared-database site was found.");

  const vehicles = await apiRequest(rotaTakipApi, "/vehicles", {
    token: personnel.accessToken,
  });
  const vehicle = vehicles.find(
    (candidate) =>
      candidate.siteId &&
      (candidate.status === "available" ||
        candidate.currentPersonnelId === personnel.user.personnelId),
  );
  assert.ok(vehicle, "No eligible site-scoped vehicle was found.");

  const workOrder = await apiRequest(rotaTakipApi, "/work-orders", {
    method: "POST",
    token: admin.accessToken,
    body: {
      code,
      title: "RotaChat lifecycle smoke test",
      description: "Automated create-to-archive integration verification.",
      operator: "turkcell_mobile",
      workType: "site_inspection",
      region: vehicle.region,
      province: vehicle.province,
      siteId: vehicle.siteId,
      mapPinCode: code,
      address: "Automated smoke test fixture",
      latitude: vehicle.latitude ?? 41.0082,
      longitude: vehicle.longitude ?? 28.9784,
      requiredPersonnelCount: 1,
      vehicleRequired: true,
      candidatePersonnelIds: [personnel.user.personnelId],
      eligibleVehicleIds: [vehicle.id],
      createdBy: admin.user.id,
    },
  });
  console.log("1/9 Shared identity, role scope, site and work order verified.");

  const initialEmbed = await waitFor(
    "initial RotaChat group",
    async () =>
      apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/chat/embed`, {
        token: admin.accessToken,
        allowedStatuses: [409],
      }),
    (result) => result.status !== 409,
  );
  assert.equal(initialEmbed.conversationId.length > 0, true);
  console.log("2/9 Bot-managed group and embed token created.");

  const chatPending = await apiRequest(
    rotaChatApi,
    "/operations/work-orders/pending",
    { token: chatPersonnel.accessToken },
  );
  assert.ok(
    chatPending.some((candidate) => candidate.id === workOrder.id),
    "The new work order is missing from the RotaChat work pool.",
  );

  const chatVehicles = await apiRequest(
    rotaChatApi,
    "/operations/vehicles/available",
    { token: chatPersonnel.accessToken },
  );
  assert.ok(
    chatVehicles.some((candidate) => candidate.id === vehicle.id),
    "The eligible vehicle is missing from RotaChat.",
  );

  await expectStatus(
    () =>
      apiRequest(rotaChatApi, `/operations/work-orders/${workOrder.id}/claim`, {
        method: "POST",
        token: chatManager.accessToken,
        body: { vehicleId: vehicle.id },
      }),
    403,
  );

  const personnelSocket = await connectChatSocket(chatPersonnel.accessToken);
  try {
    const participantAdded = waitForSocketEvent(
      personnelSocket,
      "participant:added",
      (event) => event.conversationId === initialEmbed.conversationId,
    );
    await apiRequest(
      rotaChatApi,
      `/operations/work-orders/${workOrder.id}/claim`,
      {
        method: "POST",
        token: chatPersonnel.accessToken,
        body: { vehicleId: vehicle.id },
      },
    );
    await participantAdded;
  } finally {
    personnelSocket.disconnect();
  }

  await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
    method: "PATCH",
    token: personnel.accessToken,
    body: { status: "paused" },
  });
  const pausedOrder = await apiRequest(
    rotaTakipApi,
    `/work-orders/${workOrder.id}`,
    { token: personnel.accessToken },
  );
  assert.equal(pausedOrder.status, "paused");
  assert.equal(pausedOrder.currentPersonnelId ?? null, null);
  const vehiclesWhilePaused = await apiRequest(rotaTakipApi, "/vehicles", {
    token: personnel.accessToken,
  });
  const retainedVehicle = vehiclesWhilePaused.find(
    (candidate) => candidate.id === vehicle.id,
  );
  assert.equal(retainedVehicle?.status, "available");
  assert.equal(retainedVehicle?.currentPersonnelId ?? null, null);
  const pausedPool = await apiRequest(
    rotaChatApi,
    "/operations/work-orders/pending",
    { token: chatPersonnel.accessToken },
  );
  assert.ok(
    pausedPool.some((candidate) => candidate.id === workOrder.id),
    "Paused work order did not return to the RotaChat work pool.",
  );
  await apiRequest(
    rotaChatApi,
    `/operations/work-orders/${workOrder.id}/claim`,
    {
      method: "POST",
      token: chatPersonnel.accessToken,
      body: { vehicleId: vehicle.id },
    },
  );
  console.log(
    "3/9 Personnel paused work, released its vehicle and reclaimed both from the pool.",
  );

  await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}`, {
    method: "PATCH",
    token: admin.accessToken,
    body: { title: "RotaChat lifecycle smoke test updated" },
  });
  const awaitingApproval = await apiRequest(
    rotaTakipApi,
    `/work-orders/${workOrder.id}`,
    { token: personnel.accessToken },
  );
  assert.equal(awaitingApproval.requiresReapproval, true);
  await expectStatus(
    () =>
      apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
        method: "PATCH",
        token: personnel.accessToken,
        body: { status: "en_route" },
      }),
    409,
  );
  console.log("4/9 Update triggered reapproval and blocked status changes.");

  await apiRequest(
    rotaTakipApi,
    `/work-orders/${workOrder.id}/reapproval/respond`,
    {
      method: "POST",
      token: personnel.accessToken,
      body: { approved: true },
    },
  );
  console.log("5/9 Personnel approved the changed work order.");

  for (const status of ["en_route", "on_site"]) {
    await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
      method: "PATCH",
      token: personnel.accessToken,
      body: { status },
    });
  }
  await uploadCompletionReport(workOrder.id, personnel.accessToken);
  await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
    method: "PATCH",
    token: personnel.accessToken,
    body: { status: "completed_pending_approval" },
  });
  await expectStatus(
    () =>
      apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
        method: "PATCH",
        token: personnel.accessToken,
        body: { status: "completed" },
      }),
    403,
  );
  console.log("6/9 Personnel progressed the work and could not close it.");

  await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
    method: "PATCH",
    token: admin.accessToken,
    body: { status: "completed" },
  });

  await waitFor(
    "completed outbox events",
    () =>
      apiRequest(rotaTakipApi, "/integrations/rotachat/outbox?limit=100", {
        token: admin.accessToken,
      }),
    (outbox) => {
      const events = outbox.items.filter(
        (item) => item.workOrder.code === code,
      );
      return (
        events.length === 10 &&
        events.every((item) => item.status === "completed")
      );
    },
  );
  console.log("7/9 All ten outbox events completed in order.");

  const archivedEmbed = await apiRequest(
    rotaTakipApi,
    `/work-orders/${workOrder.id}/chat/embed`,
    { token: personnel.accessToken },
  );
  assert.equal(archivedEmbed.conversationId, initialEmbed.conversationId);

  const group = await apiRequest(
    rotaChatApi,
    `/bot/groups/${initialEmbed.conversationId}`,
    { headers: { "x-bot-secret": botSecret } },
  );
  assert.equal(group.status, "archived");

  const archivedConversations = await apiRequest(
    rotaChatApi,
    "/conversations?archived=true&limit=100",
    { token: chatPersonnel.accessToken },
  );
  assert.ok(
    archivedConversations.items.some(
      (conversation) =>
        conversation.id === initialEmbed.conversationId &&
        conversation.isArchived === true,
    ),
    "Completed work group is missing from the personnel archive.",
  );

  const activeConversations = await apiRequest(
    rotaChatApi,
    "/conversations?archived=false&limit=100",
    { token: chatPersonnel.accessToken },
  );
  assert.equal(
    activeConversations.items.some(
      (conversation) => conversation.id === initialEmbed.conversationId,
    ),
    false,
    "Completed work group is still present in the active conversation list.",
  );
  assert.ok(
    group.participants.some(
      (participant) => participant.userId === personnel.user.id,
    ),
    "Assigned personnel is missing from the RotaChat group.",
  );
  assert.ok(
    group.participants.some(
      (participant) =>
        participant.userId === admin.user.id && participant.role === "manager",
    ),
    "Work-order creator is not a RotaChat manager.",
  );

  const messageResult = await apiRequest(
    rotaChatApi,
    `/embed/conversations/${initialEmbed.conversationId}?limit=100`,
    {
      headers: {
        Authorization: `${archivedEmbed.tokenType} ${archivedEmbed.token}`,
      },
    },
  );
  const messages = Array.isArray(messageResult)
    ? messageResult
    : (messageResult.items ??
      messageResult.messages?.items ??
      messageResult.messages ??
      []);
  assert.ok(
    Array.isArray(messages),
    "Embed response did not contain messages.",
  );
  const content = messages.map((message) => message.content ?? "").join("\n");
  for (const expected of [
    "isi kabul etti",
    "accepted -> paused",
    "Is emri guncellendi",
    "degisikliklerini onayladi",
    "accepted -> en_route",
    "en_route -> on_site",
    "on_site -> completed_pending_approval",
    "sohbet arsivlendi",
  ]) {
    assert.match(content, new RegExp(escapeRegExp(expected)));
  }
  console.log(
    "8/9 Group roles, messages, archived embed, status and list placement verified.",
  );

  const releasedVehicles = await apiRequest(rotaTakipApi, "/vehicles", {
    token: personnel.accessToken,
  });
  assert.equal(
    releasedVehicles.find((candidate) => candidate.id === vehicle.id)?.status,
    "available",
  );
  console.log(
    "9/9 Work vehicle was released automatically after completion was reported.",
  );
  console.log(`PASS ${code} (${initialEmbed.conversationId})`);
}

async function login(email) {
  return apiRequest(rotaTakipApi, "/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

async function chatLogin(email) {
  return apiRequest(rotaChatApi, "/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

async function apiRequest(baseUrl, path, options = {}) {
  const headers = { Accept: "application/json", ...options.headers };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const parsed = text ? JSON.parse(text) : undefined;
  if (options.allowedStatuses?.includes(response.status)) {
    return { status: response.status, body: parsed };
  }
  if (!response.ok) {
    throw new HttpError(response.status, parsed);
  }
  return parsed?.success === true && "data" in parsed ? parsed.data : parsed;
}

async function uploadCompletionReport(workOrderId, token) {
  const form = new FormData();
  form.set("kind", "completion_report");
  form.set("title", "Automated lifecycle completion report");
  form.set(
    "file",
    new Blob(["automated lifecycle completion report"], {
      type: "application/pdf",
    }),
    "completion-report.pdf",
  );
  const response = await fetch(
    `${rotaTakipApi}/work-orders/${workOrderId}/artifacts`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      body: form,
    },
  );
  const text = await response.text();
  const parsed = text ? JSON.parse(text) : undefined;
  if (!response.ok) throw new HttpError(response.status, parsed);
  return parsed?.success === true && "data" in parsed ? parsed.data : parsed;
}

async function resolveAvailablePersonnel(token, preferredEmail) {
  const personnel = await apiRequest(
    rotaTakipApi,
    "/personnel?availabilityStatus=available",
    { token },
  );
  const candidates = personnel.filter(
    (profile) => profile.role === "personnel",
  );
  const selected =
    candidates.find((profile) => profile.email === preferredEmail) ??
    candidates.find((profile) => profile.globalScope) ??
    candidates[0];
  assert.ok(selected, "No available demo personnel profile was found.");
  return selected;
}

async function cleanupStaleSmokeOrders(token) {
  const workOrders = await apiRequest(rotaTakipApi, "/work-orders", { token });
  const stale = workOrders.filter(
    (workOrder) =>
      workOrder.code?.startsWith("SMOKE-") &&
      !["completed", "cancelled"].includes(workOrder.status),
  );
  for (const workOrder of stale) {
    await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
      method: "PATCH",
      token,
      body: {
        status: "cancelled",
        reason: "Automated lifecycle test cleanup",
        category: "automated_test_cleanup",
      },
    });
  }
}

async function expectStatus(operation, expectedStatus) {
  try {
    await operation();
  } catch (error) {
    if (error instanceof HttpError && error.status === expectedStatus) return;
    throw error;
  }
  throw new Error(
    `Expected HTTP ${expectedStatus}, but the request succeeded.`,
  );
}

async function waitFor(label, operation, accept, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = await operation();
      if (accept(result)) return result;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 500));
  }
  throw new Error(
    `Timed out waiting for ${label}.${lastError ? ` ${lastError.message}` : ""}`,
  );
}

async function connectChatSocket(token) {
  const { io } = await import("socket.io-client");
  return new Promise((resolvePromise, reject) => {
    const socket = io(
      stripTrailingSlash(rotaChatApi.replace(/\/api$/, "")) + "/chat",
      {
        auth: { token },
        transports: ["websocket", "polling"],
        reconnection: false,
      },
    );
    const timeout = setTimeout(() => {
      socket.disconnect();
      reject(new Error("RotaChat socket connection timed out."));
    }, 5_000);
    socket.once("connect", () => {
      clearTimeout(timeout);
      resolvePromise(socket);
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      socket.disconnect();
      reject(error);
    });
  });
}

function waitForSocketEvent(socket, eventName, accept, timeoutMs = 30_000) {
  return new Promise((resolvePromise, reject) => {
    const timeout = setTimeout(() => {
      socket.off(eventName, onEvent);
      reject(new Error(`Timed out waiting for ${eventName}.`));
    }, timeoutMs);
    const onEvent = (event) => {
      if (!accept(event)) return;
      clearTimeout(timeout);
      socket.off(eventName, onEvent);
      resolvePromise(event);
    };
    socket.on(eventName, onEvent);
  });
}

function loadEnvironment(filePath) {
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

function stripTrailingSlash(value) {
  return value.replace(/\/+$/, "");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

class HttpError extends Error {
  constructor(status, body) {
    const message = Array.isArray(body?.message)
      ? body.message.join(", ")
      : (body?.message ?? `HTTP ${status}`);
    super(message);
    this.status = status;
  }
}

await run();
