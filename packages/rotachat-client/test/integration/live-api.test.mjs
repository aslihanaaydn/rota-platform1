import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import { join } from "node:path";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { RotaChatClient } from "../../dist/index.js";

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const apiDirectory = join(repoRoot, "apps", "rotachat-api");
const apiEntryPoint = join(apiDirectory, "dist", "main.js");
const botSecret = "live-contract-bot-secret-with-at-least-32-characters";

test("uses the real RotaChat API for a complete work-order lifecycle", async () => {
  const port = await findAvailablePort();
  const apiBaseUrl = `http://127.0.0.1:${port}/api`;
  const output = [];
  const apiProcess = spawn(process.execPath, [apiEntryPoint], {
    cwd: apiDirectory,
    env: {
      ...process.env,
      NODE_ENV: "development",
      PORT: String(port),
      API_PREFIX: "api",
      CORS_ORIGIN: "http://127.0.0.1:5174",
      SWAGGER_ENABLED: "false",
      DATABASE_URL: "",
      JWT_SECRET: "live-contract-jwt-secret-with-at-least-32-characters",
      BOT_WEBHOOK_SECRET: botSecret,
      DEMO_USERS_ENABLED: "true",
      DEV_ROUTES_ENABLED: "false",
      SERVE_DEMO_UI: "false",
      RATE_LIMIT_MAX: "10000",
      SOCKET_RATE_LIMIT_MAX: "10000",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  collectOutput(apiProcess.stdout, output);
  collectOutput(apiProcess.stderr, output);

  try {
    await waitForHealth(apiBaseUrl, apiProcess, output);

    const client = new RotaChatClient({
      apiBaseUrl,
      webBaseUrl: "https://rotachat.example",
      botSecret,
    });
    const workOrderId = randomUUID();
    const initialSync = await client.syncWorkOrderGroup({
      workOrderId,
      workOrderCode: "TM-EF-9001",
      title: "Live contract test",
      participantIds: ["2"],
      managerIds: ["1"],
      description: "Temporary in-memory integration test",
      initialBotMessage: "Work order created by the contract test.",
    });
    const group = initialSync.conversation;

    assert.equal(initialSync.created, true);
    assert.equal(group.isBotManaged, true);
    assert.equal(group.externalRef, `rotatakip:work-order:${workOrderId}`);
    assert.equal(group.status, "active");

    const repeatedInitialSync = await client.syncWorkOrderGroup({
      workOrderId,
      workOrderCode: "TM-EF-9001",
      title: "Live contract test",
      participantIds: ["2"],
      managerIds: ["1"],
      description: "Temporary in-memory integration test",
    });
    assert.deepEqual(repeatedInitialSync.addedParticipantIds, []);
    assert.deepEqual(repeatedInitialSync.removedParticipantIds, []);
    assert.deepEqual(repeatedInitialSync.roleUpdatedParticipantIds, []);
    assert.deepEqual(repeatedInitialSync.updatedFields, []);

    const personnelSync = await client.syncWorkOrderGroup({
      workOrderId,
      workOrderCode: "TM-EF-9001",
      title: "Live contract test updated",
      participantIds: ["2", "4"],
      managerIds: ["1", "4"],
      description: "Temporary in-memory integration test",
    });
    assert.equal(personnelSync.created, false);
    assert.ok(personnelSync.addedParticipantIds.length >= 1);
    assert.ok(personnelSync.updatedFields.includes("name"));
    assert.ok(
      personnelSync.conversation.participants.some(
        (participant) => participant.role === "manager",
      ),
    );

    const statusMessageId = randomUUID();
    const statusMessage = await client.sendMessage(group.id, {
      content: "Work status changed: Accepted -> En route",
      clientMessageId: statusMessageId,
    });
    assert.equal(statusMessage.clientMessageId, statusMessageId);

    const embed = await client.createEmbedUrl(group.id, "2", 60);
    assert.equal(embed.conversationId, group.id);
    assert.equal(embed.tokenType, "Embed");
    assert.match(
      embed.url,
      new RegExp(
        `^https://rotachat\\.example/embed/conversations/${group.id}#token=`,
      ),
    );

    const completionEventId = randomUUID();
    await client.sendMessage(group.id, {
      content: "Work order completed by the live contract test.",
      clientMessageId: completionEventId,
    });
    const completed = await client.syncWorkOrderGroup({
      workOrderId,
      workOrderCode: "TM-EF-9001",
      title: "Live contract test updated",
      participantIds: ["2", "4"],
      managerIds: ["1", "4"],
      description: "Temporary in-memory integration test",
      status: "archived",
    });
    assert.equal(completed.conversation.status, "archived");
    assert.deepEqual(completed.updatedFields, ["status"]);

    const retried = await client.syncWorkOrderGroup({
      workOrderId,
      workOrderCode: "TM-EF-9001",
      title: "Live contract test updated",
      participantIds: ["2", "4"],
      managerIds: ["1", "4"],
      description: "Temporary in-memory integration test",
      status: "archived",
    });
    assert.deepEqual(retried.addedParticipantIds, []);
    assert.deepEqual(retried.removedParticipantIds, []);
    assert.deepEqual(retried.roleUpdatedParticipantIds, []);
    assert.deepEqual(retried.updatedFields, []);
  } finally {
    await stopProcess(apiProcess);
  }
});

function collectOutput(stream, output) {
  stream?.on("data", (chunk) => output.push(chunk.toString("utf8")));
}

async function waitForHealth(apiBaseUrl, apiProcess, output) {
  const deadline = Date.now() + 30_000;

  while (Date.now() < deadline) {
    if (apiProcess.exitCode !== null) {
      throw new Error(
        `RotaChat API exited with code ${apiProcess.exitCode}.\n${output.join("")}`,
      );
    }

    try {
      const response = await fetch(`${apiBaseUrl}/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // The server is still starting.
    }
    await delay(200);
  }

  throw new Error(`Timed out waiting for RotaChat API.\n${output.join("")}`);
}

function findAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : null;
      server.close((error) => {
        if (error) {
          reject(error);
        } else if (port === null) {
          reject(new Error("Could not allocate a test port"));
        } else {
          resolve(port);
        }
      });
    });
  });
}

async function stopProcess(child) {
  if (child.exitCode !== null) {
    return;
  }
  child.kill();
  if (!(await waitForExit(child, 5_000))) {
    child.kill("SIGKILL");
    await waitForExit(child, 5_000);
  }
}

function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      child.off("exit", handleExit);
      resolve(false);
    }, timeoutMs);
    const handleExit = () => {
      clearTimeout(timeout);
      resolve(true);
    };
    child.once("exit", handleExit);
  });
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
