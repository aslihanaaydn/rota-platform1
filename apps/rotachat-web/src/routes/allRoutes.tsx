import { lazy, type LazyExoticComponent, type ComponentType } from "react";

const Root = lazy(() => import("../pages/Root/index"));
const Login = lazy(() => import("../pages/Authentication/Login"));
const Logout = lazy(() => import("../pages/Authentication/Logout"));
const Register = lazy(() => import("../pages/Authentication/Register"));
const RecoverPassword = lazy(
  () => import("../pages/Authentication/RecoverPassword"),
);
const ChangePassword = lazy(
  () => import("../pages/Authentication/ChangePassword"),
);
const LockScreen = lazy(() => import("../pages/Authentication/LockScreen"));
const EmbedConversation = lazy(() => import("../pages/EmbedConversation"));
const Dashboard = lazy(() => import("../pages/Dashboard/index"));
const StarterPage = lazy(() => import("../pages/StarterPage/index"));

interface RouteProps {
  path: string;
  Component: LazyExoticComponent<ComponentType>;
  exact?: boolean;
  plain?: boolean;
}

const publicRoutes: Array<RouteProps> = [
  { path: "/auth-login", Component: Login },
  { path: "/auth-register", Component: Register },
  { path: "/auth-recoverpw", Component: RecoverPassword },
  { path: "/auth-changepassword", Component: ChangePassword },
  { path: "/auth-lock-screen", Component: LockScreen },
  { path: "/logout", Component: Logout },
  {
    path: "/embed/conversations/:conversationId",
    Component: EmbedConversation,
    plain: true,
  },
];

const privateRoutes: Array<RouteProps> = [
  { path: "/pages-starter", Component: StarterPage },
  { path: "/dashboard", Component: Dashboard },
  { path: "/", Component: Root },
];

export { publicRoutes, privateRoutes };
