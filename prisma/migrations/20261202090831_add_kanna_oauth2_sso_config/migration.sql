-- AlterTable
ALTER TABLE "platform_integrations" ADD COLUMN     "sso_client_secret_encrypted" TEXT,
ADD COLUMN     "sso_config" JSONB;
