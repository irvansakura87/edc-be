import type { Request } from "express";
import type { ProjectRole, SystemRole, UserStatus } from "@prisma/client";

export type AuthenticatedUser = {
  id: string;
  fullName: string;
  email: string;
  systemRole: SystemRole;
  status: UserStatus;
  memberships: {
    projectId: string;
    role: ProjectRole;
    project: {
      id: string;
      code: string;
      name: string;
    };
  }[];
};

export type AuthenticatedRequest = Request & {
  authUser?: AuthenticatedUser;
  cookies?: Record<string, string>;
};
