export type RotaChatConversationStatus = "active" | "closed" | "archived";

export type RotaChatParticipantRole = "owner" | "manager" | "member";

export type RotaChatMessageType = "user" | "system";

export interface RotaChatParticipant {
  userId: string;
  role: RotaChatParticipantRole;
  joinedAt: string;
  lastReadAt: string | null;
  leftAt: string | null;
}

export interface RotaChatConversation {
  id: string;
  type: "group";
  name: string | null;
  description: string | null;
  createdBy: string;
  externalRef: string | null;
  isBotManaged: boolean;
  sourceName: string | null;
  memberCanSendMessages: boolean;
  membersCanLeave: boolean;
  status: RotaChatConversationStatus;
  isBookmarked: boolean;
  isArchived: boolean;
  isMuted: boolean;
  parentConversationId: string | null;
  participants: RotaChatParticipant[];
  createdAt: string;
  updatedAt: string;
}

export interface RotaChatCreatedGroup extends RotaChatConversation {
  created: boolean;
  reused: boolean;
}

export interface RotaChatMessageAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export interface RotaChatMessageReply {
  id: string;
  conversationId: string;
  senderId: string | null;
  content: string;
  messageType: RotaChatMessageType;
  isForwarded: boolean;
  createdAt: string;
  deletedAt: string | null;
  attachments: RotaChatMessageAttachment[];
}

export interface RotaChatMessage {
  id: string;
  clientMessageId: string | null;
  conversationId: string;
  senderId: string | null;
  replyToMessageId: string | null;
  replyTo: RotaChatMessageReply | null;
  content: string;
  messageType: RotaChatMessageType;
  isForwarded: boolean;
  createdAt: string;
  updatedAt: string | null;
  deletedAt: string | null;
  attachments: RotaChatMessageAttachment[];
}

export interface CreateRotaChatGroupInput {
  name: string;
  participantIds: string[];
  managerIds?: string[];
  description?: string;
  memberCanSendMessages?: boolean;
  membersCanLeave?: boolean;
  sourceName?: string;
  externalRef?: string;
  initialBotMessage?: string;
}

export interface CreateWorkOrderChatInput {
  workOrderId: string;
  workOrderCode: string;
  title: string;
  participantIds: string[];
  managerIds?: string[];
  description?: string;
  initialBotMessage?: string;
}

export interface SyncRotaChatGroupInput {
  externalRef: string;
  name: string;
  participantIds: string[];
  managerIds?: string[];
  description?: string;
  memberCanSendMessages?: boolean;
  membersCanLeave?: boolean;
  sourceName?: string;
  status?: RotaChatConversationStatus;
  initialBotMessage?: string;
}

export interface SyncRotaChatGroupResult {
  conversation: RotaChatConversation;
  created: boolean;
  addedParticipantIds: string[];
  removedParticipantIds: string[];
  roleUpdatedParticipantIds: string[];
  updatedFields: string[];
}

export interface AddRotaChatParticipantsInput {
  participantIds: string[];
  managerIds?: string[];
}

export interface UpdateRotaChatGroupInput {
  name?: string;
  description?: string;
  memberCanSendMessages?: boolean;
  membersCanLeave?: boolean;
  status?: RotaChatConversationStatus;
}

export interface CreateRotaChatMessageInput {
  content: string;
  clientMessageId?: string;
}

export interface RotaChatEmbedToken {
  token: string;
  tokenType: "Embed";
  conversationId: string;
  userId: string;
  issuedAt: string;
  expiresAt: string;
}

export interface RotaChatApiErrorBody {
  success?: false;
  statusCode?: number;
  message?: string | string[];
  error?: string;
  timestamp?: string;
}
