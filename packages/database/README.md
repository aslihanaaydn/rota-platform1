# Database package

This package is the single Prisma schema and migration owner for RotaChat and
RotaTakip. Both APIs connect to the same PostgreSQL database; this package does
not create a second database.

The original RotaChat migration directories were moved here without changing
their names or SQL contents. Existing PostgreSQL data and the
`_prisma_migrations` history remain compatible.

Run commands from the repository root:

```powershell
npm run database:validate
npm run database:generate
npm run database:migrate:status
npm run database:migrate:deploy
```

Create future migrations only through this package:

```powershell
npm --workspace @rota/database run prisma:migrate:dev -- --name <migration-name>
```

Never create independent migration folders inside either backend application.
Applied migration SQL must not be edited; corrections use a new forward-only
migration.
