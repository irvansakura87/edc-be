import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { IntegrationProvider, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { encryptIntegrationSecret } from "./integration-secret-crypto";
import type { OAuth2SsoConfigDto } from "./oauth2-sso-config.dto";
import type { UpdateIntegrationDto } from "./update-integration.dto";

type OAuth2SsoConfig = Omit<OAuth2SsoConfigDto, "clientSecret"> & {
  protocol: "OAUTH2";
};

type IntegrationRecord = {
  provider: IntegrationProvider;
  displayName: string;
  enabled: boolean;
  ssoConfigured: boolean;
  ssoConfig: Prisma.JsonValue | null;
  ssoClientSecretEncrypted: string | null;
  updatedAt: Date;
};

export const initialIntegrations = [
  { provider: IntegrationProvider.KANNA, displayName: "KANNA" },
  { provider: IntegrationProvider.FIELDWIRE, displayName: "Fieldwire" },
  { provider: IntegrationProvider.MANPRO, displayName: "MANPRO" },
  { provider: IntegrationProvider.PROCORE, displayName: "Procore" },
];

const integrationSelect = {
  provider: true,
  displayName: true,
  enabled: true,
  ssoConfigured: true,
  ssoConfig: true,
  ssoClientSecretEncrypted: true,
  updatedAt: true,
} satisfies Prisma.PlatformIntegrationSelect;

// Keep providers hidden until their real callback and identity flow exist.
const providersWithImplementedSsoFlow: IntegrationProvider[] = [];

@Injectable()
export class IntegrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async findAll() {
    const integrations = await this.prisma.platformIntegration.findMany({
      select: integrationSelect,
      orderBy: { displayName: "asc" },
    });
    return integrations.map((integration) => this.toAdminView(integration));
  }

  async findLoginOptions() {
    const enabledIntegrations = await this.prisma.platformIntegration.findMany({
      where: {
        enabled: true,
      },
      select: { provider: true, displayName: true, ssoConfigured: true },
      orderBy: { displayName: "asc" },
    });
    return enabledIntegrations.map((integration) => ({
      provider: integration.provider,
      displayName: integration.displayName,
      ssoConfigured:
        integration.ssoConfigured &&
        providersWithImplementedSsoFlow.includes(integration.provider),
    }));
  }

  async update(provider: IntegrationProvider, input: UpdateIntegrationDto) {
    const integration = await this.prisma.platformIntegration.update({
      where: { provider },
      data: { enabled: input.enabled },
      select: integrationSelect,
    });
    return this.toAdminView(integration);
  }

  async saveOAuth2SsoConfig(
    provider: IntegrationProvider,
    input: OAuth2SsoConfigDto,
  ) {
    this.assertKannaOAuth2Provider(provider);
    const existing = await this.findIntegration(provider);
    const encryptedClientSecret =
      input.clientSecret && input.clientSecret.length > 0
        ? encryptIntegrationSecret(
            input.clientSecret,
            this.config.get<string>("INTEGRATION_ENCRYPTION_KEY"),
          )
        : existing.ssoClientSecretEncrypted;

    if (!encryptedClientSecret) {
      throw new BadRequestException(
        "Client Secret wajib diisi saat menyimpan konfigurasi SSO pertama kali.",
      );
    }

    const saved = await this.prisma.platformIntegration.update({
      where: { provider },
      data: {
        ssoConfig: {
          protocol: "OAUTH2",
          authorizationUrl: input.authorizationUrl,
          tokenUrl: input.tokenUrl,
          userInfoUrl: input.userInfoUrl,
          clientId: input.clientId,
          scopes: input.scopes,
          emailClaim: input.emailClaim,
          emailVerifiedClaim: input.emailVerifiedClaim,
          nameClaim: input.nameClaim,
        } satisfies Prisma.InputJsonObject,
        ssoClientSecretEncrypted: encryptedClientSecret,
        ssoConfigured: false,
      },
      select: integrationSelect,
    });
    return this.toAdminView(saved);
  }

  async deleteSsoConfig(provider: IntegrationProvider) {
    this.assertKannaOAuth2Provider(provider);
    const existing = await this.findIntegration(provider);
    if (!existing.ssoConfig && !existing.ssoClientSecretEncrypted) {
      throw new NotFoundException("Konfigurasi SSO belum disimpan.");
    }

    const updated = await this.prisma.platformIntegration.update({
      where: { provider },
      data: {
        ssoConfig: Prisma.DbNull,
        ssoClientSecretEncrypted: null,
        ssoConfigured: false,
      },
      select: integrationSelect,
    });
    return this.toAdminView(updated);
  }

  private async findIntegration(provider: IntegrationProvider) {
    const integration = await this.prisma.platformIntegration.findUnique({
      where: { provider },
      select: integrationSelect,
    });
    if (!integration) {
      throw new NotFoundException("Konfigurasi integrasi tidak ditemukan.");
    }
    return integration;
  }

  private assertKannaOAuth2Provider(provider: IntegrationProvider) {
    if (provider !== IntegrationProvider.KANNA) {
      throw new BadRequestException(
        "Konfigurasi SSO OAuth2 contoh saat ini hanya tersedia untuk KANNA.",
      );
    }
  }

  private toAdminView(integration: IntegrationRecord) {
    return {
      provider: integration.provider,
      displayName: integration.displayName,
      enabled: integration.enabled,
      ssoConfigured:
        integration.ssoConfigured &&
        providersWithImplementedSsoFlow.includes(integration.provider),
      ssoConfig: this.parseOAuth2Config(integration.ssoConfig),
      hasSsoClientSecret: Boolean(integration.ssoClientSecretEncrypted),
      updatedAt: integration.updatedAt,
    };
  }

  private parseOAuth2Config(
    value: Prisma.JsonValue | null,
  ): OAuth2SsoConfig | null {
    if (value === null) return null;
    if (typeof value !== "object" || Array.isArray(value)) {
      throw new InternalServerErrorException(
        "Stored SSO configuration has an invalid format.",
      );
    }

    const config = value as Prisma.JsonObject;
    const stringFields = [
      "authorizationUrl",
      "tokenUrl",
      "userInfoUrl",
      "clientId",
      "emailClaim",
      "emailVerifiedClaim",
      "nameClaim",
    ] as const;
    if (
      config.protocol !== "OAUTH2" ||
      stringFields.some((field) => typeof config[field] !== "string") ||
      !Array.isArray(config.scopes) ||
      config.scopes.some((scope) => typeof scope !== "string")
    ) {
      throw new InternalServerErrorException(
        "Stored SSO configuration has an invalid format.",
      );
    }

    return {
      protocol: "OAUTH2",
      authorizationUrl: config.authorizationUrl as string,
      tokenUrl: config.tokenUrl as string,
      userInfoUrl: config.userInfoUrl as string,
      clientId: config.clientId as string,
      scopes: config.scopes as string[],
      emailClaim: config.emailClaim as string,
      emailVerifiedClaim: config.emailVerifiedClaim as string,
      nameClaim: config.nameClaim as string,
    };
  }
}
