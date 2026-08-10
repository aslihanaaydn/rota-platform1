type Translate = (
  key: string,
  options?: Record<string, string | number>,
) => string;

const localizeUsername = (username: string, t: Translate) =>
  username === "A user" ? t("system.unknownUser") : username;

const knownWorkStatuses = new Set([
  "pending",
  "staffing",
  "accepted",
  "en_route",
  "on_site",
  "paused",
  "completed_pending_approval",
  "completed",
  "cancelled",
  "active",
  "archived",
]);

const knownWorkFields = new Set([
  "title",
  "description",
  "region",
  "province",
  "siteId",
  "mapPinCode",
  "address",
  "latitude",
  "longitude",
  "requiredPersonnelCount",
  "vehicleRequired",
  "operator",
  "workType",
]);

const localizeWorkStatus = (status: string, t: Translate) =>
  knownWorkStatuses.has(status) ? t(`system.workStatus.${status}`) : status;

const localizeWorkField = (field: string, t: Translate) =>
  knownWorkFields.has(field) ? t(`system.workField.${field}`) : field;

const localizeWorkValue = (value: string, t: Translate) => {
  if (value === "bos") return t("system.emptyValue");
  if (value === "true" || value === "false") {
    return t(`system.boolean.${value}`);
  }
  return localizeWorkStatus(value, t);
};

const translateKnownAutomationMessage = (
  content: string,
  t: Translate,
): string | null => {
  const claim = content.match(
    /^(.+?) isi kabul etti(?: ve ekibe katildi)?\.(?: Ekip: (\d+)\/(\d+)\.)?(?: Arac: (.+?)\.)?$/,
  );
  if (claim) {
    const [, personnel, assigned, required, vehicle] = claim;
    if (assigned && required) {
      return vehicle
        ? t("system.workJoinedTeamWithVehicle", {
            personnel,
            assigned,
            required,
            vehicle,
          })
        : t("system.workJoinedTeam", { personnel, assigned, required });
    }
    return vehicle
      ? t("system.workClaimedWithVehicle", { personnel, vehicle })
      : t("system.workClaimed", { personnel });
  }

  const withdrawal = content.match(
    /^(.+?) ekip tamamlanmadan isten cekildi\.$/,
  );
  if (withdrawal) {
    return t("system.workAssignmentWithdrawn", { personnel: withdrawal[1] });
  }

  const exactMessages: Record<string, string> = {
    "Is emri ayrintilari guncellendi ve yeniden onay bekleniyor.":
      "system.workUpdatedForReapproval",
    "Personel is emri degisikliklerini onayladi.":
      "system.reapprovalApproved",
    "Personel is emri degisikliklerini reddetti; is yeniden bekleyenler havuzuna alindi.":
      "system.reapprovalRejected",
    "Is sorumlu tarafindan tamamlandi ve sohbet arsivlendi.":
      "system.workCompletedArchived",
    "Is iptal edildi ve sohbet arsivlendi.":
      "system.workCancelledArchived",
  };
  if (exactMessages[content]) return t(exactMessages[content]);

  const statusChange = content.match(/^Is durumu degisti: (.+?) -> (.+)$/);
  if (statusChange) {
    return t("system.workStatusChanged", {
      previous: localizeWorkStatus(statusChange[1], t),
      next: localizeWorkStatus(statusChange[2], t),
    });
  }

  const updatePrefix = "Is emri guncellendi. ";
  if (content.startsWith(updatePrefix)) {
    const details = content
      .slice(updatePrefix.length)
      .split("; ")
      .map(detail => {
        const change = detail.match(/^([^:]+): (.*?) -> (.*)$/);
        if (!change) return detail;
        return t("system.workChange", {
          field: localizeWorkField(change[1], t),
          previous: localizeWorkValue(change[2], t),
          next: localizeWorkValue(change[3], t),
        });
      })
      .join("; ");
    return t("system.workUpdated", { details });
  }

  return null;
};

export const translateKnownSystemMessage = (
  content: string,
  t: Translate,
): string => {
  const automationMessage = translateKnownAutomationMessage(content, t);
  if (automationMessage) return automationMessage;

  let translated = content;

  translated = translated.replace(
    /Group name changed from "([^"]+)" to "([^"]+)"\./g,
    (_match, oldName: string, newName: string) =>
      t("system.nameChanged", { oldName, newName }),
  );
  translated = translated.replace(
    /Group "([^"]+)" was created\./g,
    (_match, name: string) => t("system.groupCreated", { name }),
  );
  translated = translated.replace(
    /(.+?) joined through automation\./g,
    (_match, users: string) => t("system.automationJoined", { users }),
  );
  translated = translated.replace(
    /Group description was updated\./g,
    t("system.descriptionUpdated"),
  );
  translated = translated.replace(
    /Members can now send messages\./g,
    t("system.membersCanSend"),
  );
  translated = translated.replace(
    /Only group management can send messages\./g,
    t("system.managementOnly"),
  );
  translated = translated.replace(
    /Members can now leave the group\./g,
    t("system.membersCanLeave"),
  );
  translated = translated.replace(
    /Members can no longer leave the group\./g,
    t("system.membersCannotLeave"),
  );
  translated = translated.replace(
    /Group status changed to (active|closed|archived)\./g,
    (_match, status: string) =>
      t("system.statusChanged", {
        status: t(`system.status.${status}`),
      }),
  );
  translated = translated.replace(
    /(.+?) is now the group owner\./g,
    (_match, username: string) =>
      t("system.ownerChanged", {
        username: localizeUsername(username, t),
      }),
  );
  translated = translated.replace(
    /(.+?) is now a (manager|member)\./g,
    (_match, username: string, role: string) =>
      t("system.roleChanged", {
        username: localizeUsername(username, t),
        role: t(`system.role.${role}`),
      }),
  );
  translated = translated.replace(
    /(.+?) left the group\./g,
    (_match, username: string) =>
      t("system.leftGroup", {
        username: localizeUsername(username, t),
      }),
  );
  translated = translated.replace(
    /(.+?) joined the group\./g,
    (_match, username: string) =>
      t("system.joinedGroup", {
        username: localizeUsername(username, t),
      }),
  );
  translated = translated.replace(
    /(.+?) was removed from the group\./g,
    (_match, username: string) =>
      t("system.removedGroup", {
        username: localizeUsername(username, t),
      }),
  );

  return translated;
};
