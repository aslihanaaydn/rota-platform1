# Database package

The existing ellO Prisma schema and migrations remain under `backend/prisma`
until the additive RotaTakip migration is designed. This directory will become
the single migration owner for both APIs before the first shared-schema change.

Do not create independent migrations from both backend applications.
