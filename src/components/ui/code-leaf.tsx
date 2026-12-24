"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export type CodeLeafMark = {
  term: string;
  description: string;
};

export type CodeLeafRange = {
  start: number;
  end: number;
  mark: CodeLeafMark;
};

const HOVER_DELAY_MS = 300;
const TOOLTIP_MARGIN = 12;
const TOOLTIP_GAP = 8;

export function getCodeLeafRanges(
  text: string,
  marks: readonly CodeLeafMark[],
): CodeLeafRange[] {
  const characters = Array.from(text);
  const candidates = marks
    .filter(({ term }) => Boolean(term))
    .map((mark) => ({ mark, characters: Array.from(mark.term) }))
    .sort((left, right) => right.characters.length - left.characters.length);
  const ranges: CodeLeafRange[] = [];

  for (let index = 0; index < characters.length;) {
    const match = candidates.find(({ characters: term }) =>
      term.every((character, offset) => characters[index + offset] === character),
    );

    if (!match) {
      index += 1;
      continue;
    }

    ranges.push({ start: index, end: index + match.characters.length, mark: match.mark });
    index += match.characters.length;
  }

  return ranges;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

export function CodeLeaf({
  children,
  mark,
}: {
  children: ReactNode;
  mark: CodeLeafMark;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const pointerTypeRef = useRef<string | null>(null);
  const descriptionId = `${useId()}-description`;
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  const [tooltipReady, setTooltipReady] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ top: -1000, left: -1000 });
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
      const trigger = buttonRef.current?.getBoundingClientRect();
      const tooltip = tooltipRef.current;
      if (!trigger || !tooltip) return;

      const { width, height } = tooltip.getBoundingClientRect();
      const left = clamp(
        trigger.left + trigger.width / 2 - width / 2,
        TOOLTIP_MARGIN,
        Math.max(TOOLTIP_MARGIN, window.innerWidth - width - TOOLTIP_MARGIN),
      );
      const above = trigger.top - height - TOOLTIP_GAP;
      const top = above >= TOOLTIP_MARGIN ? above : trigger.bottom + TOOLTIP_GAP;

      setTooltipPosition({ top, left });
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

    const handleOutsidePointerDown = (event: PointerEvent) => {
      const targetNode = event.target as Node | null;
      if (
        buttonRef.current?.contains(targetNode) ||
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
  }, [mark.description, mounted, tooltipVisible]);

  const handlePointerEnter = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      clearHoverTimer();
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        setHovered(true);
      }, HOVER_DELAY_MS);
    }
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      clearHoverTimer();
      setHovered(false);
    }
  };

  const springTransition = {
    type: "spring" as const,
    stiffness: 520,
    damping: 38,
    mass: 0.58,
  };
  const hoverMotion = {
    y: -2,
    scale: 1.03,
  };
  const pressMotion = {
    y: 1,
    scale: 0.96,
    transition: springTransition,
  };

  return (
    <>
      <motion.button
        ref={buttonRef}
        type="button"
        className="code-leaf"
        aria-label={mark.term}
        aria-describedby={descriptionId}
        aria-expanded={tapped ? "true" : undefined}
        data-open={tooltipVisible ? "true" : undefined}
        onPointerDown={(event) => {
          pointerTypeRef.current = event.pointerType;
          if (event.pointerType !== "touch") {
            setFocused(false);
          }
        }}
        onClick={() => {
          if (pointerTypeRef.current === "touch") {
            setTapped((previous) => !previous);
          }
          pointerTypeRef.current = null;
        }}
        onPointerCancel={() => {
          pointerTypeRef.current = null;
        }}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocus={() => {
          if (pointerTypeRef.current === null) setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          setTapped(false);
          pointerTypeRef.current = null;
        }}
        whileHover={reduceMotion ? undefined : hoverMotion}
        whileFocus={reduceMotion ? undefined : hoverMotion}
        whileTap={reduceMotion ? undefined : pressMotion}
        transition={springTransition}
      >
        <span id={descriptionId} className="sr-only">{mark.description}</span>
        {children}
      </motion.button>

      {mounted && createPortal(
        <AnimatePresence>
          {tooltipVisible && (
            <motion.span
              ref={tooltipRef}
              className="code-leaf-tooltip"
              style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
              initial={false}
              animate={
                tooltipReady
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: 0, y: 4, scale: 0.98 }
              }
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 4, scale: 0.985 }
              }
              transition={
                reduceMotion
                  ? { duration: 0.08 }
                  : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
              }
              aria-hidden="true"
            >
              {mark.description}
            </motion.span>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

export function CodeLeafText({
  text,
  terms,
}: {
  text: string;
  terms: readonly CodeLeafMark[];
}) {
  const characters = Array.from(text);
  const ranges = getCodeLeafRanges(text, terms);

  if (ranges.length === 0) return <>{text}</>;

  const content: ReactNode[] = [];
  let cursor = 0;

  ranges.forEach(({ start, end, mark }) => {
    if (cursor < start) content.push(characters.slice(cursor, start).join(""));
    content.push(
      <CodeLeaf key={`code-leaf-${start}`} mark={mark}>
        {characters.slice(start, end).join("")}
      </CodeLeaf>,
    );
    cursor = end;
  });

  if (cursor < characters.length) content.push(characters.slice(cursor).join(""));

  return <>{content}</>;
}
