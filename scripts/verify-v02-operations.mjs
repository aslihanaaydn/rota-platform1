import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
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
const botSecret = process.env.BOT_WEBHOOK_SECRET;

if (!botSecret) {
  throw new Error(`BOT_WEBHOOK_SECRET is missing from ${envFile}.`);
}

const suffix = `${Date.now()}-${process.pid}`;
const qualificationCode = `V02-SMOKE-${suffix}`.toUpperCase();
const dependencyCode = `V02-DEP-${suffix}`;
const operationCode = `V02-OPS-${suffix}`;

async function run() {
  console.log(`v0.2 field operations acceptance: ${operationCode}`);
  await waitForHealth("RotaTakip", `${rotaTakipApi}/health`);
  await waitForHealth("RotaChat", `${rotaChatApi}/health`);

  const admin = await login(adminEmail);
  assert.equal(admin.user.role, "superadmin");

  const availablePersonnel = await apiRequest(
    rotaTakipApi,
    "/personnel?availabilityStatus=available",
    {
      token: admin.accessToken,
    },
  );
  const candidates = availablePersonnel.filter(
    (item) => item.role === "personnel" && item.email !== adminEmail,
  );
  assert.ok(
    candidates.length >= 2,
    "At least two available demo personnel are required.",
  );

  const sourceProfile =
    candidates.find((item) => item.globalScope) ?? candidates[0];
  const targetProfile =
    candidates.find(
      (item) => item.id !== sourceProfile.id && item.globalScope,
    ) ?? candidates.find((item) => item.id !== sourceProfile.id);
  assert.ok(
    targetProfile,
    "A second available demo personnel profile was not found.",
  );

  const source = await login(sourceProfile.email);
  const target = await login(targetProfile.email);
  assert.equal(source.user.personnelId, sourceProfile.id);
  assert.equal(target.user.personnelId, targetProfile.id);
  console.log("1/10 Shared identities and two available personnel verified.");

  const site = await resolveSite(admin.accessToken, sourceProfile);
  const baseInput = {
    operator: "turkcell_mobile",
    workType: "site_inspection",
    region: site.region,
    province: site.province,
    siteId: site.id,
    address: site.address ?? "Automated v0.2 acceptance fixture",
    latitude: site.latitude ?? 41.0082,
    longitude: site.longitude ?? 28.9784,
    requiredPersonnelCount: 1,
    vehicleRequired: false,
    candidatePersonnelIds: [sourceProfile.id],
    createdBy: admin.user.id,
  };

  const dependency = await apiRequest(rotaTakipApi, "/work-orders", {
    method: "POST",
    token: admin.accessToken,
    body: {
      ...baseInput,
      code: dependencyCode,
      title: "v0.2 dependency fixture",
      description: "Must be completed before the field operation starts.",
      mapPinCode: `${dependencyCode}-PIN`,
    },
  });

  const operationInput = {
    ...baseInput,
    code: operationCode,
    title: "v0.2 field operations acceptance",
    description:
      "Automated qualification, safety, material and handover verification.",
    mapPinCode: `${operationCode}-PIN`,
    dependencyIds: [dependency.id],
    customerApprovalRequired: true,
    qualificationRequirements: [
      { code: qualificationCode, title: "v0.2 smoke qualification" },
    ],
    materials: [{ name: "Test cable", unit: "metre", plannedAmount: 10 }],
    checklistItems: [
      {
        title: "Pre-start safety confirmation",
        required: true,
        stage: "pre_start_safety",
      },
    ],
  };
  await expectStatus(
    () =>
      apiRequest(rotaTakipApi, "/work-orders", {
        method: "POST",
        token: admin.accessToken,
        body: operationInput,
      }),
    403,
    "unqualified candidate assignment",
  );
  await grantQualification(sourceProfile.id, admin.accessToken);
  const operation = await apiRequest(rotaTakipApi, "/work-orders", {
    method: "POST",
    token: admin.accessToken,
    body: operationInput,
  });
  await Promise.all([
    waitForWorkOrderChat(dependency.id, admin.accessToken),
    waitForWorkOrderChat(operation.id, admin.accessToken),
  ]);
  console.log("2/10 Dependency and protected field work order created.");

  await expectStatus(
    () => claim(operation.id, source.accessToken),
    409,
    "incomplete dependency",
  );
  console.log("3/10 Incomplete dependency blocked the main work order.");

  await claim(dependency.id, source.accessToken);
  await progressToCompletionRequest(dependency.id, source.accessToken);
  await closeWorkOrder(dependency.id, admin.accessToken);
  console.log("4/10 Dependency completed through the real lifecycle.");

  await claim(operation.id, source.accessToken);
  console.log(
    "5/10 Unqualified assignment was rejected, then verified qualification allowed claim.",
  );

  let current = await apiRequest(rotaTakipApi, `/work-orders/${operation.id}`, {
    token: source.accessToken,
  });
  assert.equal(current.materials.length, 1);
  await apiRequest(
    rotaTakipApi,
    `/work-orders/${operation.id}/materials/${current.materials[0].id}`,
    {
      method: "PATCH",
      token: source.accessToken,
      body: { usedAmount: 7, shortageNote: "Three metres returned to stock." },
    },
  );
  current = await apiRequest(rotaTakipApi, `/work-orders/${operation.id}`, {
    token: source.accessToken,
  });
  assert.equal(Number(current.materials[0].usedAmount), 7);
  console.log("6/10 Material consumption persisted.");

  await apiRequest(rotaTakipApi, `/work-orders/${operation.id}/status`, {
    method: "PATCH",
    token: source.accessToken,
    body: { status: "en_route" },
  });
  await expectStatus(
    () =>
      apiRequest(rotaTakipApi, `/work-orders/${operation.id}/status`, {
        method: "PATCH",
        token: source.accessToken,
        body: { status: "on_site" },
      }),
    409,
    "pre-start safety gate",
  );
  await apiRequest(
    rotaTakipApi,
    `/work-orders/${operation.id}/checklist/${current.checklistItems[0].id}`,
    {
      method: "PATCH",
      token: source.accessToken,
      body: { completed: true },
    },
  );
  await apiRequest(rotaTakipApi, `/work-orders/${operation.id}/status`, {
    method: "PATCH",
    token: source.accessToken,
    body: { status: "on_site" },
  });
  console.log(
    "7/10 Safety gate blocked site entry until checklist completion.",
  );

  await grantQualification(targetProfile.id, admin.accessToken);
  current = await apiRequest(
    rotaTakipApi,
    `/work-orders/${operation.id}/handovers`,
    {
      method: "POST",
      token: source.accessToken,
      body: {
        toPersonnelId: targetProfile.id,
        reason: "Automated shift handover acceptance",
      },
    },
  );
  const handover = current.handovers.find(
    (item) =>
      item.fromPersonnelId === sourceProfile.id &&
      item.toPersonnelId === targetProfile.id &&
      item.status === "pending",
  );
  assert.ok(handover, "Pending handover was not returned by the API.");
  await apiRequest(
    rotaTakipApi,
    `/work-orders/${operation.id}/handovers/${handover.id}`,
    { method: "PATCH", token: admin.accessToken, body: { approved: true } },
  );
  current = await apiRequest(rotaTakipApi, `/work-orders/${operation.id}`, {
    token: target.accessToken,
  });
  assert.deepEqual(current.activePersonnelIds, [targetProfile.id]);
  console.log("8/10 Qualified personnel handover was approved and persisted.");

  await uploadCompletionReport(operation.id, target.accessToken);
  await expectStatus(
    () =>
      apiRequest(rotaTakipApi, `/work-orders/${operation.id}/status`, {
        method: "PATCH",
        token: target.accessToken,
        body: { status: "completed_pending_approval" },
      }),
    409,
    "customer approval gate",
  );
  await uploadCustomerApproval(operation.id, target.accessToken);
  await apiRequest(rotaTakipApi, `/work-orders/${operation.id}/status`, {
    method: "PATCH",
    token: target.accessToken,
    body: { status: "completed_pending_approval" },
  });
  await closeWorkOrder(operation.id, admin.accessToken);

  const embed = await apiRequest(
    rotaTakipApi,
    `/work-orders/${operation.id}/chat/embed`,
    { token: admin.accessToken },
  );
  await waitFor(
    "archived RotaChat group",
    () =>
      apiRequest(rotaChatApi, `/bot/groups/${embed.conversationId}`, {
        headers: { "x-bot-secret": botSecret },
      }),
    (group) => group.status === "archived",
  );
  console.log(
    "9/10 Customer proof allowed closure and archived the RotaChat group.",
  );

  restartApiContainers();
  await waitForHealth(
    "RotaTakip after restart",
    `${rotaTakipApi}/health`,
    60_000,
  );
  await waitForHealth(
    "RotaChat after restart",
    `${rotaChatApi}/health`,
    60_000,
  );
  const restartedAdmin = await login(adminEmail);
  const persisted = await apiRequest(
    rotaTakipApi,
    `/work-orders/${operation.id}`,
    { token: restartedAdmin.accessToken },
  );
  assert.equal(persisted.status, "completed");
  assert.equal(Number(persisted.materials[0].usedAmount), 7);
  assert.equal(persisted.customerApprovalName, "Automated site customer");
  const persistedGroup = await apiRequest(
    rotaChatApi,
    `/bot/groups/${embed.conversationId}`,
    { headers: { "x-bot-secret": botSecret } },
  );
  assert.equal(persistedGroup.status, "archived");
  console.log(
    "10/10 Work, material, customer proof and archived chat survived API restarts.",
  );
  console.log(`PASS ${operationCode} (${embed.conversationId})`);
}

