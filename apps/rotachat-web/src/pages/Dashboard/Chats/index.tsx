import React, { useCallback, useEffect, useState } from "react";
import { createSelector } from "reselect";
import { Button, Form, Input } from "reactstrap";
import { UncontrolledTooltip } from "../../../components/StableReactstrap";
// hooks
import { useRedux } from "../../../hooks/index";

// actions
import {
  inviteContact,
  resetContacts,
  getFavourites,
  getDirectMessages,
  getChannels,
  addContacts,
  changeSelectedChat,
  getChatUserDetails,
  getChatUserConversations,
  getChannelDetails,
  getContacts,
  readConversation,
} from "../../../redux/actions";

// components
import AppSimpleBar from "../../../components/AppSimpleBar";
import InviteContactModal from "../../../components/InviteContactModal";
import AddButton from "../../../components/AddButton";
import ContactModal from "../../../components/ContactModal";
import ContactInvitationsModal from "../../../components/ContactInvitationsModal";

import Favourites from "./Favourites";
import DirectMessages from "./DirectMessages";
import Chanels from "./Chanels";
import Archive from "./Archive";
import {
  ContactInvitation,
  getContactInvitations,
  respondToContactInvitation,
} from "../../../api/contacts";
import { getChatSocket } from "../../../api/realtime";
import {
  showErrorNotification,
  showSuccessNotification,
} from "../../../helpers/notifications";
import { useTranslation } from "react-i18next";
import {
  ArchivedConversationPage,
  getArchivedConversationsPage,
} from "../../../api/chats";

