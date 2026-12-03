import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, ProjectRole } from "@prisma/client";
import { hash } from "bcryptjs";
import { Buffer } from "node:buffer";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateUserDto } from "./create-user.dto";
import type { UpdateUserDto } from "./update-user.dto";

const userListSelect = {
  id: true,
  fullName: true,
  email: true,
  status: true,
  systemRole: true,
  createdAt: true,
  updatedAt: true,
  memberships: {
    select: {
      projectId: true,
      role: true,
      project: { select: { id: true, code: true, name: true, status: true } },
    },
    orderBy: { project: { name: "asc" as const } },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.user.findMany({
      select: userListSelect,
      orderBy: [{ status: "asc" }, { fullName: "asc" }],
    });
  }

  async create(input: CreateUserDto) {
    await this.ensureActiveProjects(input.memberships ?? []);
    this.validatePasswordLength(input.password);
    const passwordHash = await hash(input.password, 12);

    try {
      return await this.prisma.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          passwordHash,
          systemRole: input.systemRole ?? "USER",
          memberships: {
            create: (input.memberships ?? []).map((membership) => ({
              projectId: membership.projectId,
              role: membership.role,
            })),
          },
        },
        select: userListSelect,
      });
    } catch (error) {
      this.throwForUniqueEmail(error);
      throw error;
    }
  }

  async update(id: string, input: UpdateUserDto, actorId: string) {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException("Pengguna tidak ditemukan.");
    }

    const willDisableOrDemote =
      current.systemRole === "ADMIN" &&
      current.status === "ACTIVE" &&
      (input.status === "DISABLED" || input.systemRole === "USER");
    if (willDisableOrDemote) {
      if (id === actorId) {
        throw new BadRequestException(
          "Administrator tidak dapat menonaktifkan atau menurunkan role akunnya sendiri.",
        );
      }
      const activeAdmins = await this.prisma.user.count({
        where: { systemRole: "ADMIN", status: "ACTIVE" },
      });
      if (activeAdmins <= 1) {
        throw new BadRequestException(
          "Tidak dapat menonaktifkan administrator aktif terakhir.",
        );
      }
    }

    if (input.memberships) {
      await this.ensureActiveProjects(input.memberships);
    }

    try {
      const updated = await this.prisma.$transaction(async (transaction) => {
        const user = await transaction.user.update({
          where: { id },
          data: {
            ...(input.fullName !== undefined && { fullName: input.fullName }),
            ...(input.email !== undefined && { email: input.email }),
            ...(input.systemRole !== undefined && {
              systemRole: input.systemRole,
            }),
            ...(input.status !== undefined && { status: input.status }),
          },
          select: userListSelect,
        });

        if (input.memberships !== undefined) {
          const archivedMemberships =
            await transaction.projectMembership.findMany({
              where: {
                userId: id,
                project: { is: { status: "ARCHIVED" } },
              },
              select: { projectId: true, role: true },
            });
          await transaction.projectMembership.deleteMany({
            where: { userId: id },
          });
          await transaction.projectMembership.createMany({
            data: [
            ...archivedMemberships.map((membership) => ({
              ...membership,
              userId: id,
            })),
              ...input.memberships.map((membership) => ({
                userId: id,
                projectId: membership.projectId,
                role: membership.role,
              })),
            ],
          });
        }

        if (input.status === "DISABLED") {
          await transaction.authSession.deleteMany({ where: { userId: id } });
        }
        return user;
      });
      return updated;
    } catch (error) {
      this.throwForUniqueEmail(error);
      throw error;
    }
  }

  async resetPassword(id: string, password: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException(
        "Gunakan prosedur pemulihan akun untuk mengganti password sendiri.",
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException("Pengguna tidak ditemukan.");
    }

    this.validatePasswordLength(password);
    const passwordHash = await hash(password, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { passwordHash } }),
      this.prisma.authSession.deleteMany({ where: { userId: id } }),
    ]);
    return { success: true };
  }

  private async ensureActiveProjects(
    memberships: { projectId: string; role: ProjectRole }[],
  ) {
    const ids = memberships.map(({ projectId }) => projectId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException("Proyek yang sama tidak boleh didaftarkan dua kali.");
    }
    if (ids.length === 0) return;

    const activeCount = await this.prisma.project.count({
      where: { id: { in: ids }, status: "ACTIVE" },
    });
    if (activeCount !== ids.length) {
      throw new BadRequestException(
        "Semua proyek pada keanggotaan harus ada dan berstatus aktif.",
      );
    }
  }

  private throwForUniqueEmail(error: unknown): void {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictException("Email sudah digunakan.");
    }
  }

  private validatePasswordLength(password: string) {
    if (Buffer.byteLength(password, "utf8") > 72) {
      throw new BadRequestException(
        "Password tidak boleh lebih dari 72 byte.",
      );
    }
  }
}
