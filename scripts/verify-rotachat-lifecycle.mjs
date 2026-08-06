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
const password = process.env.ROTAPLATFORM_DEMO_PASSWORD ?? "RotaDemo123!";
const adminEmail =
  process.env.ROTAPLATFORM_SMOKE_ADMIN_EMAIL ?? "emir.superadmin@rota.demo";
const personnelEmail =
  process.env.ROTAPLATFORM_SMOKE_PERSONNEL_EMAIL ?? "emir.user@rota.demo";
const botSecret = process.env.BOT_WEBHOOK_SECRET;

if (!botSecret) {
  throw new Error(`BOT_WEBHOOK_SECRET is missing from ${envFile}.`);
}

const suffix = `${Date.now()}-${process.pid}`;
const code = `SMOKE-${suffix}`;

async function run() {
  console.log(`RotaChat lifecycle smoke test: ${code}`);
  const admin = await login(adminEmail);
  const personnel = await login(personnelEmail);
  assert.equal(admin.user.role, "superadmin");
  assert.equal(personnel.user.role, "personnel");
  assert.ok(personnel.user.personnelId, "Personnel profile is not linked.");

  const vehicles = await apiRequest(
    rotaTakipApi,
    "/vehicles?status=available",
    {
      token: personnel.accessToken,
    },
  );
  const vehicle = vehicles.find((candidate) => candidate.siteId);
  assert.ok(vehicle, "No site-scoped available vehicle was found.");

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
      createdBy: admin.user.id,
    },
  });
  console.log("1/8 Work order created.");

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
  console.log("2/8 Bot-managed group and embed token created.");

  await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/claim`, {
    method: "POST",
    token: personnel.accessToken,
    body: { vehicleId: vehicle.id },
  });
  console.log("3/8 Personnel and vehicle claimed the work order.");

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
  console.log("4/8 Update triggered reapproval and blocked status changes.");

  await apiRequest(
    rotaTakipApi,
    `/work-orders/${workOrder.id}/reapproval/respond`,
    {
      method: "POST",
      token: personnel.accessToken,
      body: { approved: true },
    },
  );
  console.log("5/8 Personnel approved the changed work order.");

  for (const status of ["en_route", "on_site", "completed_pending_approval"]) {
    await apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
      method: "PATCH",
      token: personnel.accessToken,
      body: { status },
    });
  }
  await expectStatus(
    () =>
      apiRequest(rotaTakipApi, `/work-orders/${workOrder.id}/status`, {
        method: "PATCH",
        token: personnel.accessToken,
        body: { status: "completed" },
      }),
    403,
  );
  console.log("6/8 Personnel progressed the work and could not close it.");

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
        events.length === 8 &&
        events.every((item) => item.status === "completed")
      );
    },
  );
  console.log("7/8 All eight outbox events completed in order.");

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
    "Is emri guncellendi",
    "degisikliklerini onayladi",
    "accepted -> en_route",
    "en_route -> on_site",
    "on_site -> completed_pending_approval",
    "sohbet arsivlendi",
  ]) {
    assert.match(content, new RegExp(escapeRegExp(expected)));
  }
  console.log("8/8 Group roles, messages, archived embed and status verified.");
  console.log(`PASS ${code} (${initialEmbed.conversationId})`);
}

async function login(email) {
  return apiRequest(rotaTakipApi, "/auth/login", {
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
