interface MessageNotificationOptions {
  content?: string;
  isMuted: boolean;
  username?: string;
}

export const shouldShowMessageNotification = ({
  content,
  isMuted,
  username,
}: MessageNotificationOptions) => {
  if (!isMuted) {
    return true;
  }

  if (!content || !username) {
    return false;
  }

  return content
    .toLocaleLowerCase()
    .includes(`@${username.toLocaleLowerCase()}`);
};
