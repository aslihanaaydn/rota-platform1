import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { ConversationStatus } from "../../conversations/conversation-status.enum";

export class SyncBotGroupDto {
  @ApiProperty({
    description: "Stable external identity used to create or find the group",
    example: "rotatakip:work-order:42",
  })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  externalRef!: string;

  @ApiProperty({ example: "TM-EF-42 | Generator fuel delivery" })
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  name!: string;

  @ApiProperty({
    description:
      "Exact desired worker/member list. Superadmins and the bot are preserved automatically.",
    example: ["4", "6"],
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  participantIds!: string[];

  @ApiPropertyOptional({
    description:
      "Exact desired group managers in addition to automatic superadmins",
    example: ["2"],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  managerIds?: string[];

  @ApiPropertyOptional({ example: "Erzurum field operation" })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  memberCanSendMessages?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  membersCanLeave?: boolean;

  @ApiPropertyOptional({ example: "RotaTakip" })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  sourceName?: string;

  @ApiPropertyOptional({ enum: ConversationStatus, default: "active" })
  @IsOptional()
  @IsEnum(ConversationStatus)
  status?: ConversationStatus;

  @ApiPropertyOptional({
    description: "Sent only when this call creates the group",
    example: "Work order opened and waiting for personnel.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  initialBotMessage?: string;
}
