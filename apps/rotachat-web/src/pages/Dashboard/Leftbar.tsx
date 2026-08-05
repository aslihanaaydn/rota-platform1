import React, { lazy, Suspense } from "react";
import { TabContent, TabPane } from "reactstrap";
import Loader from "../../components/Loader";

// hooks
import { useRedux } from "../../hooks/index";
import { createSelector } from "reselect";
// constants
import { TABS } from "../../constants/index";

const Profile = lazy(() => import("./Profile/index"));
const Chats = lazy(() => import("./Chats/index"));
const Contacts = lazy(() => import("./Contacts/index"));
const Calls = lazy(() => import("./Calls/index"));
const Bookmark = lazy(() => import("./Bookmark/index"));
const Settings = lazy(() => import("./Settings/index"));
const Support = lazy(() => import("./Support/index"));

interface LeftbarProps {}
const Leftbar = (props: LeftbarProps) => {
  // global store
  const { useAppSelector } = useRedux();

  // const { activeTab } = useAppSelector(state => ({
  //   activeTab: state.Layout.activeTab,
  // }));
  const errorData = createSelector(
    (state: any) => state.Layout,
    state => ({
      activeTab: state.activeTab,
    }),
  );
  // Inside your component
  const { activeTab } = useAppSelector(errorData);

  const renderActiveTab = () => {
    switch (activeTab) {
      case TABS.USERS:
        return <Profile />;
      case TABS.CONTACTS:
        return <Contacts />;
      case TABS.CALLS:
        return <Calls />;
      case TABS.BOOKMARK:
        return <Bookmark />;
      case TABS.SUPPORT:
        return <Support />;
      case TABS.SETTINGS:
        return <Settings />;
      case TABS.CHAT:
      default:
        return <Chats />;
    }
  };

  return (
    <div className="chat-leftsidebar">
      <Suspense fallback={<Loader />}>
        <TabContent activeTab={activeTab}>
          <TabPane tabId={activeTab} role="tabpanel">
            {renderActiveTab()}
          </TabPane>
        </TabContent>
      </Suspense>
    </div>
  );
};

export default Leftbar;
