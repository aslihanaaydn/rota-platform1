export interface LinkSegment {
  text: string;
  isLink: boolean;
  href?: string;
  type?: "web" | "email" | "phone";
}

const LINK_PATTERN =
  /(?:https?:\/\/|www\.)[^\s<>{}\[\]"']+|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}|(?:\+?\d|\(\d)[\d\s().-]{7,}\d/gi;
const TRAILING_PUNCTUATION = /[.,!?;:\]\}]$/;
const EMAIL_PATTERN =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const DATE_LIKE_PATTERN = /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?:\s|$)/;

const splitTrailingPunctuation = (value: string) => {
  let linkText = value;
  let trailingText = "";

  while (TRAILING_PUNCTUATION.test(linkText)) {
    trailingText = `${linkText.slice(-1)}${trailingText}`;
    linkText = linkText.slice(0, -1);
  }

  while (
    linkText.endsWith(")") &&
    (linkText.match(/\(/g)?.length ?? 0) < (linkText.match(/\)/g)?.length ?? 0)
  ) {
    trailingText = `)${trailingText}`;
    linkText = linkText.slice(0, -1);
  }

  return { linkText, trailingText };
};

const normalizeHttpUrl = (value: string) => {
  const candidate = value.toLocaleLowerCase().startsWith("www.")
    ? `https://${value}`
    : value;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
};

const normalizeEmail = (value: string) =>
  EMAIL_PATTERN.test(value) && !value.includes("..") ? `mailto:${value}` : null;

const normalizePhone = (value: string) => {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  const hasFormatting = /[\s().-]/.test(trimmed);
  const isCompactTurkishNumber =
    /^5\d{9}$/.test(digits) || /^0\d{10}$/.test(digits);

  if (
    digits.length < 10 ||
    digits.length > 15 ||
    DATE_LIKE_PATTERN.test(trimmed) ||
    (!trimmed.startsWith("+") && !hasFormatting && !isCompactTurkishNumber)
  ) {
    return null;
  }

  return `tel:${trimmed.startsWith("+") ? "+" : ""}${digits}`;
};

const normalizeLink = (value: string) => {
  if (/^(?:https?:\/\/|www\.)/i.test(value)) {
    const href = normalizeHttpUrl(value);
    return href ? { href, type: "web" as const } : null;
  }

  if (value.includes("@")) {
    const href = normalizeEmail(value);
    return href ? { href, type: "email" as const } : null;
  }

  const href = normalizePhone(value);
  return href ? { href, type: "phone" as const } : null;
};

const hasInvalidPhoneBoundary = (
  text: string,
  matchIndex: number,
  matchLength: number,
) => {
  const characterBefore = text[matchIndex - 1];
  const characterAfter = text[matchIndex + matchLength];
  return Boolean(
    characterBefore?.match(/[a-z0-9_@]/i) ||
    characterAfter?.match(/[a-z0-9_@]/i),
  );
};

export const tokenizeLinks = (text: string): LinkSegment[] => {
  const segments: LinkSegment[] = [];
  let plainTextStart = 0;

  for (const match of text.matchAll(LINK_PATTERN)) {
    const matchIndex = match.index ?? 0;
    const { linkText, trailingText } = splitTrailingPunctuation(match[0]);
    const normalized = normalizeLink(linkText);

    if (
      !normalized ||
      !linkText ||
      (normalized.type === "phone" &&
        hasInvalidPhoneBoundary(text, matchIndex, match[0].length))
    ) {
      continue;
    }

    if (plainTextStart < matchIndex) {
      segments.push({
        text: text.slice(plainTextStart, matchIndex),
        isLink: false,
      });
    }

    segments.push({
      text: linkText,
      isLink: true,
      href: normalized.href,
      type: normalized.type,
    });
    if (trailingText) {
      segments.push({ text: trailingText, isLink: false });
    }
    plainTextStart = matchIndex + match[0].length;
  }

  if (plainTextStart < text.length) {
    segments.push({ text: text.slice(plainTextStart), isLink: false });
  }

  return segments.length > 0 ? segments : [{ text, isLink: false }];
};
