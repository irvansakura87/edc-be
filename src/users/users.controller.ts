import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "../auth/admin.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import type { AuthenticatedRequest } from "../auth/auth.types";
import { CreateUserDto } from "./create-user.dto";
import { ResetPasswordDto } from "./reset-password.dto";
import { UpdateUserDto } from "./update-user.dto";
import { UsersService } from "./users.service";

@Controller("users")
@UseGuards(SessionAuthGuard, AdminGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAll() {
    return { data: await this.usersService.findAll() };
  }

  @Post()
  async create(@Body() input: CreateUserDto) {
    return { data: await this.usersService.create(input) };
  }

  @Patch(":id")
  async update(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: UpdateUserDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return {
      data: await this.usersService.update(id, input, request.authUser!.id),
    };
  }

  @Post(":id/reset-password")
  async resetPassword(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: ResetPasswordDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return {
      data: await this.usersService.resetPassword(
        id,
        input.password,
        request.authUser!.id,
      ),
    };
  }
}
