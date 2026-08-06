import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { ConversationsService } from "../conversations/conversations.service";
import type { UsersService } from "../users/users.service";
import { EmbedService } from "./embed.service";

describe("EmbedService", () => {
  const conversationId = "11111111-1111-4111-8111-111111111111";
  const userId = "22222222-2222-4222-8222-222222222222";
  const botId = "33333333-3333-4333-8333-333333333333";
  let isParticipant: boolean;
  let conversations: jest.Mocked<
    Pick<
      ConversationsService,
      | "findExternalGroup"
      | "findOneForUser"
      | "findMessages"
      | "findParticipants"
    >
  >;
  let users: jest.Mocked<
    Pick<
      UsersService,
      | "resolveUserReference"
      | "findRecordById"
      | "isSuspended"
      | "findById"
      | "ensureAutomationBot"
    >
  >;
  let service: EmbedService;

  beforeEach(() => {
    isParticipant = true;
    conversations = {
      findExternalGroup: jest.fn(async () => ({
        id: conversationId,
        participants: isParticipant
          ? [{ userId, role: "member", leftAt: null }]
          : [{ userId, role: "member", leftAt: new Date() }],
      })),
      findOneForUser: jest.fn(async () => {
        if (!isParticipant) throw new NotFoundException();
        return {
          id: conversationId,
          name: "Archived work order",
          status: "archived",
          isBotManaged: true,
        };
      }),
      findMessages: jest.fn().mockResolvedValue({
        items: [{ id: "message-1", content: "Work order completed" }],
        pageInfo: {
          limit: 100,
          before: null,
          nextBefore: null,
          hasMore: false,
        },
      }),
      findParticipants: jest
        .fn()
        .mockResolvedValue([{ userId, role: "member", leftAt: null }]),
    } as unknown as typeof conversations;
    users = {
      resolveUserReference: jest.fn().mockResolvedValue(userId),
      findRecordById: jest.fn().mockResolvedValue({ id: userId }),
      isSuspended: jest.fn().mockReturnValue(false),
      findById: jest.fn().mockResolvedValue({
        id: userId,
        username: "test-user",
        profileImage: null,
        isBot: false,
      }),
      ensureAutomationBot: jest.fn().mockResolvedValue({ id: botId }),
    } as unknown as typeof users;
    service = new EmbedService(
      conversations as unknown as ConversationsService,
      users as unknown as UsersService,
      new JwtService({ secret: "embed-test-secret" }),
    );
  });

  it("issues a token only for an active group participant", async () => {
    await expect(
      service.issueToken(conversationId, userId, 60),
    ).resolves.toMatchObject({
      tokenType: "Embed",
      conversationId,
      userId,
    });

    isParticipant = false;
    await expect(
      service.issueToken(conversationId, userId, 60),
    ).rejects.toThrow(ForbiddenException);
  });

  it("keeps an archived automation conversation read-only", async () => {
    const issued = await service.issueToken(conversationId, userId, 60);

    const result = await service.readConversation(
      conversationId,
      issued.token,
      { limit: 100 },
    );

    expect(result).toMatchObject({
      conversation: { id: conversationId, status: "archived" },
      currentUserId: userId,
      readOnly: true,
      messages: { items: [{ content: "Work order completed" }] },
    });
  });

  it("revokes an existing token after the participant is removed", async () => {
    const issued = await service.issueToken(conversationId, userId, 60);
    isParticipant = false;

    await expect(
      service.readConversation(conversationId, issued.token, { limit: 100 }),
    ).rejects.toThrow(
      new UnauthorizedException("Embed access is no longer available"),
    );
    expect(conversations.findMessages).not.toHaveBeenCalled();
  });
});