interface IndexProps {}
type ChatListView = "groups" | "direct" | "archive";
const Index = (props: IndexProps) => {
  const { t } = useTranslation();
  // global store
  const { dispatch, useAppSelector } = useRedux();

  const errorData = createSelector(
    (state: any) => state.Contacts,
    (props: any) => props.Chats,
    (state, props) => ({
      isContactInvited: state.isContactInvited,
      favourites: props.favourites,
      directMessages: props.directMessages,
      channels: props.channels,
      isContactsAdded: props.isContactsAdded,
      selectedChat: props.selectedChat,
      isFavouriteContactToggled: props.isFavouriteContactToggled,
      isContactArchiveToggled: props.isContactArchiveToggled,
      chatUserDetails: props.chatUserDetails,
    }),
  );

  // Inside your component
  const {
    isContactInvited,
    favourites,
    directMessages,
    channels,
    isContactsAdded,
    selectedChat,
    isFavouriteContactToggled,
    isContactArchiveToggled,
    chatUserDetails,
  } = useAppSelector(errorData);
  const [invitations, setInvitations] = useState<ContactInvitation[]>([]);
  const [isInvitationsOpen, setIsInvitationsOpen] = useState(false);
  const [activeView, setActiveView] = useState<ChatListView>("groups");
  const [archiveContacts, setArchiveContacts] = useState<Array<any>>([]);
  const [archivePageInfo, setArchivePageInfo] = useState<
    ArchivedConversationPage["pageInfo"] | null
  >(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [processingInvitationId, setProcessingInvitationId] = useState<
    string | null
  >(null);

  const refreshInvitations = useCallback(async () => {
    try {
      setInvitations(await getContactInvitations());
    } catch (error: any) {
      showErrorNotification(
        String(error || t("contacts.invitationLoadFailed")),
      );
    }
  }, [t]);

  const loadArchivePage = useCallback(
    async (offset = 0) => {
      setArchiveLoading(true);
      try {
        const page = await getArchivedConversationsPage(offset);
        setArchiveContacts(current => {
          if (offset === 0) return page.items;
          const knownIds = new Set(current.map(item => item.id));
          return [
            ...current,
            ...page.items.filter(item => !knownIds.has(item.id)),
          ];
        });
        setArchivePageInfo(page.pageInfo);
      } catch (error: any) {
        showErrorNotification(String(error || t("chat.archiveLoadFailed")));
      } finally {
        setArchiveLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    refreshInvitations();
    const socket = getChatSocket();

    if (!socket) {
      return;
    }

    const handleNewInvitation = (invitation: any) => {
      refreshInvitations();
      showSuccessNotification(
        t("contacts.invitationReceived", {
          name: invitation?.sender?.username || t("contacts.aUser"),
        }),
      );
    };
    const handleUpdatedInvitation = () => refreshInvitations();

    socket.on("contact:invitation:new", handleNewInvitation);
    socket.on("contact:invitation:updated", handleUpdatedInvitation);
    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off("contact:invitation:new", handleNewInvitation);
      socket.off("contact:invitation:updated", handleUpdatedInvitation);
    };
  }, [refreshInvitations, t]);

  const respondToInvitation = async (
    invitationId: string,
    status: "accepted" | "declined",
  ) => {
    try {
      setProcessingInvitationId(invitationId);
      await respondToContactInvitation(invitationId, status);
      setInvitations(current =>
        current.filter(invitation => invitation.id !== invitationId),
      );
      dispatch(getContacts());
      dispatch(getDirectMessages());
      if (status === "accepted") {
        setActiveView("direct");
      }
      showSuccessNotification(
        t(
          status === "accepted"
            ? "contacts.invitationAccepted"
            : "contacts.invitationDeclined",
        ),
      );
    } catch (error: any) {
      showErrorNotification(
        String(error || t("contacts.invitationUpdateFailed")),
      );
    } finally {
      setProcessingInvitationId(null);
    }
  };

  // get data

  useEffect(() => {
    dispatch(getFavourites());
    dispatch(getDirectMessages());
    dispatch(getChannels());
    dispatch(getContacts());
  }, [dispatch]);
  useEffect(() => {
    if (isFavouriteContactToggled) {
      dispatch(getFavourites());
      dispatch(getDirectMessages());
      dispatch(getChatUserDetails(chatUserDetails.id));
    }
  }, [dispatch, isFavouriteContactToggled, chatUserDetails.id]);

  /*
  invite contact modal handeling
  */
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const openModal = () => {
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
  };

  /*
  onInvite handeling
  */
  const onInviteContact = (data: any) => {
    dispatch(inviteContact(data));
  };
  useEffect(() => {
    if (isContactInvited) {
      setIsOpen(false);
      setTimeout(() => {
        dispatch(resetContacts("isContactInvited", false));
      }, 1000);
    }
  }, [dispatch, isContactInvited]);

  /*
  contact add handeling
  */
  const [isOpenAddContact, setIsOpenAddContact] = useState<boolean>(false);
  const openAddContactModal = () => {
    setIsOpenAddContact(true);
  };
  const closeAddContactModal = () => {
    setIsOpenAddContact(false);
  };
  const onAddContact = (contacts: Array<string | number>) => {
    dispatch(addContacts(contacts));
  };
  useEffect(() => {
    if (isContactsAdded) {
      setIsOpenAddContact(false);
      dispatch(getDirectMessages());
      dispatch(getContacts());
    }
  }, [dispatch, isContactsAdded]);

  /*
  select chat handeling :
    get conversations
    get chat user details
  */

  const onSelectChat = (id: string | number, isChannel?: boolean) => {
    if (isChannel) {
      dispatch(getChannelDetails(id));
    } else {
      dispatch(getChatUserDetails(id));
    }
    dispatch(readConversation(id));
    dispatch(getChatUserConversations(id));
    dispatch(changeSelectedChat(id));
  };

  /*
  tab handeling
  */
  /*
  archive contacts
  */
  useEffect(() => {
    void loadArchivePage(0);
  }, [loadArchivePage]);
  useEffect(() => {
    if (isContactArchiveToggled) {
      void loadArchivePage(0);
      dispatch(getFavourites());
      dispatch(getDirectMessages());
      dispatch(getChannels());
      dispatch(getChatUserDetails(chatUserDetails.id));
    }
  }, [dispatch, isContactArchiveToggled, chatUserDetails.id, loadArchivePage]);

  //serach recent user
  const searchUsers = () => {
    var li, a, i, txtValue: any;
    const inputValue: any = document.getElementById("serachChatUser");
    const filter: any = inputValue.value.toUpperCase();
    const ul: any = document.querySelector(".chat-room-list");
    if (!ul) return;
    li = ul.getElementsByTagName("li");
    for (i = 0; i < li.length; i++) {
      a = li[i].getElementsByTagName("a")[0];
      txtValue = a.textContent || a.innerText;
      if (txtValue.toUpperCase().indexOf(filter) > -1) {
        li[i].style.display = "";
      } else {
        li[i].style.display = "none";
      }
    }
  };

  return (
    <>
      <div>
        <div className="px-4 pt-4">
          <div className="d-flex align-items-start">
            <div className="flex-grow-1">
              <h4 className="mb-4">{t("chat.title")}</h4>
            </div>
            <div className="flex-shrink-0 d-flex align-items-center gap-2">
              <div id="contact-invitations" className="position-relative">
                <Button
                  type="button"
                  color="light"
                  className="btn-sm"
                  aria-label={t("chat.openInvitations")}
                  onClick={() => setIsInvitationsOpen(true)}
                >
                  <i className="bx bx-envelope font-size-16"></i>
                </Button>
                {invitations.length > 0 && (
                  <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                    {invitations.length}
                  </span>
                )}
              </div>
              <UncontrolledTooltip
                target="contact-invitations"
                placement="bottom"
              >
                {t("chat.invitations")}
              </UncontrolledTooltip>
              <div id="add-contact">
                {/* Button trigger modal */}
                <AddButton
                  ariaLabel={t("chat.addContact")}
                  onClick={openModal}
                />
              </div>
              <UncontrolledTooltip target="add-contact" placement="bottom">
                {t("chat.addContact")}
              </UncontrolledTooltip>
            </div>
          </div>
          <Form>
            <div className="input-group mb-3">
              <Input
                onKeyUp={searchUsers}
                id="serachChatUser"
                type="text"
                className="form-control bg-light border-0 pe-0"
                placeholder={t("chat.searchPlaceholder")}
                aria-label={t("chat.searchChats")}
              />
              <Button
                color="light"
                type="button"
                id="searchbtn-addon"
                aria-label={t("chat.searchChats")}
              >
                <i className="bx bx-search align-middle"></i>
              </Button>
            </div>
          </Form>
          <div
            className="chat-view-switcher"
            role="tablist"
            aria-label={t("chat.conversationViews")}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "groups"}
              className={activeView === "groups" ? "active" : ""}
              onClick={() => setActiveView("groups")}
            >
              <i className="bx bx-group" aria-hidden="true" />
              <span>{t("chat.groups")}</span>
              <span className="chat-view-count">{channels?.length || 0}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "direct"}
              className={activeView === "direct" ? "active" : ""}
              onClick={() => setActiveView("direct")}
            >
              <i className="bx bx-user" aria-hidden="true" />
              <span>{t("chat.direct")}</span>
              <span className="chat-view-count">
                {directMessages?.length || 0}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-label={t("chat.archived")}
              aria-selected={activeView === "archive"}
              className="chat-view-icon"
              onClick={() => setActiveView("archive")}
            >
              <i className="bx bx-archive" aria-hidden="true" />
            </button>
          </div>
        </div>{" "}
        {/* .p-4 */}
        <AppSimpleBar className="chat-room-list">
          {/* Start chat-message-list */}
          {activeView === "groups" && (
            <Chanels
              channels={channels}
              selectedChat={selectedChat}
              onSelectChat={onSelectChat}
            />
          )}
          {activeView === "direct" && (
            <>
              <Favourites
                users={favourites}
                selectedChat={selectedChat}
                onSelectChat={onSelectChat}
              />
              <DirectMessages
                users={directMessages}
                openAddContact={openAddContactModal}
                selectedChat={selectedChat}
                onSelectChat={onSelectChat}
              />
            </>
          )}
          {activeView === "archive" && (
            <Archive
              archiveContacts={archiveContacts}
              selectedChat={selectedChat}
              onSelectChat={onSelectChat}
              hasMore={archivePageInfo?.hasMore ?? false}
              loading={archiveLoading}
              onLoadMore={() => {
                if (archivePageInfo?.hasMore && !archiveLoading) {
                  void loadArchivePage(
                    archivePageInfo.offset + archivePageInfo.limit,
                  );
                }
              }}
            />
          )}

          {/* End chat-message-list */}
        </AppSimpleBar>
      </div>
      {/* add group Modal */}

      {/* add contact modal */}
      {isOpen && (
        <InviteContactModal
          isOpen={isOpen}
          onClose={closeModal}
          onInvite={onInviteContact}
        />
      )}

      {isOpenAddContact && (
        <ContactModal
          isOpen={isOpenAddContact}
          onClose={closeAddContactModal}
          onAddContact={onAddContact}
        />
      )}

      <ContactInvitationsModal
        isOpen={isInvitationsOpen}
        invitations={invitations}
        processingId={processingInvitationId}
        onClose={() => setIsInvitationsOpen(false)}
        onRespond={respondToInvitation}
      />
    </>
  );
};

export default Index;
