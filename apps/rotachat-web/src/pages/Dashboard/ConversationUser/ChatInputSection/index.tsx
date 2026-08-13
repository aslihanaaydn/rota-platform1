import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button, Form, Input } from "reactstrap";
import { Alert } from "../../../../components/StableReactstrap";

// components
import StartButtons from "./StartButtons";
import InputSection from "./InputSection";
import EndButtons from "./EndButtons";
import MoreMenu from "./MoreMenu";
import Reply from "./Reply";
import ShareContactModal from "./ShareContactModal";
import CameraCaptureModal from "./CameraCaptureModal";
import LocationShareModal from "./LocationShareModal";
import { createSharedContactMessage } from "../../../../utils/sharedContact";
import {
  clearMessageDraft,
  readMessageDraft,
  writeMessageDraft,
} from "../../../../utils/messageDrafts";
import { useVoiceRecorder } from "../../../../features/voice-message/useVoiceRecorder";
import {
  findActiveMentionQuery,
  getMentionLabel,
  getMentionSuggestions,
  MentionMember,
  replaceActiveMention,
} from "../../../../utils/mentions";
import { useTranslation } from "react-i18next";
import {
  executeSlashCommand,
  getSlashCommands,
  RotaSlashCommand,
  RotaSlashCommandResult,
} from "../../../../api/operations";
import { useRedux } from "../../../../hooks";
import { changeTab } from "../../../../redux/actions";
import {
  changeSelectedChat,
  getChannels,
  getChatUserDetails,
  getDirectMessages,
  getFavourites,
} from "../../../../redux/chats/actions";
import { TABS } from "../../../../constants";
import {
  leaveConversation,
  toggleArchiveContact,
  toggleConversationMute,
  toggleFavouriteContact,
  updateMessage as updateMessageApi,
} from "../../../../api/chats";
import {
  createLocationMessage,
  isLiveLocationActive,
  LiveLocationSession,
  parseLiveLocationSession,
  serializeLiveLocationSession,
  SharedLocationMessage,
} from "../../../../utils/locationMessages";

// interface
import { MessagesTypes } from "../../../../data/messages";

const MAX_ATTACHMENT_COUNT = 5;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_ATTACHMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
  "audio/mp4",
]);

