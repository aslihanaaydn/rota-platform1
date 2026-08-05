import { createPopper, Instance, Placement } from "@popperjs/core";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Alert as ReactstrapAlert } from "reactstrap";
import type { AlertProps, UncontrolledTooltipProps } from "reactstrap";

const stableTransition = { timeout: 0 };

export const Alert = ({
  fade = false,
  transition = stableTransition,
  ...props
}: AlertProps) => (
  <ReactstrapAlert fade={fade} transition={transition} {...props} />
);

const resolveTarget = (target: UncontrolledTooltipProps["target"]) => {
  if (typeof target === "string") {
    return document.getElementById(target);
  }

  if ("current" in target) {
    return target.current;
  }

  return target;
};

const getDelay = (
  delay: UncontrolledTooltipProps["delay"],
  phase: "show" | "hide",
) => {
  if (typeof delay === "number") {
    return delay;
  }

  return delay?.[phase] ?? (phase === "hide" ? 50 : 0);
};

export const UncontrolledTooltip = ({
  target,
  children,
  placement = "top",
  delay,
  popperClassName = "",
  innerClassName = "",
}: UncontrolledTooltipProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const popperRef = useRef<Instance | null>(null);
  const showTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const targetElement = resolveTarget(target);
    if (!targetElement) {
      return;
    }

    const clearTimer = (timerRef: React.MutableRefObject<number | null>) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
    const show = () => {
      clearTimer(hideTimerRef);
      clearTimer(showTimerRef);
      showTimerRef.current = window.setTimeout(
        () => setIsOpen(true),
        getDelay(delay, "show"),
      );
    };
    const hide = () => {
      clearTimer(showTimerRef);
      clearTimer(hideTimerRef);
      hideTimerRef.current = window.setTimeout(
        () => setIsOpen(false),
        getDelay(delay, "hide"),
      );
    };

    targetElement.addEventListener("mouseenter", show);
    targetElement.addEventListener("mouseleave", hide);
    targetElement.addEventListener("focusin", show);
    targetElement.addEventListener("focusout", hide);

    return () => {
      clearTimer(showTimerRef);
      clearTimer(hideTimerRef);
      targetElement.removeEventListener("mouseenter", show);
      targetElement.removeEventListener("mouseleave", hide);
      targetElement.removeEventListener("focusin", show);
      targetElement.removeEventListener("focusout", hide);
    };
  }, [delay, target]);

  useEffect(() => {
    const targetElement = resolveTarget(target);
    if (!isOpen || !targetElement || !tooltipRef.current) {
      popperRef.current?.destroy();
      popperRef.current = null;
      return;
    }

    popperRef.current = createPopper(targetElement, tooltipRef.current, {
      placement: placement as Placement,
      modifiers: [
        { name: "offset", options: { offset: [0, 8] } },
        { name: "arrow", options: { element: arrowRef.current } },
      ],
    });

    return () => {
      popperRef.current?.destroy();
      popperRef.current = null;
    };
  }, [isOpen, placement, target]);

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={tooltipRef}
      className={`tooltip show ${popperClassName}`.trim()}
      role="tooltip"
    >
      <div ref={arrowRef} className="tooltip-arrow" data-popper-arrow />
      <div className={`tooltip-inner ${innerClassName}`.trim()}>{children}</div>
    </div>,
    document.body,
  );
};
