import assert from "node:assert/strict";

const rotaTakipApi = (
  process.env.ROTATAKIP_SMOKE_API_URL ?? "http://127.0.0.1:3100/api"
).replace(/\/$/, "");
const rotaChatApi = (
  process.env.ROTACHAT_SMOKE_API_URL ?? "http://127.0.0.1:3000/api"
).replace(/\/$/, "");
const password = process.env.ROTAPLATFORM_DEMO_PASSWORD ?? "rota1234";

const members = ["emir", "sima", "asli"];
const roles = [
  { slug: "admin", expectedTakipRole: "superadmin" },
  { slug: "bolge", expectedTakipRole: "region_manager" },
  { slug: "il", expectedTakipRole: "province_manager" },
  { slug: "saha", expectedTakipRole: "field_manager" },
  { slug: "personel", expectedTakipRole: "personnel" },
];

const accounts = members.flatMap((member) =>
  roles.map((role) => ({
    email: `${member}.${role.slug}@rota.demo`,
    expectedTakipRole: role.expectedTakipRole,
  })),
);

for (const account of accounts) {
  const takip = await login(rotaTakipApi, account.email);
  assert.equal(takip.user.email, account.email);
  assert.equal(takip.user.role, account.expectedTakipRole);
  assert.ok(takip.accessToken);
}

for (const account of accounts) {
  const chat = await login(rotaChatApi, account.email, { retryRateLimit: true });
  assert.equal(chat.user.email, account.email);
  assert.ok(chat.accessToken);
  console.log(`PASS ${account.email} (${account.expectedTakipRole})`);
}

await expectRejected(
  rotaTakipApi,
  "emir.admin@rota.demo",
  "RotaDemo123!",
  "old password",
);
await expectRejected(
  rotaTakipApi,
  "emir.superadmin@rota.demo",
  password,
  "legacy email",
);

console.log("PASS 15/15 simplified demo accounts on both applications.");

async function login(baseUrl, email, options = {}) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });
    const payload = await response.json().catch(() => null);
    if (response.ok) {
      return payload?.success === true && "data" in payload
        ? payload.data
        : payload;
    }
    if (response.status === 429 && options.retryRateLimit && attempt < 3) {
      const retrySeconds = Number(response.headers.get("retry-after") ?? "60");
      const waitMs = Math.max(1, retrySeconds) * 1_000 + 250;
      console.log(`WAIT RotaChat login rate limit (${Math.ceil(waitMs / 1_000)}s)`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }
    throw new Error(
      `${baseUrl} rejected ${email} (${response.status}): ${payload?.message ?? "unknown error"}`,
    );
  }
  throw new Error(`${baseUrl} rate limit did not reset for ${email}.`);
}

async function expectRejected(baseUrl, email, rejectedPassword, label) {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password: rejectedPassword }),
  });
  assert.equal(response.status, 401, `${label} should be rejected for ${email}`);
  console.log(`PASS rejected ${label}`);
}
