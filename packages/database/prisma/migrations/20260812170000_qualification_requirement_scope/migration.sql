CREATE TYPE "RotaQualificationRequirementScope" AS ENUM ('every_member', 'at_least_one');

ALTER TABLE "rota_work_order_qualification_requirements"
ADD COLUMN "scope" "RotaQualificationRequirementScope" NOT NULL DEFAULT 'every_member';
