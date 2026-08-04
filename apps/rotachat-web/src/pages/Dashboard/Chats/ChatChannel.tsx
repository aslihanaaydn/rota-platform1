import React from "react";
import { Link } from "react-router-dom";
import classnames from "classnames";
import { useTranslation } from "react-i18next";

// interface
import { ChannelTypes } from "../../../data/chat";

interface ChannelProps {
  channel: ChannelTypes;
  selectedChat: string | number;
  onSelectChat: (id: number | string, isChannel?: boolean) => void;
}
const ChatChannel = ({ channel, selectedChat, onSelectChat }: ChannelProps) => {
  const { t } = useTranslation();
  const unRead = channel.meta && channel.meta.unRead;
  const isSelectedChat: boolean =
    selectedChat && selectedChat === channel.id ? true : false;
  const onClick = () => {
    onSelectChat(channel.id, true);
  };

  return (
    <li
      className={classnames("group-chat-row", { active: isSelectedChat })}
      onClick={onClick}
    >
      <Link to="#" className={classnames({ "unread-msg-user": unRead })}>
        <div className="d-flex align-items-center">
          <div className="flex-shrink-0 avatar-xs me-2">
            <span className="avatar-title rounded-circle bg-soft-light text-dark">
              <i
                className={channel.automated ? "bx bx-bot" : "bx bx-hash"}
                aria-hidden="true"
              ></i>
            </span>
          </div>
          <div className="flex-grow-1 overflow-hidden">
            <p className="group-chat-name text-truncate mb-0">
              <span>{channel.name}</span>
              {(channel.automated || channel.isBotManaged) && (
                <span className="group-bot-badge badge bg-primary-subtle ms-2">
                  BOT
                </span>
              )}
            </p>
            <p className="group-chat-meta text-truncate mb-0">
              {channel.externalRef ||
                channel.sourceName ||
                t(
                  channel.automated || channel.isBotManaged
                    ? "chat.managedWorkGroup"
                    : "chat.groupConversation",
                )}
            </p>
          </div>
          {unRead && unRead !== 0 ? (
            <div className="flex-shrink-0 ms-2">
              <span className="badge badge-soft-dark rounded p-1">
                {unRead}
              </span>
            </div>
          ) : null}
        </div>
      </Link>
    </li>
  );
};

export default ChatChannel;
