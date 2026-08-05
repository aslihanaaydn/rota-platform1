import { toChatUserRole, UserRole } from "./user-role.enum";

describe("toChatUserRole", () => {
  it.each(["admin", "superadmin"])(
    "maps %s to the RotaChat global admin role",
    (role) => {
      expect(toChatUserRole(role)).toBe(UserRole.Admin);
    },
  );

  it.each(["user", "field_manager", "province_manager", "region_manager"])(
    "maps %s to a regular RotaChat user",
    (role) => {
      expect(toChatUserRole(role)).toBe(UserRole.User);
    },
  );
});