interface IndexProps {
  onSend: (data: any) => Promise<any>;
  onTyping: (value: string) => void;
  replyData: null | MessagesTypes | undefined;
  onSetReplyData: (reply: null | MessagesTypes | undefined) => void;
  chatUserDetails: any;
  conversationId: string;
  draftKey: string;
  mentionMembers?: MentionMember[];
  canSend?: boolean;
  disabledMessage?: string;
  onOpenSearch?: () => void;
  onOpenCatchUp?: () => void;
  onOpenDetails?: () => void;
}
const Index = ({
  onSend,
  onTyping,
  replyData,
  onSetReplyData,
  chatUserDetails,
  conversationId,
  draftKey,
  mentionMembers = [],
  canSend = true,
  disabledMessage = "Messaging is unavailable in this conversation.",
  onOpenSearch,
  onOpenCatchUp,
  onOpenDetails,
}: IndexProps) => {
  const { t } = useTranslation();
  const { dispatch } = useRedux();
  /*
  more menu collapse
  */
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const onToggle = () => {
    setIsOpen(!isOpen);
    setemojiArray(true);
  };

  /*
  disable send button
  */
  const [disabled, setDisabled] = useState<boolean>(true);

  /*
  input text
  */
  const [text, setText] = useState("");
  const [caretPosition, setCaretPosition] = useState(0);
  const [activeMentionIndex, setActiveMentionIndex] = useState(0);
  const messageInputRef = useRef<HTMLInputElement>(null);
  const [sharedContact, setSharedContact] = useState<any>(null);
  const [slashCommands, setSlashCommands] = useState<RotaSlashCommand[]>([]);
  const [activeCommandIndex, setActiveCommandIndex] = useState(0);
  const [commandResult, setCommandResult] =
    useState<RotaSlashCommandResult | null>(null);
  const [commandError, setCommandError] = useState("");
  const [commandLoading, setCommandLoading] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isLocationLoading, setIsLocationLoading] = useState(false);
  const [liveLocationSession, setLiveLocationSession] =
    useState<LiveLocationSession | null>(null);
  const liveLocationSessionRef = useRef<LiveLocationSession | null>(null);
  const liveLocationWatchRef = useRef<number | null>(null);
  const liveLocationExpiryRef = useRef<number | null>(null);
  const lastLiveLocationUpdateRef = useRef(0);
  const liveLocationStorageKey = `rotachat:live-location:${draftKey.split(":")[0] || "anonymous"}`;

  const clearLiveLocationTracking = useCallback(() => {
    if (liveLocationWatchRef.current !== null) {
      navigator.geolocation?.clearWatch(liveLocationWatchRef.current);
      liveLocationWatchRef.current = null;
    }
    if (liveLocationExpiryRef.current !== null) {
      window.clearTimeout(liveLocationExpiryRef.current);
      liveLocationExpiryRef.current = null;
    }
  }, []);

  const saveLiveLocationSession = useCallback(
    (session: LiveLocationSession | null) => {
      liveLocationSessionRef.current = session;
      setLiveLocationSession(session);
      if (session) {
        localStorage.setItem(
          liveLocationStorageKey,
          serializeLiveLocationSession(session),
        );
      } else {
        localStorage.removeItem(liveLocationStorageKey);
      }
    },
    [liveLocationStorageKey],
  );

  const publishLiveLocation = useCallback(
    async (position: GeolocationPosition) => {
      const session = liveLocationSessionRef.current;
      const now = Date.now();
      if (
        !session ||
        !isLiveLocationActive(session, now) ||
        now - lastLiveLocationUpdateRef.current < 15000
      ) {
        return;
      }

      lastLiveLocationUpdateRef.current = now;
      const nextSession: LiveLocationSession = {
        ...session,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: Number.isFinite(position.coords.accuracy)
          ? position.coords.accuracy
          : null,
        updatedAt: new Date(now).toISOString(),
      };

      try {
        await updateMessageApi(
          nextSession.conversationId,
          nextSession.messageId,
          createLocationMessage(nextSession),
        );
        saveLiveLocationSession(nextSession);
      } catch (error) {
        setSelectionError(String(error || t("chat.liveLocationUpdateFailed")));
      }
    },
    [saveLiveLocationSession, t],
  );

  const startLiveLocationTracking = useCallback(
    (session: LiveLocationSession) => {
      clearLiveLocationTracking();
      liveLocationSessionRef.current = session;
      lastLiveLocationUpdateRef.current = 0;

      liveLocationWatchRef.current = navigator.geolocation.watchPosition(
        position => void publishLiveLocation(position),
        () => setSelectionError(t("chat.locationPermissionDenied")),
        {
          enableHighAccuracy: true,
          maximumAge: 10000,
          timeout: 15000,
        },
      );

      const remainingMs = Math.max(
        0,
        new Date(session.expiresAt!).getTime() - Date.now(),
      );
      liveLocationExpiryRef.current = window.setTimeout(() => {
        const current = liveLocationSessionRef.current;
        if (!current) {
          return;
        }

        clearLiveLocationTracking();
        const endedSession = {
          ...current,
          stoppedAt: new Date().toISOString(),
        };
        saveLiveLocationSession(null);
        void updateMessageApi(
          endedSession.conversationId,
          endedSession.messageId,
          createLocationMessage(endedSession),
        ).catch(() => undefined);
      }, remainingMs);
    },
    [
      clearLiveLocationTracking,
      publishLiveLocation,
      saveLiveLocationSession,
      t,
    ],
  );

  const stopLiveLocation = useCallback(async () => {
    const session = liveLocationSessionRef.current;
    if (!session) {
      return;
    }

    clearLiveLocationTracking();
    const endedSession = {
      ...session,
      stoppedAt: new Date().toISOString(),
    };
    saveLiveLocationSession(null);

    try {
      await updateMessageApi(
        endedSession.conversationId,
        endedSession.messageId,
        createLocationMessage(endedSession),
      );
    } catch (error) {
      setSelectionError(String(error || t("chat.liveLocationUpdateFailed")));
    }
  }, [clearLiveLocationTracking, saveLiveLocationSession, t]);

  useEffect(() => {
    const storedSession = parseLiveLocationSession(
      localStorage.getItem(liveLocationStorageKey),
    );
    if (storedSession && isLiveLocationActive(storedSession)) {
      saveLiveLocationSession(storedSession);
      startLiveLocationTracking(storedSession);
    } else {
      localStorage.removeItem(liveLocationStorageKey);
    }

    return clearLiveLocationTracking;
  }, [
    clearLiveLocationTracking,
    liveLocationStorageKey,
    saveLiveLocationSession,
    startLiveLocationTracking,
  ]);
  useEffect(() => {
    void getSlashCommands()
      .then(setSlashCommands)
      .catch(() => setSlashCommands([]));
  }, []);
  useEffect(() => {
    const draft = readMessageDraft(draftKey);
    setText(draft);
    setCaretPosition(draft.length);
    setActiveMentionIndex(0);
    setSharedContact(null);
  }, [draftKey]);

  const updateText = (value: string, emitTyping = true) => {
    setText(value);
    writeMessageDraft(draftKey, value);
    if (emitTyping) {
      onTyping(value);
    }
  };
  const onChangeText = (value: string, nextCaretPosition = value.length) => {
    if (sharedContact) {
      setSharedContact(null);
    }
    setCaretPosition(nextCaretPosition);
    updateText(value);
  };
  const activeMentionQuery = findActiveMentionQuery(text, caretPosition);
  const mentionSuggestions = activeMentionQuery
    ? getMentionSuggestions(activeMentionQuery.query, mentionMembers)
    : [];
  const mentionListId = `mention-suggestions-${draftKey.replace(
    /[^A-Za-z0-9_-]/g,
    "-",
  )}`;
  const activeMentionOptionId =
    mentionSuggestions.length > 0
      ? `${mentionListId}-${Math.min(
          activeMentionIndex,
          mentionSuggestions.length - 1,
        )}`
      : undefined;
  const slashQuery = text.startsWith("/")
    ? text.split(/\s/, 1)[0].toLocaleLowerCase("tr-TR")
    : "";
  const commandSuggestions = slashQuery
    ? slashCommands
        .filter(command =>
          [command.name, ...(command.aliases ?? [])].some(name =>
            name.startsWith(slashQuery),
          ),
        )
        .slice(0, 8)
    : [];

  useEffect(() => {
    setActiveMentionIndex(0);
  }, [activeMentionQuery?.query, activeMentionQuery?.start, draftKey]);

  useEffect(() => {
    setActiveCommandIndex(0);
  }, [slashQuery, draftKey]);

  const selectMention = (member: MentionMember) => {
    if (!activeMentionQuery) {
      return;
    }

    const replacement = replaceActiveMention(text, activeMentionQuery, member);
    updateText(replacement.text);
    setCaretPosition(replacement.caretPosition);
    setActiveMentionIndex(0);

    window.requestAnimationFrame(() => {
      messageInputRef.current?.focus();
      messageInputRef.current?.setSelectionRange(
        replacement.caretPosition,
        replacement.caretPosition,
      );
    });
  };

  const onMessageKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (commandSuggestions.length && !event.nativeEvent.isComposing) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveCommandIndex(
          current => (current + 1) % commandSuggestions.length,
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveCommandIndex(
          current =>
            (current - 1 + commandSuggestions.length) %
            commandSuggestions.length,
        );
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        const command =
          commandSuggestions[
            Math.min(activeCommandIndex, commandSuggestions.length - 1)
          ];
        updateText(command.usage);
        setCaretPosition(command.usage.length);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setCaretPosition(-1);
        return;
      }
    }
    if (!mentionSuggestions.length || event.nativeEvent.isComposing) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveMentionIndex(
        current => (current + 1) % mentionSuggestions.length,
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveMentionIndex(
        current =>
          (current - 1 + mentionSuggestions.length) % mentionSuggestions.length,
      );
      return;
    }

    if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      selectMention(
        mentionSuggestions[
          Math.min(activeMentionIndex, mentionSuggestions.length - 1)
        ],
      );
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setCaretPosition(-1);
    }
  };

  const mentionInitials = (member: MentionMember) => {
    const label = member.username || member.email || "U";
    const parts = label.split(/[\s._-]+/).filter(Boolean);
    return `${parts[0]?.charAt(0) || "U"}${parts[1]?.charAt(0) || ""}`.toUpperCase();
  };

  /*
  images
  */
  const [images, setImages] = useState<File[]>([]);
  const [selectionError, setSelectionError] = useState("");

  /*
  files
  */
  const [files, setFiles] = useState<File[]>([]);
  const applySelection = (nextImages: File[], nextFiles: File[]) => {
    const selected = [...nextImages, ...nextFiles];

    if (selected.length > MAX_ATTACHMENT_COUNT) {
      setSelectionError(
        t("chat.maxAttachments", { count: MAX_ATTACHMENT_COUNT }),
      );
      return;
    }

    const oversized = selected.find(file => file.size > MAX_ATTACHMENT_BYTES);

    if (oversized) {
      setSelectionError(`${oversized.name} is larger than 5 MB.`);
      return;
    }

    const unsupported = selected.find(
      file => !ALLOWED_ATTACHMENT_TYPES.has(file.type),
    );

    if (unsupported) {
      setSelectionError(`${unsupported.name} has an unsupported file type.`);
      return;
    }

    setSelectionError("");
    setImages(nextImages);
    setFiles(nextFiles);
  };
  const onSelectImages = (selectedImages: File[]) => {
    applySelection(selectedImages, files);
  };
  const onSelectFiles = (selectedFiles: File[]) => {
    applySelection(images, selectedFiles);
  };
  const voiceRecording = useVoiceRecorder({
    onRecorded: file => {
      applySelection(images, [...files, file]);
    },
  });
  const voiceFile = files.find(file => file.type.startsWith("audio/"));
  const [voicePreviewUrl, setVoicePreviewUrl] = useState("");

  useEffect(() => {
    if (!voiceFile) {
      setVoicePreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(voiceFile);
    setVoicePreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [voiceFile]);

  useEffect(() => {
    voiceRecording.cancel();
    // A recording belongs to the conversation in which it was started.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  useEffect(() => {
    if (text || images.length || files.length || sharedContact) {
      setDisabled(false);
    } else {
      setDisabled(true);
    }
  }, [text, images, files, sharedContact]);

  // emoji picker
  const [emojiArray, setemojiArray] = useState<any>("");
  const [emojiPicker, setemojiPicker] = useState<boolean>(false);
  const onEmojiClick = (event: any) => {
    setemojiArray([...emojiArray, event.emoji]);
    updateText(`${text}${event.emoji}`);
  };

  const navigationTabs: Record<string, TABS> = {
    admin: TABS.ADMIN,
    bookmarks: TABS.BOOKMARK,
    chat: TABS.CHAT,
    contacts: TABS.CONTACTS,
    jobs: TABS.JOBS,
    settings: TABS.SETTINGS,
    support: TABS.SUPPORT,
  };

  const runSlashCommand = async () => {
    setCommandLoading(true);
    setCommandError("");
    try {
      const result = await executeSlashCommand(text.trim());
      let completedResult = result;
      if (result.clientAction) {
        const conversationId = chatUserDetails?.id;
        if (!conversationId) {
          throw new Error("Bu komut için açık bir sohbet gerekli.");
        }

        let message = result.message;
        if (result.clientAction === "archive") {
          message = await toggleArchiveContact(conversationId);
          dispatch(changeSelectedChat(null));
        } else if (result.clientAction === "mute") {
          const state: any = await toggleConversationMute(conversationId);
          message = state?.isMuted
            ? "Sohbet sessize alındı."
            : "Sohbet bildirimleri açıldı.";
          dispatch(getChatUserDetails(conversationId));
        } else if (result.clientAction === "bookmark") {
          message = await toggleFavouriteContact(conversationId);
          dispatch(getFavourites());
          dispatch(getChatUserDetails(conversationId));
        } else if (result.clientAction === "leave") {
          await leaveConversation(conversationId);
          message = "Gruptan ayrıldınız.";
          dispatch(changeSelectedChat(null));
        } else if (result.clientAction === "search") {
          onOpenSearch?.();
          message = "Mesaj araması açıldı.";
        } else if (result.clientAction === "catchup") {
          onOpenCatchUp?.();
          message = "Sohbet özeti açıldı.";
        } else if (result.clientAction === "details") {
          onOpenDetails?.();
          message = "Sohbet bilgisi açıldı.";
        }
        dispatch(getDirectMessages());
        dispatch(getChannels());
        completedResult = { ...result, message };
      }
      setCommandResult(completedResult);
      if (result.navigationTarget && navigationTabs[result.navigationTarget]) {
        dispatch(changeTab(navigationTabs[result.navigationTarget]));
      }
      updateText("", false);
      setCaretPosition(0);
      clearMessageDraft(draftKey);
      onTyping("");
    } catch (error) {
      setCommandError(String(error || "Komut çalıştırılamadı."));
    } finally {
      setCommandLoading(false);
    }
  };

  // Submit Message
  const onSubmit = async () => {
    if (text.trim().startsWith("/")) {
      await runSlashCommand();
      return;
    }
    if (!canSend) {
      setCommandError(disabledMessage);
      return;
    }
    let data: any = {};
    if (text) {
      data["text"] = text;
    }
    if (sharedContact) {
      data["text"] = createSharedContactMessage(sharedContact.id);
    }
    const selectedFiles = [...(images || []), ...(files || [])];

    if (selectedFiles.length) {
      data["files"] = selectedFiles;
    }
    if (replyData?.mId) {
      data["replyToMessageId"] = String(replyData.mId);
      data["replyOf"] = replyData;
    }

    updateText("", false);
    setCaretPosition(0);
    clearMessageDraft(draftKey);
    onTyping("");
    setImages([]);
    setFiles([]);
    setSharedContact(null);
    setSelectionError("");
    setemojiPicker(false);
    void onSend(data);
  };

  const onClearMedia = () => {
    setImages([]);
    setFiles([]);
    setSelectionError("");
  };

  const [isShareContactOpen, setIsShareContactOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const onShareContact = (contact: any) => {
    updateText("", false);
    onTyping("");
    setSharedContact(contact);
    setIsShareContactOpen(false);
    setIsOpen(false);
  };
  const onOpenCamera = () => {
    setIsOpen(false);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      nativeCameraInputRef.current?.click();
      return;
    }
    setIsCameraOpen(true);
  };
  const onNativeCameraCapture = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      onSelectImages([file]);
    }
  };
  const onShareLocation = () => {
    if (!navigator.geolocation) {
      setSelectionError(t("chat.locationUnsupported"));
      return;
    }

    setSelectionError("");
    setIsOpen(false);
    setIsLocationModalOpen(true);
  };

  const getCurrentPosition = () =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      });
    });

  const isGeolocationError = (error: unknown) =>
    Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof (error as { code?: unknown }).code === "number",
    );

  const locationFromPosition = (
    position: GeolocationPosition,
    mode: "static" | "live",
    expiresAt: string | null,
  ): SharedLocationMessage => {
    const now = new Date().toISOString();
    return {
      mode,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: Number.isFinite(position.coords.accuracy)
        ? position.coords.accuracy
        : null,
      startedAt: now,
      updatedAt: now,
      expiresAt,
      stoppedAt: null,
    };
  };

  const shareCurrentLocation = async () => {
    try {
      setIsLocationLoading(true);
      const position = await getCurrentPosition();
      const location = locationFromPosition(position, "static", null);
      await onSend({
        text: createLocationMessage(location),
        awaitCreatedMessage: true,
      });
      setSelectionError("");
      setIsLocationModalOpen(false);
    } catch (error) {
      setSelectionError(
        isGeolocationError(error)
          ? t("chat.locationPermissionDenied")
          : String(error || t("chat.locationShareFailed")),
      );
    } finally {
      setIsLocationLoading(false);
    }
  };

  const shareLiveLocation = async (durationMinutes: number) => {
    try {
      setIsLocationLoading(true);
      if (liveLocationSessionRef.current) {
        await stopLiveLocation();
      }

      const position = await getCurrentPosition();
      const expiresAt = new Date(
        Date.now() + durationMinutes * 60 * 1000,
      ).toISOString();
      const location = locationFromPosition(position, "live", expiresAt);
      const createdMessage = await onSend({
        text: createLocationMessage(location),
        awaitCreatedMessage: true,
      });
      const messageId = String(createdMessage?.id || createdMessage?.mId || "");
      if (!messageId) {
        throw new Error(t("chat.locationShareFailed"));
      }

      const session: LiveLocationSession = {
        ...location,
        conversationId,
        messageId,
      };
      saveLiveLocationSession(session);
      startLiveLocationTracking(session);
      setSelectionError("");
      setIsLocationModalOpen(false);
    } catch (error) {
      setSelectionError(
        isGeolocationError(error)
          ? t("chat.locationPermissionDenied")
          : String(error || t("chat.locationShareFailed")),
      );
    } finally {
      setIsLocationLoading(false);
    }
  };
  const onStartRecording = () => {
    setIsOpen(false);
    setemojiPicker(false);
    onTyping("");
    void voiceRecording.start();
  };
  const formatRecordingDuration = (seconds: number) =>
    `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
      seconds % 60,
    ).padStart(2, "0")}`;

  return (
    <div className="chat-input-section p-3 p-lg-4">
      {!canSend && (
        <div className="chat-input-disabled-notice" role="status">
          <i className="bx bx-lock-alt" aria-hidden="true"></i>
          <span>{disabledMessage}</span>
          <small>/ komutları kullanılabilir.</small>
        </div>
      )}
      <Form
        id="chatinput-form"
        onSubmit={(e: any) => {
          e.preventDefault();
          void onSubmit();
        }}
      >
        <div className="row g-0 align-items-center chat-input-row">
          <div className="col-auto">
            {canSend ? (
              <StartButtons
                onToggle={onToggle}
                onEmojiClick={onEmojiClick}
                setemojiPicker={setemojiPicker}
                emojiPicker={emojiPicker}
              />
            ) : (
              <span
                className="chat-command-lock"
                title={`${disabledMessage} / komutları kullanılabilir.`}
              >
                <i className="bx bx-lock-alt" aria-hidden="true"></i>
              </span>
            )}
          </div>
          <div className="col">
            {voiceRecording.status === "recording" ? (
              <div
                className="voice-recording-status"
                role="status"
                aria-label={t("chat.recordingAria", {
                  duration: formatRecordingDuration(
                    voiceRecording.elapsedSeconds,
                  ),
                })}
              >
                <span className="voice-recording-dot" aria-hidden="true"></span>
                <strong>{t("chat.recording")}</strong>
                <span>
                  {formatRecordingDuration(voiceRecording.elapsedSeconds)}
                </span>
              </div>
            ) : (
              <div className="mention-composer">
                <InputSection
                  value={text}
                  onChange={onChangeText}
                  inputRef={messageInputRef}
                  onKeyDown={onMessageKeyDown}
                  onCaretChange={setCaretPosition}
                  mentionListId={
                    mentionSuggestions.length > 0 ? mentionListId : undefined
                  }
                  activeMentionOptionId={activeMentionOptionId}
                />
                {commandSuggestions.length > 0 && (
                  <div
                    className="slash-command-suggestions"
                    role="listbox"
                    aria-label="Rota komutları"
                  >
                    {commandSuggestions.map((command, index) => (
                      <button
                        type="button"
                        className={`slash-command-option${
                          index === activeCommandIndex ? " active" : ""
                        }`}
                        role="option"
                        aria-selected={index === activeCommandIndex}
                        key={command.name}
                        onMouseDown={event => event.preventDefault()}
                        onMouseEnter={() => setActiveCommandIndex(index)}
                        onClick={() => {
                          updateText(command.usage);
                          setCaretPosition(command.usage.length);
                          messageInputRef.current?.focus();
                        }}
                      >
                        <span className="slash-command-name">
                          {command.name}
                        </span>
                        <span className="slash-command-description">
                          {command.description}
                        </span>
                        <code>{command.usage}</code>
                      </button>
                    ))}
                  </div>
                )}
                {mentionSuggestions.length > 0 && activeMentionQuery && (
                  <div
                    className="mention-suggestions"
                    id={mentionListId}
                    role="listbox"
                    aria-label={t("chat.groupMembers")}
                  >
                    {mentionSuggestions.map((member, index) => (
                      <button
                        type="button"
                        className={`mention-suggestion${
                          index === activeMentionIndex ? " active" : ""
                        }`}
                        id={`${mentionListId}-${index}`}
                        role="option"
                        aria-selected={index === activeMentionIndex}
                        key={member.userId}
                        onMouseDown={event => event.preventDefault()}
                        onMouseEnter={() => setActiveMentionIndex(index)}
                        onClick={() => selectMention(member)}
                      >
                        <span
                          className="mention-suggestion-avatar"
                          aria-hidden="true"
                        >
                          {mentionInitials(member)}
                        </span>
                        <span className="mention-suggestion-copy">
                          <strong>
                            {getMentionLabel(activeMentionQuery.query, member)}
                          </strong>
                          {member.email && <small>{member.email}</small>}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="col-auto">
            <EndButtons
              disabled={
                disabled ||
                commandLoading ||
                (!canSend && !text.trim().startsWith("/"))
              }
              voiceStatus={voiceRecording.status}
              onStartRecording={onStartRecording}
              onStopRecording={voiceRecording.stop}
              onCancelRecording={voiceRecording.cancel}
            />
          </div>
        </div>
      </Form>
      {commandResult && (
        <div className="slash-command-result" role="status">
          <div className="slash-command-result-heading">
            <div>
              <span>{commandResult.command}</span>
              <strong>{commandResult.title}</strong>
            </div>
            <button
              type="button"
              aria-label="Komut sonucunu kapat"
              onClick={() => setCommandResult(null)}
            >
              <i className="bx bx-x" aria-hidden="true"></i>
            </button>
          </div>
          <p>{commandResult.message}</p>
          {commandResult.lines?.length ? (
            <ul>
              {commandResult.lines.map((line, index) => (
                <li key={`${index}-${line}`}>{line}</li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
      {commandError && (
        <Alert
          color="danger"
          className="font-size-12 mt-2 mb-0"
          toggle={() => setCommandError("")}
        >
          {commandError}
        </Alert>
      )}
      {images.length || files.length ? (
        <Alert
          isOpen={true}
          toggle={onClearMedia}
          color="secondary"
          className="alert-dismiss-custom 
        rounded-pill font-size-12 mb-1 selected-media"
          closeClassName="selected-media-close"
        >
          <p className="me-2 mb-0">
            {images.length > 0 &&
              files.length === 0 &&
              t("chat.selectedImages", { count: images.length })}
            {files.length > 0 &&
              images.length === 0 &&
              t("chat.selectedFiles", { count: files.length })}
            {files.length > 0 &&
              images.length > 0 &&
              t("chat.selectedFilesAndImages", {
                fileCount: files.length,
                imageCount: images.length,
              })}
          </p>
        </Alert>
      ) : null}

      {liveLocationSession && (
        <Alert
          color="success"
          className="live-location-sharing-alert font-size-12 mt-2 mb-0"
        >
          <span className="live-location-sharing-copy">
            <i className="bx bx-broadcast" aria-hidden="true" />
            <span>
              <strong>{t("chat.liveLocationSharing")}</strong>
              <small>{t("chat.liveLocationSharingDescription")}</small>
            </span>
          </span>
          <Button
            type="button"
            color="danger"
            size="sm"
            outline
            onClick={() => void stopLiveLocation()}
          >
            {t("chat.stopLiveLocation")}
          </Button>
        </Alert>
      )}

      {selectionError && (
        <Alert color="danger" className="font-size-12 mt-2 mb-0">
          {selectionError}
        </Alert>
      )}

      {voiceRecording.error && (
        <Alert
          color="danger"
          className="font-size-12 mt-2 mb-0"
          toggle={voiceRecording.clearError}
        >
          {voiceRecording.error}
        </Alert>
      )}

      {voicePreviewUrl && voiceFile && (
        <div className="voice-message-preview mt-2">
          <div className="voice-message-preview-copy">
            <i className="bx bxs-microphone" aria-hidden="true"></i>
            <span>{t("chat.voiceReady")}</span>
          </div>
          <audio
            controls
            preload="metadata"
            src={voicePreviewUrl}
            aria-label={t("chat.voicePreview")}
          />
        </div>
      )}

      {sharedContact && (
        <Alert
          color="secondary"
          className="font-size-12 mt-2 mb-0 d-flex align-items-center"
          toggle={() => setSharedContact(null)}
        >
          <i className="bx bx-user me-2" aria-hidden="true"></i>
          {t("chat.sharingContact")}{" "}
          <strong className="ms-1">{sharedContact.username}</strong>
        </Alert>
      )}

      <MoreMenu
        isOpen={isOpen}
        onSelectImages={onSelectImages}
        onSelectFiles={onSelectFiles}
        onToggle={onToggle}
        onOpenCamera={onOpenCamera}
        onShareLocation={onShareLocation}
        onOpenContacts={() => {
          setIsShareContactOpen(true);
          setIsOpen(false);
        }}
      />

      <ShareContactModal
        isOpen={isShareContactOpen}
        onClose={() => setIsShareContactOpen(false)}
        onShare={onShareContact}
      />

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={file => onSelectImages([file])}
      />
      <LocationShareModal
        isOpen={isLocationModalOpen}
        isLoading={isLocationLoading}
        onClose={() => {
          if (!isLocationLoading) {
            setIsLocationModalOpen(false);
          }
        }}
        onShareCurrent={() => void shareCurrentLocation()}
        onShareLive={duration => void shareLiveLocation(duration)}
      />
      <Input
        innerRef={nativeCameraInputRef}
        type="file"
        className="d-none"
        accept="image/*"
        capture="environment"
        onChange={onNativeCameraCapture}
      />

      <Reply
        reply={replyData}
        onSetReplyData={onSetReplyData}
        chatUserDetails={chatUserDetails}
      />
    </div>
  );
};

export default Index;
