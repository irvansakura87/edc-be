import {
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "@prisma/client";
import { compare } from "bcryptjs";
import { Buffer } from "node:buffer";
import { createHash, randomBytes } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "./auth.types";
import type { LoginDto } from "./login.dto";

export const SESSION_COOKIE_NAME = "edc_session";
export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

const userWithMemberships = {
  id: true,
  fullName: true,
  email: true,
  status: true,
  systemRole: true,
  memberships: {
    where: { project: { status: "ACTIVE" as const } },
    select: {
      projectId: true,
      role: true,
      project: { select: { id: true, code: true, name: true } },
    },
    orderBy: { project: { name: "asc" as const } },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  cookieOptions() {
    return {
      httpOnly: true,
      secure: this.config.get<string>("NODE_ENV") === "production",
      sameSite: "lax" as const,
      path: "/api/v1",
      maxAge: SESSION_DURATION_MS,
    };
  }

  async login(credentials: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: credentials.email },
    });

    if (
      !user ||
      user.status !== "ACTIVE" ||
      Buffer.byteLength(credentials.password, "utf8") > 72 ||
      !(await compare(credentials.password, user.passwordHash))
    ) {
      throw new UnauthorizedException("Email atau password tidak valid.");
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    await this.prisma.$transaction([
      this.prisma.authSession.deleteMany({
        where: { userId: user.id, expiresAt: { lt: new Date() } },
      }),
      this.prisma.authSession.create({
        data: { userId: user.id, tokenHash, expiresAt },
      }),
    ]);

    return {
      token,
      user: await this.findPublicUser(user.id),
    };
  }

  async findUserForToken(token: string): Promise<AuthenticatedUser | null> {
    const session = await this.prisma.authSession.findUnique({
      where: { tokenHash: this.hashToken(token) },
      include: {
        user: {
          select: userWithMemberships,
        },
      },
    });

    if (
      !session ||
      session.expiresAt <= new Date() ||
      session.user.status !== "ACTIVE"
    ) {
      if (session) {
        await this.prisma.authSession.delete({ where: { id: session.id } });
      }
      return null;
    }

    return session.user;
  }

  async logout(token?: string) {
    if (token) {
      await this.prisma.authSession.deleteMany({
        where: { tokenHash: this.hashToken(token) },
      });
    }
  }

  async findPublicUser(id: string): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userWithMemberships,
    });

    if (!user) {
      throw new UnauthorizedException("Sesi pengguna tidak valid.");
    }
    return user;
  }

  private hashToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }
}
