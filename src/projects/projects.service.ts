import { Injectable } from "@nestjs/common";
import type { AuthenticatedUser } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(user: AuthenticatedUser) {
    return this.prisma.project.findMany({
      where: {
        status: "ACTIVE",
        ...(user.systemRole === "ADMIN"
          ? {}
          : { memberships: { some: { userId: user.id } } }),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
      },
    });
  }

  findOne(id: string, user: AuthenticatedUser) {
    return this.prisma.project.findUnique({
      where: {
        id,
        status: "ACTIVE",
        ...(user.systemRole === "ADMIN"
          ? {}
          : { memberships: { some: { userId: user.id } } }),
      },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
      },
    });
  }
}
