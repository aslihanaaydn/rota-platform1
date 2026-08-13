import { describe, expect, it } from "vitest";

import { tokenizeLinks } from "./links";

describe("tokenizeLinks", () => {
  it("turns http links into safe link segments", () => {
    expect(tokenizeLinks("Bak: https://example.com/path?q=1")).toEqual([
      { text: "Bak: ", isLink: false },
      {
        text: "https://example.com/path?q=1",
        isLink: true,
        href: "https://example.com/path?q=1",
        type: "web",
      },
    ]);
  });

  it("adds https to www links and leaves sentence punctuation outside", () => {
    expect(tokenizeLinks("www.example.com/test, tamam.")).toEqual([
      {
        text: "www.example.com/test",
        isLink: true,
        href: "https://www.example.com/test",
        type: "web",
      },
      { text: ",", isLink: false },
      { text: " tamam.", isLink: false },
    ]);
  });

  it("keeps balanced parentheses in URLs", () => {
    expect(tokenizeLinks("https://example.com/wiki/Test_(page)")).toEqual([
      {
        text: "https://example.com/wiki/Test_(page)",
        isLink: true,
        href: "https://example.com/wiki/Test_(page)",
        type: "web",
      },
    ]);
  });

  it("turns email addresses into mail links", () => {
    expect(tokenizeLinks("Bize destek@rota.example adresinden yazın.")).toEqual(
      [
        { text: "Bize ", isLink: false },
        {
          text: "destek@rota.example",
          isLink: true,
          href: "mailto:destek@rota.example",
          type: "email",
        },
        { text: " adresinden yazın.", isLink: false },
      ],
    );
  });

  it("turns formatted and compact Turkish phone numbers into call links", () => {
    expect(tokenizeLinks("Ara: +90 (532) 123 45 67 veya 05321234567.")).toEqual(
      [
        { text: "Ara: ", isLink: false },
        {
          text: "+90 (532) 123 45 67",
          isLink: true,
          href: "tel:+905321234567",
          type: "phone",
        },
        { text: " veya ", isLink: false },
        {
          text: "05321234567",
          isLink: true,
          href: "tel:05321234567",
          type: "phone",
        },
        { text: ".", isLink: false },
      ],
    );
  });

  it("supports phone numbers that start with a parenthesized area code", () => {
    expect(tokenizeLinks("Ofis: (0212) 555 12 12")).toEqual([
      { text: "Ofis: ", isLink: false },
      {
        text: "(0212) 555 12 12",
        isLink: true,
        href: "tel:02125551212",
        type: "phone",
      },
    ]);
  });

  it("does not mistake dates, short numbers, or identifiers for phones", () => {
    const text = "Tarih 2026-08-13, saat 15.30, kod ABC05321234567.";
    expect(tokenizeLinks(text)).toEqual([{ text, isLink: false }]);
  });

  it("keeps URLs intact when they contain email or phone-like text", () => {
    expect(
      tokenizeLinks(
        "https://example.com/contact?email=test@example.com&phone=05321234567",
      ),
    ).toEqual([
      {
        text: "https://example.com/contact?email=test@example.com&phone=05321234567",
        isLink: true,
        href: "https://example.com/contact?email=test@example.com&phone=05321234567",
        type: "web",
      },
    ]);
  });

  it("does not link unsupported protocols or HTML-looking text", () => {
    const text = "javascript:alert(1) <script>test</script>";
    expect(tokenizeLinks(text)).toEqual([{ text, isLink: false }]);
  });
});
