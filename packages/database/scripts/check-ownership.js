const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "../../..");
const appsDirectory = path.join(repoRoot, "apps");
const centralPrismaDirectory = path.join(
  repoRoot,
  "packages",
  "database",
  "prisma",
);
const violations = [];

for (const appName of fs.readdirSync(appsDirectory)) {
  const prismaDirectory = path.join(appsDirectory, appName, "prisma");
  if (fs.existsSync(prismaDirectory)) {
    violations.push(path.relative(repoRoot, prismaDirectory));
  }
}

const schemaPath = path.join(centralPrismaDirectory, "schema.prisma");
const migrationsDirectory = path.join(centralPrismaDirectory, "migrations");
if (!fs.existsSync(schemaPath)) {
  violations.push("packages/database/prisma/schema.prisma is missing");
}
if (!fs.existsSync(migrationsDirectory)) {
  violations.push("packages/database/prisma/migrations is missing");
}

if (violations.length > 0) {
  console.error("Prisma ownership check failed:");
  for (const violation of violations) {
    console.error(`- ${violation}`);
  }
  console.error(
    "Schema and migrations must be owned only by packages/database/prisma.",
  );
  process.exit(1);
}

const migrationCount = fs
  .readdirSync(migrationsDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).length;
console.log(
  `Prisma ownership check passed: one central schema, ${migrationCount} migrations.`,
);
