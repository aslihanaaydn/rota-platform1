import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import config from "../../config";
import { translateKnownSystemMessage } from "../../utils/systemMessages";
import LinkedText from "../../components/LinkedText";
import "./embed-conversation.scss";

interface EmbedUser {
  id: string;
  username: string;
  profileImage: string | null;
  isBot: boolean;
}

interface EmbedMessage {
  id: string;
  senderId: string | null;
  content: string;
  messageType: "user" | "system";
  createdAt: string;
  updatedAt: string | null;
  deletedAt: string | null;
  attachments?: Array<{ id: string; fileName: string }>;
}

interface EmbedPayload {
  conversation: {
    id: string;
    name: string | null;
    description: string | null;
    sourceName: string | null;
    status: "active" | "closed" | "archived";
    participants: Array<{ userId: string }>;
  };
  messages: {
    items: EmbedMessage[];
    pageInfo: { nextBefore: string | null; hasMore: boolean };
  };
  users: EmbedUser[];
  currentUserId: string;
  readOnly: true;
}

const tokenStorageKey = (conversationId: string) =>
  `rotachat:embed:${conversationId}`;

const readEmbedToken = (conversationId: string) => {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const fragmentToken = fragment.get("token");

  if (fragmentToken) {
    sessionStorage.setItem(tokenStorageKey(conversationId), fragmentToken);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
    return fragmentToken;
  }

  return sessionStorage.getItem(tokenStorageKey(conversationId));
};

