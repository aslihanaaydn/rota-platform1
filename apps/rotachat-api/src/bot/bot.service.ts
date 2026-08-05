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
import { ConversationStatus } from "../conversations/conversation-status.enum";
import { ParticipantRole } from "../conversations/participant-role.enum";
import { AddBotGroupParticipantsDto } from "./dto/add-bot-group-participants.dto";
import { CreateBotGroupDto } from "./dto/create-bot-group.dto";
import { CreateBotMessageDto } from "./dto/create-bot-message.dto";
import { SyncBotGroupDto } from "./dto/sync-bot-group.dto";

type SyncGroupResult = {
  conversation: Awaited<ReturnType<ConversationsService["findExternalGroup"]>>;
  created: boolean;
  addedParticipantIds: string[];
  removedParticipantIds: string[];
  roleUpdatedParticipantIds: string[];
  updatedFields: string[];
};

@Injectable()
export class BotService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly unsubscribeAdminAvailable: () => void;
  private readonly groupSynchronizations = new Map<
    string,
    Promise<SyncGroupResult>
  >();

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

  async syncGroup(dto: SyncBotGroupDto): Promise<SyncGroupResult> {
    const externalRef = dto.externalRef.trim();
    const previous = this.groupSynchronizations.get(externalRef);
    const synchronization = (async () => {
      await previous?.catch(() => undefined);
      return this.performGroupSynchronization({ ...dto, externalRef });
    })();

    this.groupSynchronizations.set(externalRef, synchronization);

    try {
      return await synchronization;
    } finally {
      if (this.groupSynchronizations.get(externalRef) === synchronization) {
        this.groupSynchronizations.delete(externalRef);
      }
    }
  }

  private async performGroupSynchronization(
    dto: SyncBotGroupDto,
  ): Promise<SyncGroupResult> {
    const bot = await this.usersService.ensureAutomationBot();
    const adminIds = await this.findAdminIds();
    const participantIds = await this.usersService.resolveUserReferences(
      dto.participantIds,
    );
    const requestedManagerIds = await this.usersService.resolveUserReferences(
      dto.managerIds ?? [],
    );
    const managerIds = Array.from(
      new Set([...requestedManagerIds, ...adminIds]),
    );
    const desiredBusinessParticipantIds = Array.from(
      new Set([...participantIds, ...requestedManagerIds]),
    );
    const desiredParticipantIds = new Set([
      ...participantIds,
      ...managerIds,
      bot.id,
    ]);

    const createdGroup = await this.createGroup({
      name: dto.name,
      description: dto.description,
      participantIds,
      managerIds: requestedManagerIds,
      memberCanSendMessages: dto.memberCanSendMessages ?? true,
      membersCanLeave: dto.membersCanLeave ?? false,
      sourceName: dto.sourceName,
      externalRef: dto.externalRef,
      initialBotMessage: dto.initialBotMessage,
    });
    const conversationId = createdGroup.id;
    let activeParticipants =
      await this.conversationsService.findExternalParticipants(
        conversationId,
        bot.id,
      );

    const addedParticipantIds = createdGroup.created
      ? desiredBusinessParticipantIds
      : Array.from(desiredParticipantIds).filter(
          (userId) =>
            userId !== bot.id &&
            !adminIds.includes(userId) &&
            !activeParticipants.some(
              (participant) => participant.userId === userId,
            ),
        );
    const removedParticipantIds = activeParticipants
      .filter((participant) => !desiredParticipantIds.has(participant.userId))
      .map((participant) => participant.userId);

    if (addedParticipantIds.length > 0 && !createdGroup.created) {
      await this.conversationsService.addExternalParticipants(
        conversationId,
        bot.id,
        addedParticipantIds,
        managerIds.filter((userId) => addedParticipantIds.includes(userId)),
      );
    }

    for (const userId of removedParticipantIds) {
      await this.conversationsService.removeExternalParticipant(
        conversationId,
        bot.id,
        userId,
      );
    }

    activeParticipants =
      await this.conversationsService.findExternalParticipants(
        conversationId,
        bot.id,
      );
    const roleUpdatedParticipantIds = activeParticipants
      .filter((participant) => participant.userId !== bot.id)
      .filter((participant) => {
        const desiredRole = managerIds.includes(participant.userId)
          ? ParticipantRole.Manager
          : ParticipantRole.Member;
        return participant.role !== desiredRole;
      })
      .map((participant) => participant.userId);

    for (const userId of roleUpdatedParticipantIds) {
      await this.conversationsService.updateExternalParticipantRole(
        conversationId,
        bot.id,
        userId,
        {
          role: managerIds.includes(userId)
            ? ParticipantRole.Manager
            : ParticipantRole.Member,
        },
      );
    }

    const current = await this.conversationsService.findExternalGroup(
      conversationId,
      bot.id,
    );
    const desiredSettings = {
      name: dto.name,
      ...(dto.description === undefined
        ? {}
        : { description: dto.description }),
      memberCanSendMessages: dto.memberCanSendMessages ?? true,
      membersCanLeave: dto.membersCanLeave ?? false,
      status: dto.status ?? ConversationStatus.Active,
    };
    const updatedFields = Object.entries(desiredSettings)
      .filter(([field, value]) =>
        field === "description"
          ? (current.description ?? "") !== String(value).trim()
          : current[field as keyof typeof current] !== value,
      )
      .map(([field]) => field);

    if (updatedFields.length > 0) {
      await this.conversationsService.updateExternalGroup(
        conversationId,
        bot.id,
        desiredSettings,
      );
    }

    await this.conversationsService.initializeExternalAdminNotificationDefaults(
      conversationId,
      bot.id,
      adminIds,
    );

    return {
      conversation: await this.conversationsService.findExternalGroup(
        conversationId,
        bot.id,
      ),
      created: createdGroup.created,
      addedParticipantIds,
      removedParticipantIds,
      roleUpdatedParticipantIds,
      updatedFields,
    };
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
