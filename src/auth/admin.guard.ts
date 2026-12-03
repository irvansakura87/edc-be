import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { AuthenticatedRequest } from "./auth.types";

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.authUser) {
      throw new UnauthorizedException("Silakan masuk terlebih dahulu.");
    }
    if (request.authUser.systemRole !== "ADMIN") {
      throw new ForbiddenException("Akses hanya untuk administrator.");
    }
    return true;
  }
}
