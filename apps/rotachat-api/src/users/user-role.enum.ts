export enum UserRole {
  Admin = "admin",
  User = "user",
}

export function toChatUserRole(role: string): UserRole {
  if (role === "admin" || role === "superadmin") return UserRole.Admin;
  return UserRole.User;
}
