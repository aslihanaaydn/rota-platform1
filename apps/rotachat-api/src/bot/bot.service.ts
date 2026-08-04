import {
  Injectable,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from "@nestjs/common";
import { ConversationsService } from "../conversations/conversations.service";
import { UsersService } from "../users/users.service";
import { UserRole } from "../users/user-role.enum";
import { UpdateGroupConversationDto } from "../conversations/dto/update-group-conversation.dto";
import { UpdateMessageDto } from "../conversations/dto/update-message.dto";
import { UpdateParticipantRoleDto } from "../conversations/dto/update-participant-role.dto";
import { AddBotGroupParticipantsDto } from "./dto/add-bot-group-participants.dto";
import { CreateBotGroupDto } from "./dto/create-bot-group.dto";
import { CreateBotMessageDto } from "./dto/create-bot-message.dto";

@Injectable()
export class BotService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly unsubscribeAdminAvailable: () => void;

  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly usersService: UsersService,
  ) {
    this.unsubscribeAdminAvailable = this.usersService.onAdminAvailable(
      async () => {
        await this.synchronizeAdminsAcrossGroups();
      },
    );
  }

  async onApplicationBootstrap() {
    await this.synchronizeAdminsAcrossGroups();
  }

  onModuleDestroy() {
    this.unsubscribeAdminAvailable();
  }

  async createGroup(dto: CreateBotGroupDto) {
    const bot = await this.usersService.ensureAutomationBot();
    const adminIds = await this.findAdminIds();
    const requestedManagerIds = await this.usersService.resolveUserReferences([
      ...(dto.managerIds ?? []),
      ...(dto.ownerId ? [dto.ownerId] : []),
      ...adminIds,
    ]);
    const managerIds = Array.from(new Set(requestedManagerIds));
    const requestedParticipantIds =
      await this.usersService.resolveUserReferences(dto.participantIds);
    const participantIds = Array.from(
      new Set([...requestedParticipantIds, ...managerIds, bot.id]),
    );

    const result =
      await this.conversationsService.createExternalGroupConversation(
        bot.id,
        {
          name: dto.name,
          description: dto.description,
          participantIds,
          managerIds,
          memberCanSendMessages: dto.memberCanSendMessages ?? false,
          membersCanLeave: dto.membersCanLeave ?? false,
        },
        dto.externalRef,
        dto.initialBotMessage ?? dto.initialSystemMessage,
        dto.sourceName,
      );

    if (result.reused) {
      await this.conversationsService.addExternalParticipants(
        result.id,
        bot.id,
        adminIds,
        adminIds,
      );
    }
    await this.conversationsService.initializeExternalAdminNotificationDefaults(
      result.id,
      bot.id,
      adminIds,
    );

    return result;
  }

  async addParticipants(
    conversationId: string,
    dto: AddBotGroupParticipantsDto,
  ) {
    const bot = await this.usersService.ensureAutomationBot();
    const adminIds = await this.findAdminIds();
    const participantIds = await this.usersService.resolveUserReferences(
      dto.participantIds,
    );
    const managerIds = Array.from(
      new Set([
        ...(await this.usersService.resolveUserReferences(
          dto.managerIds ?? [],
        )),
        ...adminIds,
      ]),
    );
    const allParticipantIds = Array.from(
      new Set([...participantIds, ...adminIds]),
    );

    const participants =
      await this.conversationsService.addExternalParticipants(
        conversationId,
        bot.id,
        allParticipantIds,
        managerIds,
      );
    await this.conversationsService.initializeExternalAdminNotificationDefaults(
      conversationId,
      bot.id,
      adminIds,
    );
    return participants;
  }

  async findGroup(conversationId: string) {
    const bot = await this.usersService.ensureAutomationBot();
    return this.conversationsService.findExternalGroup(conversationId, bot.id);
  }

  async findParticipants(conversationId: string) {
    const bot = await this.usersService.ensureAutomationBot();
    return this.conversationsService.findExternalParticipants(
      conversationId,
      bot.id,
    );
  }

  async removeParticipant(conversationId: string, userId: string) {
    const bot = await this.usersService.ensureAutomationBot();
    const resolvedUserId = await this.usersService.resolveUserReference(userId);
    return this.conversationsService.removeExternalParticipant(
      conversationId,
      bot.id,
      resolvedUserId,
    );
  }

  async createMessage(conversationId: string, dto: CreateBotMessageDto) {
    const bot = await this.usersService.ensureAutomationBot();

    return this.conversationsService.createExternalMessage(
      conversationId,
      bot.id,
      dto,
    );
  }

  async updateMessage(
    conversationId: string,
    messageId: string,
    dto: UpdateMessageDto,
  ) {
    const bot = await this.usersService.ensureAutomationBot();
    return this.conversationsService.updateExternalMessage(
      conversationId,
      messageId,
      bot.id,
      dto,
    );
  }

  async deleteMessage(conversationId: string, messageId: string) {
    const bot = await this.usersService.ensureAutomationBot();
    return this.conversationsService.deleteExternalMessage(
      conversationId,
      messageId,
      bot.id,
    );
  }

  async updateGroup(conversationId: string, dto: UpdateGroupConversationDto) {
    const bot = await this.usersService.ensureAutomationBot();
    return this.conversationsService.updateExternalGroup(
      conversationId,
      bot.id,
      dto,
    );
  }

  async updateParticipantRole(
    conversationId: string,
    userId: string,
    dto: UpdateParticipantRoleDto,
  ) {
    const bot = await this.usersService.ensureAutomationBot();
    const resolvedUserId = await this.usersService.resolveUserReference(userId);
    return this.conversationsService.updateExternalParticipantRole(
      conversationId,
      bot.id,
      resolvedUserId,
      dto,
    );
  }

  private async findAdminIds() {
    return (await this.usersService.findAll())
      .filter((user) => user.role === UserRole.Admin)
      .map((user) => user.id);
  }

  private async synchronizeAdminsAcrossGroups() {
    const bot = this.usersService.findAutomationBot();
    if (!bot) {
      return { synchronizedGroups: 0 };
    }
    const adminIds = await this.findAdminIds();
    return this.conversationsService.synchronizeExternalAdmins(
      bot.id,
      adminIds,
    );
  }
}
