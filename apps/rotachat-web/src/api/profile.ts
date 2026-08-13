import { APIClient } from "./apiCore";
import { getCurrentAuthUser } from "./backendAdapters";
import { settings } from "../data/settings";
import {
  getOperationsContext,
  type RotaOperationsContext,
} from "./operations";

const api = new APIClient();

const syncAuthUser = (user: any) => {
  const current = getCurrentAuthUser();
  const nextUser = { ...current, ...user };
  localStorage.setItem("authUser", JSON.stringify(nextUser));
  window.dispatchEvent(
    new CustomEvent("ello:profile-updated", { detail: nextUser }),
  );
  return nextUser;
};

const getMyProfile = () => api.get("/users/me");

const updateMyProfile = (updates: Record<string, unknown>) =>
  api.patch("/users/me", updates).then(syncAuthUser);

const toBasicDetails = (
  user: any,
  operationsContext?: RotaOperationsContext | null,
) => {
  const username = user?.username || "User";

  return {
    username,
    role: user?.role || "user",
    chatRole: user?.role || "user",
    accountId: user?.id || "",
    platformRole: operationsContext?.platformRole,
    personnelId: operationsContext?.personnelId,
    region: operationsContext?.region,
    province: operationsContext?.province,
    siteId: operationsContext?.siteId,
    globalScope: operationsContext?.globalScope,
    canClaim: operationsContext?.canClaim,
    about: user?.about || "",
    firstName: username,
    lastName: "",
    title: user?.role === "admin" ? "Administrator" : "Member",
    description: user?.about || "",
    fullName: username,
    email: user?.email || "",
    location: user?.location || "",
    avatar: user?.profileImage || "",
    profile: user?.profileImage || "",
    coverImage: "",
  };
};

const getProfileDetails = async () => {
  const [user, operationsContext] = await Promise.all([
    getMyProfile(),
    getOperationsContext().catch(() => null),
  ]);

  return {
    basicDetails: {
      ...toBasicDetails(user, operationsContext),
    },
    media: { total: 0, list: [] },
    attachedFiles: { total: 0, list: [] },
  };
};

const getSettings = async () => {
  const [user, operationsContext] = await Promise.all([
    getMyProfile(),
    getOperationsContext().catch(() => null),
  ]);
  return {
    ...settings,
    basicDetails: toBasicDetails(user, operationsContext),
  };
};
const updateSettings = (field: string, value: any) => {
  return Promise.resolve({ field, value });
};

export {
  getMyProfile,
  getProfileDetails,
  getSettings,
  updateMyProfile,
  updateSettings,
};
