import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { AuthService, SESSION_COOKIE_NAME } from "./auth.service";
import type { AuthenticatedRequest } from "./auth.types";

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.[SESSION_COOKIE_NAME];
    if (!token) {
      throw new UnauthorizedException("Silakan masuk terlebih dahulu.");
    }

    const user = await this.authService.findUserForToken(token);
    if (!user) {
      throw new UnauthorizedException("Sesi berakhir. Silakan masuk kembali.");
    }

    request.authUser = user;
    return true;
  }
}
