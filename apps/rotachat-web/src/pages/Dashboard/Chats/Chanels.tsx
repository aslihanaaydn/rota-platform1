import React from "react";
import { useTranslation } from "react-i18next";

// interface
import { ChannelTypes } from "../../../data/chat";

import ChatChannel from "./ChatChannel";

interface ChanelsProps {
  channels: Array<ChannelTypes>;
  selectedChat: string | number;
  onSelectChat: (id: number | string, isChannel?: boolean) => void;
}
const Chanels = ({
  channels,
  selectedChat,
  onSelectChat,
}: ChanelsProps) => {
  const { t } = useTranslation();

  return (
    <>
      <div className="d-flex align-items-center px-4 mt-3 mb-2">
        <div className="flex-grow-1">
          <h4 className="mb-0 font-size-11 text-muted text-uppercase">
            {t("chat.workGroups")}
          </h4>
        </div>
      </div>
      <div className="chat-message-list">
        <ul className="list-unstyled chat-list chat-user-list mb-3">
          {(channels || []).map((channel: ChannelTypes, key: number) => (
            <ChatChannel
              channel={channel}
              key={key}
              selectedChat={selectedChat}
              onSelectChat={onSelectChat}
            />
          ))}
        </ul>
      </div>
    </>
  );
};

export default Chanels;
