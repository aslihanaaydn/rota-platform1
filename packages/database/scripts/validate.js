const { spawnSync } = require("node:child_process");
const path = require("node:path");

const schemaPath = path.resolve(__dirname, "../prisma/schema.prisma");
const env = {
  ...process.env,
  DATABASE_URL:
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/rota_schema_validation",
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
