import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from "@nestjs/common";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import type { AuthenticatedRequest } from "../auth/auth.types";
import { ProjectsService } from "./projects.service";

@Controller("projects")
@UseGuards(SessionAuthGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  async findAll(@Req() request: AuthenticatedRequest) {
    return { data: await this.projectsService.findAll(request.authUser!) };
  }

  @Get(":id")
  async findOne(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.findOne(
      id,
      request.authUser!,
    );
    if (!project) {
      throw new NotFoundException("Project not found");
    }

    return { data: project };
  }
}
