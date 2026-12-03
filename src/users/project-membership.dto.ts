import { ProjectRole } from "@prisma/client";
import { IsEnum, IsUUID } from "class-validator";

export class ProjectMembershipDto {
  @IsUUID()
  projectId!: string;

  @IsEnum(ProjectRole)
  role!: ProjectRole;
}
