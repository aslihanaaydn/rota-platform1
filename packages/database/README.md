# Database package

The existing RotaChat Prisma schema and migrations remain under
`apps/rotachat-api/prisma`
until the additive RotaTakip migration is designed. This directory will become
the single migration owner for both APIs before the first shared-schema change.

Do not create independent migrations from both backend applications.