const mergeMessages = (current: EmbedMessage[], incoming: EmbedMessage[]) => {
  const messages = new Map(current.map(message => [message.id, message]));
  incoming.forEach(message => messages.set(message.id, message));
  return Array.from(messages.values()).sort(
    (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
};

const EmbedConversation = () => {
  const { t, i18n } = useTranslation();
  const { conversationId = "" } = useParams();
  const [token] = useState(() => readEmbedToken(conversationId));
  const [payload, setPayload] = useState<EmbedPayload | null>(null);
  const [messages, setMessages] = useState<EmbedMessage[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usersById = useMemo(
    () => new Map(payload?.users.map(user => [user.id, user]) ?? []),
    [payload?.users],
  );

  const loadConversation = useCallback(
    async (before?: string) => {
      if (!conversationId || !token) {
        setError(t("embed.invalidLink"));
        setLoading(false);
        return;
      }

      if (before) {
        setLoadingOlder(true);
      }

      try {
        const query = new URLSearchParams({ limit: "100" });
        if (before) query.set("before", before);
        const response = await fetch(
          `${config.API_URL}/embed/conversations/${conversationId}?${query}`,
          { headers: { Authorization: `Embed ${token}` } },
        );
        const body = await response.json().catch(() => null);

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            sessionStorage.removeItem(tokenStorageKey(conversationId));
            setPayload(null);
            setMessages([]);
          }
          throw new Error(body?.message || t("embed.loadFailed"));
        }

        const data = (body?.data ?? body) as EmbedPayload;
        setPayload(data);
        setMessages(current =>
          before
            ? mergeMessages(data.messages.items, current)
            : mergeMessages(current, data.messages.items),
        );
        setNextBefore(data.messages.pageInfo.nextBefore);
        setHasMore(data.messages.pageInfo.hasMore);
        setError(null);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : t("embed.loadFailed"),
        );
      } finally {
        setLoading(false);
        setLoadingOlder(false);
      }
    },
    [conversationId, t, token],
  );

  useEffect(() => {
    void loadConversation();
    const refreshTimer = window.setInterval(
      () => void loadConversation(),
      5_000,
    );
    return () => window.clearInterval(refreshTimer);
  }, [loadConversation]);

  const formatTime = (value: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));

  if (loading) {
    return (
      <main className="embed-conversation embed-conversation--centered">
        <div className="spinner-border text-success" role="status" />
        <span>{t("common.loading")}</span>
      </main>
    );
  }

  if (!payload) {
    return (
      <main className="embed-conversation embed-conversation--centered">
        <i className="bx bx-error-circle embed-conversation__error-icon" />
        <h1>{t("embed.unavailable")}</h1>
        <p>{error || t("embed.invalidLink")}</p>
      </main>
    );
  }

  return (
    <main className="embed-conversation">
      <header className="embed-conversation__header">
        <div className="embed-conversation__identity">
          <div className="embed-conversation__mark" aria-hidden="true">
            RC
          </div>
          <div className="embed-conversation__title">
            <h1>{payload.conversation.name || t("embed.unnamedGroup")}</h1>
            <div className="embed-conversation__meta">
              <span
                className={`embed-conversation__status is-${payload.conversation.status}`}
              >
                {t(`embed.status.${payload.conversation.status}`)}
              </span>
              <span>
                {t("embed.participantCount", {
                  count: payload.conversation.participants.length,
                })}
              </span>
              {payload.conversation.sourceName && (
                <span>{payload.conversation.sourceName}</span>
              )}
            </div>
          </div>
        </div>
        <div className="embed-conversation__actions">
          <span className="embed-conversation__readonly">
            <i className="bx bx-lock-alt" aria-hidden="true" />
            {t("embed.readOnly")}
          </span>
          <button
            type="button"
            className="embed-conversation__refresh"
            onClick={() => void loadConversation()}
            title={t("embed.refresh")}
            aria-label={t("embed.refresh")}
          >
            <i className="bx bx-refresh" aria-hidden="true" />
          </button>
        </div>
      </header>

      {payload.conversation.description && (
        <div className="embed-conversation__description">
          {payload.conversation.description}
        </div>
      )}

      <section
        className="embed-conversation__messages"
        aria-label={t("embed.messageHistory")}
      >
        {hasMore && nextBefore && (
          <button
            type="button"
            className="embed-conversation__older"
            disabled={loadingOlder}
            onClick={() => void loadConversation(nextBefore)}
          >
            <i className="bx bx-history" aria-hidden="true" />
            {loadingOlder ? t("common.loading") : t("embed.loadOlder")}
          </button>
        )}

        {messages.length === 0 ? (
          <div className="embed-conversation__empty">
            <i className="bx bx-message-square-dots" aria-hidden="true" />
            <span>{t("embed.noMessages")}</span>
          </div>
        ) : (
          messages.map(message => {
            const sender = message.senderId
              ? usersById.get(message.senderId)
              : undefined;
            const isOwnMessage = message.senderId === payload.currentUserId;

            if (message.messageType === "system") {
              return (
                <div className="embed-conversation__system" key={message.id}>
                  <span>
                    <LinkedText
                      text={translateKnownSystemMessage(message.content, t)}
                    />
                  </span>
                  <time dateTime={message.createdAt}>
                    {formatTime(message.createdAt)}
                  </time>
                </div>
              );
            }

            return (
              <article
                className={`embed-message${isOwnMessage ? " is-own" : ""}`}
                key={message.id}
              >
                <div className="embed-message__avatar" aria-hidden="true">
                  {sender?.profileImage ? (
                    <img src={sender.profileImage} alt="" />
                  ) : (
                    (sender?.username || "?").slice(0, 1).toUpperCase()
                  )}
                </div>
                <div className="embed-message__body">
                  <div className="embed-message__author">
                    <strong>
                      {sender?.username || t("embed.unknownUser")}
                    </strong>
                    {sender?.isBot && <span>{t("embed.bot")}</span>}
                    <time dateTime={message.createdAt}>
                      {formatTime(message.createdAt)}
                    </time>
                  </div>
                  <div className="embed-message__bubble">
                    {message.deletedAt ? (
                      t("embed.deletedMessage")
                    ) : (
                      <LinkedText
                        text={
                          sender?.isBot
                            ? translateKnownSystemMessage(message.content, t)
                            : message.content
                        }
                      />
                    )}
                    {!message.deletedAt && message.updatedAt && (
                      <small>{t("embed.edited")}</small>
                    )}
                    {!message.deletedAt &&
                      Boolean(message.attachments?.length) && (
                        <ul className="embed-message__attachments">
                          {message.attachments?.map(attachment => (
                            <li key={attachment.id}>
                              <i
                                className="bx bx-paperclip"
                                aria-hidden="true"
                              />
                              {attachment.fileName}
                            </li>
                          ))}
                        </ul>
                      )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {error && payload && (
        <div className="embed-conversation__notice" role="status">
          {error}
        </div>
      )}
    </main>
  );
};

export default EmbedConversation;
