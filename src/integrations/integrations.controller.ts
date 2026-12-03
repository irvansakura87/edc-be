import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Patch,
  Put,
  UseGuards,
} from "@nestjs/common";
import { IntegrationProvider } from "@prisma/client";
import { AdminGuard } from "../auth/admin.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { IntegrationsService } from "./integrations.service";
import { OAuth2SsoConfigDto } from "./oauth2-sso-config.dto";
import { UpdateIntegrationDto } from "./update-integration.dto";

@Controller("integrations")
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get("login-options")
  async findLoginOptions() {
    return { data: await this.integrationsService.findLoginOptions() };
  }

  @Get()
  @UseGuards(SessionAuthGuard, AdminGuard)
  async findAll() {
    return { data: await this.integrationsService.findAll() };
  }

  @Patch(":provider")
  @UseGuards(SessionAuthGuard, AdminGuard)
  async update(
    @Param("provider", new ParseEnumPipe(IntegrationProvider))
    provider: IntegrationProvider,
    @Body() input: UpdateIntegrationDto,
  ) {
    return {
      data: await this.integrationsService.update(provider, input),
    };
  }

  @Put(":provider/sso-config")
  @UseGuards(SessionAuthGuard, AdminGuard)
  async saveSsoConfig(
    @Param("provider", new ParseEnumPipe(IntegrationProvider))
    provider: IntegrationProvider,
    @Body() input: OAuth2SsoConfigDto,
  ) {
    return {
      data: await this.integrationsService.saveOAuth2SsoConfig(provider, input),
    };
  }

  @Delete(":provider/sso-config")
  @UseGuards(SessionAuthGuard, AdminGuard)
  async deleteSsoConfig(
    @Param("provider", new ParseEnumPipe(IntegrationProvider))
    provider: IntegrationProvider,
  ) {
    return {
      data: await this.integrationsService.deleteSsoConfig(provider),
    };
  }
}
