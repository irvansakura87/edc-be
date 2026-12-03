import { IsBoolean } from "class-validator";

export class UpdateIntegrationDto {
  @IsBoolean()
  enabled!: boolean;
}