async function resolveSite(token, profile) {
  const sites = await apiRequest(rotaTakipApi, "/sites", { token });
  const exact = sites.find((item) => item.id === profile.siteId);
  if (exact) return exact;
  const scoped = sites.find(
    (item) =>
      item.region === profile.region &&
      (!profile.province || item.province === profile.province),
  );
  assert.ok(scoped, `No site was found for ${profile.email}.`);
  return scoped;
}

async function waitForWorkOrderChat(workOrderId, token) {
  return waitFor(
    `RotaChat group for ${workOrderId}`,
    () =>
      apiRequest(rotaTakipApi, `/work-orders/${workOrderId}/chat/embed`, {
        token,
        allowedStatuses: [409],
      }),
    (result) => result.status !== 409,
  );
}

async function grantQualification(personnelId, token) {
  return apiRequest(rotaTakipApi, `/personnel/${personnelId}/qualifications`, {
    method: "POST",
    token,
    body: {
      code: qualificationCode,
      title: "v0.2 smoke qualification",
      verified: true,
    },
  });
}

async function claim(workOrderId, token) {
  return apiRequest(rotaTakipApi, `/work-orders/${workOrderId}/claim`, {
    method: "POST",
    token,
    body: {},
  });
}

async function progressToCompletionRequest(workOrderId, token) {
  for (const status of ["en_route", "on_site"]) {
    await apiRequest(rotaTakipApi, `/work-orders/${workOrderId}/status`, {
      method: "PATCH",
      token,
      body: { status },
    });
  }
  await uploadCompletionReport(workOrderId, token);
  await apiRequest(rotaTakipApi, `/work-orders/${workOrderId}/status`, {
    method: "PATCH",
    token,
    body: { status: "completed_pending_approval" },
  });
}

