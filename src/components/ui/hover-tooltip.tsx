"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, PointerEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

type HoverTooltipProps = {
  as: "a" | "li";
  label: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  href?: string;
  target?: string;
  rel?: string;
};

const HOVER_DELAY_MS = 300;
const TOOLTIP_MARGIN = 12;
const TOOLTIP_GAP = 8;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

export function HoverTooltip({
  as,
  label,
  children,
  className,
  style,
  href,
  target,
  rel,
}: HoverTooltipProps) {
  const triggerRef = useRef<HTMLElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const pointerTypeRef = useRef<string | null>(null);
  const tooltipId = useId();
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [tooltipReady, setTooltipReady] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({
    top: -1000,
    left: -1000,
    above: false,
  });
  const tooltipVisible = hovered || focused || tapped;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!tooltipVisible || !mounted) {
      setTooltipReady(false);
      return;
    }

    const placeTooltip = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const tooltip = tooltipRef.current;
      if (!trigger || !tooltip) return;

      const { width, height } = tooltip.getBoundingClientRect();
      const left = clamp(
        trigger.left + trigger.width / 2 - width / 2,
        TOOLTIP_MARGIN,
        Math.max(TOOLTIP_MARGIN, window.innerWidth - width - TOOLTIP_MARGIN),
      );
      const below = trigger.bottom + TOOLTIP_GAP;
      const abovePos = trigger.top - height - TOOLTIP_GAP;
      const fitsBelow = below + height + TOOLTIP_MARGIN <= window.innerHeight;
      const placeAbove = !fitsBelow && abovePos >= TOOLTIP_MARGIN;
      const top = placeAbove
        ? abovePos
        : Math.min(
            below,
            Math.max(TOOLTIP_MARGIN, window.innerHeight - height - TOOLTIP_MARGIN),
          );

      setTooltipPosition({ top, left, above: placeAbove });
      setTooltipReady(true);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        clearHoverTimer();
        setHovered(false);
        setFocused(false);
        setTapped(false);
      }
    };

    const handleOutsidePointerDown = (event: globalThis.PointerEvent) => {
      const targetNode = event.target as Node | null;
      if (
        triggerRef.current?.contains(targetNode) ||
        tooltipRef.current?.contains(targetNode)
      ) {
        return;
      }
      clearHoverTimer();
      setHovered(false);
      setTapped(false);
    };

    placeTooltip();
    window.addEventListener("resize", placeTooltip);
    window.addEventListener("scroll", placeTooltip, true);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => {
      window.removeEventListener("resize", placeTooltip);
      window.removeEventListener("scroll", placeTooltip, true);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
    };
  }, [label, mounted, tooltipVisible]);

  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      clearHoverTimer();
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        setHovered(true);
      }, HOVER_DELAY_MS);
    }
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      clearHoverTimer();
      setHovered(false);
    }
  };

  const handleFocus = (event: FocusEvent<HTMLElement>) => {
    if (pointerTypeRef.current === "touch") return;
    setFocused(event.currentTarget.matches(":focus-visible"));
  };

  const handleBlur = () => {
    setFocused(false);
    setTapped(false);
    pointerTypeRef.current = null;
  };

  const sharedControlProps = {
    ref: (node: HTMLElement | null) => {
      triggerRef.current = node;
    },
    "aria-label": label,
    "data-pressed": pressed ? "true" : undefined,
    onPointerEnter: handlePointerEnter,
    onPointerLeave: (event: PointerEvent<HTMLElement>) => {
      handlePointerLeave(event);
      setPressed(false);
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      pointerTypeRef.current = event.pointerType;
      setPressed(true);
    },
    onPointerUp: () => setPressed(false),
    onPointerCancel: () => {
      pointerTypeRef.current = null;
      setPressed(false);
    },
    onFocus: handleFocus,
    onBlur: handleBlur,
  };

  return (
    <>
      {as === "a" ? (
        <a
          {...sharedControlProps}
          className={className}
          style={style}
          href={href}
          target={target}
          rel={rel}
        >
          {children}
        </a>
      ) : (
        <li className={className} style={style}>
          <button
            {...sharedControlProps}
            type="button"
            className="stack-item-button"
            aria-controls={tooltipVisible ? tooltipId : undefined}
            aria-expanded={tapped ? "true" : undefined}
            onClick={() => {
              if (pointerTypeRef.current === "touch") {
                setTapped((previous) => !previous);
              }
              pointerTypeRef.current = null;
            }}
          >
            {children}
          </button>
        </li>
      )}

      {mounted && createPortal(
        <AnimatePresence>
          {tooltipVisible && (
            <motion.span
              ref={tooltipRef}
              id={tooltipId}
              role="tooltip"
              className="portfolio-tooltip"
              style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
              initial={false}
              animate={
                tooltipReady
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: 0, y: tooltipPosition.above ? 4 : -4, scale: 0.98 }
              }
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: tooltipPosition.above ? 4 : -4, scale: 0.985 }
              }
              transition={
                reduceMotion
                  ? { duration: 0.08 }
                  : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
              }
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
