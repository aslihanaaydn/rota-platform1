import React from "react";

import { tokenizeLinks } from "../utils/links";

interface LinkedTextProps {
  text: string;
}

const LinkedText = ({ text }: LinkedTextProps) => (
  <>
    {tokenizeLinks(text).map((segment, index) =>
      segment.isLink ? (
        <a
          className={`message-link message-link-${segment.type || "web"}`}
          href={segment.href}
          key={`${index}-${segment.text}`}
          rel={segment.type === "web" ? "noopener noreferrer" : undefined}
          target={segment.type === "web" ? "_blank" : undefined}
        >
          {segment.text}
        </a>
      ) : (
        <React.Fragment key={`${index}-${segment.text}`}>
          {segment.text}
        </React.Fragment>
      ),
    )}
  </>
);

export default LinkedText;
