import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { AuthService, SESSION_COOKIE_NAME } from "./auth.service";
import { LoginDto } from "./login.dto";
import { SessionAuthGuard } from "./session-auth.guard";
import type { AuthenticatedRequest } from "./auth.types";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  async login(
    @Body() credentials: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, user } = await this.authService.login(credentials);
    response.cookie(
      SESSION_COOKIE_NAME,
      token,
      this.authService.cookieOptions(),
    );
    return { data: user };
  }

  @Post("logout")
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(request.cookies?.[SESSION_COOKIE_NAME]);
    const { httpOnly, secure, sameSite, path } =
      this.authService.cookieOptions();
    response.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly,
      secure,
      sameSite,
      path,
    });
    return { data: { success: true } };
  }

  @Get("me")
  @UseGuards(SessionAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return { data: request.authUser };
  }
}
