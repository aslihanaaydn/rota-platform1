import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class CreateEmbedTokenDto {
  @ApiProperty({
    description: "User UUID or built-in automation ID",
    example: "4",
  })
  @IsString()
  userId!: string;

  @ApiPropertyOptional({
    description: "Token lifetime in seconds",
    default: 300,
    minimum: 60,
    maximum: 900,
  })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(900)
  ttlSeconds?: number = 300;
}