async function closeWorkOrder(workOrderId, token) {
  return apiRequest(rotaTakipApi, `/work-orders/${workOrderId}/status`, {
    method: "PATCH",
    token,
    body: { status: "completed" },
  });
}

async function uploadCustomerApproval(workOrderId, token) {
  const form = new FormData();
  form.set("kind", "customer_signature");
  form.set("title", "Automated customer approval");
  form.set("approvalName", "Automated site customer");
  form.set(
    "file",
    new Blob(["v0.2 automated customer approval"], { type: "image/png" }),
    "customer-approval.png",
  );
  const response = await fetch(
    `${rotaTakipApi}/work-orders/${workOrderId}/artifacts`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      body: form,
    },
  );
  return parseResponse(response);
}

async function uploadCompletionReport(workOrderId, token) {
  const form = new FormData();
  form.set("kind", "completion_report");
  form.set("title", "Automated completion report");
  form.set(
    "file",
    new Blob(["v0.2 automated completion report"], {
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
  return parseResponse(response);
}

function restartApiContainers() {
  const result = spawnSync(
    process.platform === "win32" ? "docker.exe" : "docker",
    [
      "compose",
      "--env-file",
      envFile,
      "restart",
      "rotatakip-api",
      "rotachat-api",
    ],
    { cwd: resolve("."), encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(
      `Could not restart API containers: ${(result.stderr || result.stdout).trim()}`,
    );
  }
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
  if (options.allowedStatuses?.includes(response.status)) {
    return { status: response.status, body: await readBody(response) };
  }
  return parseResponse(response);
}

async function parseResponse(response) {
  const parsed = await readBody(response);
  if (!response.ok) throw new HttpError(response.status, parsed);
  return parsed?.success === true && "data" in parsed ? parsed.data : parsed;
}

async function readBody(response) {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function expectStatus(operation, expectedStatus, label) {
  try {
    await operation();
  } catch (error) {
    if (error instanceof HttpError && error.status === expectedStatus) return;
    throw error;
  }
  throw new Error(
    `${label} should return HTTP ${expectedStatus}, but succeeded.`,
  );
}

async function waitForHealth(label, url, timeoutMs = 30_000) {
  return waitFor(
    label,
    async () => {
      const response = await fetch(url);
      return { ok: response.ok };
    },
    (result) => result.ok,
    timeoutMs,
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

class HttpError extends Error {
  constructor(status, body) {
    const message = Array.isArray(body?.message)
      ? body.message.join(", ")
      : (body?.message ?? body ?? `HTTP ${status}`);
    super(String(message));
    this.status = status;
  }
}

await run();
