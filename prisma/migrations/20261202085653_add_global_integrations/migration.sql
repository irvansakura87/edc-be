-- CreateEnum
CREATE TYPE "IntegrationProvider" AS ENUM ('KANNA', 'FIELDWIRE', 'MANPRO', 'PROCORE');

-- CreateTable
CREATE TABLE "platform_integrations" (
    "provider" "IntegrationProvider" NOT NULL,
    "display_name" VARCHAR(80) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "sso_configured" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_integrations_pkey" PRIMARY KEY ("provider")
);
