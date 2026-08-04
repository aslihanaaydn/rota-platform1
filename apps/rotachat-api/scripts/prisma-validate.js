const { spawnSync } = require("node:child_process");
const path = require("node:path");

const schemaPath =
  process.env.PRISMA_SCHEMA_PATH ??
  path.resolve(
    __dirname,
    "../../../packages/database/prisma/schema.prisma",
  );

const env = {
  ...process.env,
  DATABASE_URL:
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/chat_app_demo",
};

const result = spawnSync(
  "npx",
  ["prisma", "validate", "--schema", schemaPath],
  {
    env,
    shell: process.platform === "win32",
    stdio: "inherit",
  },
);

process.exit(result.status ?? 1);
