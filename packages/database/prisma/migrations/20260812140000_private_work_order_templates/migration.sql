DROP INDEX IF EXISTS "rota_work_order_templates_name_key";

CREATE UNIQUE INDEX "rota_work_order_templates_createdById_name_key"
ON "rota_work_order_templates"("createdById", "name");
