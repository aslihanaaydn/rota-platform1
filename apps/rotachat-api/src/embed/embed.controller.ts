import {
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Query,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { FindMessagesQueryDto } from "../conversations/dto/find-messages-query.dto";
import { EmbedService } from "./embed.service";

@ApiTags("embed")
@Controller("embed")
export class EmbedController {
  constructor(private readonly embedService: EmbedService) {}

  @Get("conversations/:conversationId")
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ApiOperation({ summary: "Read an automation conversation in an iframe" })
  @ApiParam({ name: "conversationId", format: "uuid" })
  @ApiHeader({
    name: "Authorization",
    description: "Short-lived token formatted as: Embed <token>",
  })
  @ApiUnauthorizedResponse({ description: "Embed token is invalid or expired" })
  readConversation(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
    @Headers("authorization") authorization: string | undefined,
    @Query() query: FindMessagesQueryDto,
  ) {
    const token = this.extractToken(authorization);
    return this.embedService.readConversation(conversationId, token, query);
  }

  private extractToken(authorization: string | undefined) {
    const [scheme, token, extra] = authorization?.trim().split(/\s+/) ?? [];

    if (scheme?.toLowerCase() !== "embed" || !token || extra) {
      throw new UnauthorizedException("Embed authorization is required");
    }

    return token;
  }
}
