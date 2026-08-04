import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConversationsService } from "../conversations/conversations.service";
import { FindMessagesQueryDto } from "../conversations/dto/find-messages-query.dto";
import { UsersService } from "../users/users.service";

const EMBED_TOKEN_AUDIENCE = "rotachat-embed";
const EMBED_TOKEN_ISSUER = "rotachat-api";
const EMBED_TOKEN_PURPOSE = "conversation-embed";

interface EmbedTokenPayload {
  sub: string;
  conversationId: string;
  purpose: typeof EMBED_TOKEN_PURPOSE;
}

@Injectable()
export class EmbedService {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async issueToken(
    conversationId: string,
    userReference: string,
    ttlSeconds = 300,
  ) {
    const userId = await this.usersService.resolveUserReference(userReference);
    const user = await this.usersService.findRecordById(userId);

    if (
      !user ||
      this.usersService.isSuspended(user) ||
      (await this.usersService.findById(userId))?.isBot
    ) {
      throw new ForbiddenException("Embed access requires a valid user");
    }

    const bot = await this.usersService.ensureAutomationBot();
    const conversation = await this.conversationsService.findExternalGroup(
      conversationId,
      bot.id,
    );
    const isActiveParticipant = conversation.participants.some(
      (participant) => participant.userId === userId && !participant.leftAt,
    );

    if (!isActiveParticipant) {
      throw new ForbiddenException(
        "Embed user is not an active group participant",
      );
    }
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + ttlSeconds * 1_000);
    const token = await this.jwtService.signAsync<EmbedTokenPayload>(
      {
        sub: userId,
        conversationId: conversation.id,
        purpose: EMBED_TOKEN_PURPOSE,
      },
      {
        audience: EMBED_TOKEN_AUDIENCE,
        issuer: EMBED_TOKEN_ISSUER,
        expiresIn: ttlSeconds,
      },
    );

    return {
      token,
      tokenType: "Embed",
      conversationId: conversation.id,
      userId,
      issuedAt,
      expiresAt,
    };
  }

  async readConversation(
    conversationId: string,
    token: string,
    query: FindMessagesQueryDto,
  ) {
    const payload = await this.verifyToken(token);

    if (payload.conversationId !== conversationId) {
      throw new UnauthorizedException(
        "Embed token is not valid for this conversation",
      );
    }

    const user = await this.usersService.findRecordById(payload.sub);
    if (!user || this.usersService.isSuspended(user)) {
      throw new UnauthorizedException("Embed user is unavailable");
    }

    const conversation = await this.findAuthorizedAutomationGroup(
      conversationId,
      payload.sub,
    );
    const [messages, participants] = await Promise.all([
      this.conversationsService.findMessages(
        conversationId,
        payload.sub,
        query,
      ),
      this.conversationsService.findParticipants(conversationId, payload.sub),
    ]);
    const users = (
      await Promise.all(
        participants.map((participant) =>
          this.usersService.findById(participant.userId),
        ),
      )
    )
      .filter((participantUser) => participantUser !== undefined)
      .map((participantUser) => ({
        id: participantUser.id,
        username: participantUser.username,
        profileImage: participantUser.profileImage,
        isBot: participantUser.isBot,
      }));

    return {
      conversation,
      messages,
      users,
      currentUserId: payload.sub,
      readOnly: true,
    };
  }

  private async verifyToken(token: string): Promise<EmbedTokenPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<EmbedTokenPayload>(
        token,
        {
          audience: EMBED_TOKEN_AUDIENCE,
          issuer: EMBED_TOKEN_ISSUER,
        },
      );

      if (payload.purpose !== EMBED_TOKEN_PURPOSE || !payload.sub) {
        throw new UnauthorizedException("Invalid embed token");
      }

      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException("Embed token is invalid or expired");
    }
  }

  private async findAuthorizedAutomationGroup(
    conversationId: string,
    userId: string,
  ) {
    const conversation = await this.conversationsService
      .findOneForUser(conversationId, userId)
      .catch((error: unknown) => {
        if (error instanceof NotFoundException) {
          throw new UnauthorizedException(
            "Embed access is no longer available",
          );
        }
        throw error;
      });

    if (!conversation.isBotManaged) {
      throw new ForbiddenException("Only automation groups can be embedded");
    }

    return conversation;
  }
}
