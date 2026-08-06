import React, { useEffect, useRef } from "react";
import { Spinner } from "reactstrap";
import { useTranslation } from "react-i18next";

// component
import ChatUser from "./ChatUser";
import ChatChannel from "./ChatChannel";

interface ArchiveProps {
  archiveContacts: any;
  selectedChat: string | number;
  onSelectChat: (id: number | string) => void;
  hasMore?: boolean;
  loading?: boolean;
  onLoadMore?: () => void;
}
const Archive = ({
  archiveContacts,
  selectedChat,
  onSelectChat,
  hasMore = false,
  loading = false,
  onLoadMore,
}: ArchiveProps) => {
  const { t } = useTranslation();
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (
      !target ||
      !hasMore ||
      loading ||
      !onLoadMore ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, onLoadMore]);

  return (
    <>
      <h5 className="mb-3 px-4 mt-4 font-size-11 text-muted text-uppercase">
        {t("chat.archived")}
      </h5>

      <div className="chat-message-list">
        <ul className="list-unstyled chat-list chat-user-list">
          {(archiveContacts || []).map((chat: any) => {
            if (chat.isChannel) {
              return (
                <ChatChannel
                  channel={chat}
                  key={chat.id}
                  selectedChat={selectedChat}
                  onSelectChat={onSelectChat}
                />
              );
            } else {
              return (
                <ChatUser
                  user={chat}
                  key={chat.id}
                  selectedChat={selectedChat}
                  onSelectChat={onSelectChat}
                />
              );
            }
          })}
        </ul>
        {(hasMore || loading) && (
          <div
            ref={loadMoreRef}
            className="d-flex justify-content-center py-3"
            aria-label={loading ? t("common.loading") : undefined}
          >
            {loading && <Spinner size="sm" />}
          </div>
        )}
      </div>
    </>
  );
};

export default Archive;
