"use client";

import { useEffect, useRef } from "react";
import type {
  AnchorHTMLAttributes,
  FocusEvent as ReactFocusEvent,
  HTMLAttributes,
  ReactNode,
} from "react";

type SpotlightCardBaseProps = {
  children: ReactNode;
  className?: string;
};

type SpotlightAnchorProps = SpotlightCardBaseProps &
  { as: "a" } &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "className">;

type SpotlightSectionProps = SpotlightCardBaseProps &
  { as: "section" } &
  Omit<HTMLAttributes<HTMLElement>, "children" | "className">;

type SpotlightArticleProps = SpotlightCardBaseProps &
  { as: "article" } &
  Omit<HTMLAttributes<HTMLElement>, "children" | "className">;

type SpotlightCardProps =
  | SpotlightAnchorProps
  | SpotlightSectionProps
  | SpotlightArticleProps;

type RegisteredCard = {
  element: HTMLElement;
  bounds: DOMRect | null;
};

const SPOTLIGHT_THRESHOLD = 28;
const cards = new Set<RegisteredCard>();
let reducedMotionQuery: MediaQueryList | null = null;
let listenersAttached = false;

function isCardFocused(element: HTMLElement) {
  return element.matches(":focus-within");
}

function invalidateBounds() {
  for (const entry of cards) {
    entry.bounds = null;
  }
}

function deactivateAllCards() {
  for (const entry of cards) {
    entry.element.dataset.spotlightPointerNear = "false";
    if (!isCardFocused(entry.element)) {
      entry.element.dataset.spotlightActive = "false";
    }
  }
}

function handleSharedPointerMove(event: PointerEvent) {
  if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
  const reduceMotion = reducedMotionQuery?.matches ?? false;

  for (const entry of cards) {
    const { element } = entry;
    const bounds = entry.bounds ?? element.getBoundingClientRect();
    entry.bounds = bounds;

    if (bounds.width === 0 || bounds.height === 0) {
      element.dataset.spotlightPointerNear = "false";
      if (!isCardFocused(element)) {
        element.dataset.spotlightActive = "false";
      }
      continue;
    }

    const closestX = Math.max(bounds.left, Math.min(event.clientX, bounds.right));
    const closestY = Math.max(bounds.top, Math.min(event.clientY, bounds.bottom));
    const distance = Math.hypot(event.clientX - closestX, event.clientY - closestY);
    const near = distance <= SPOTLIGHT_THRESHOLD;

    element.dataset.spotlightPointerNear = String(near);

    if (near) {
      if (!reduceMotion) {
        element.style.setProperty("--spotlight-x", `${closestX - bounds.left}px`);
        element.style.setProperty("--spotlight-y", `${closestY - bounds.top}px`);
      }
      element.dataset.spotlightActive = "true";
    } else if (!isCardFocused(element)) {
      element.dataset.spotlightActive = "false";
    }
  }
}

function handleDocumentPointerLeave(event: PointerEvent) {
  if (event.relatedTarget !== null) return;
  deactivateAllCards();
}

function handleWindowBlur() {
  deactivateAllCards();
}

function handleReducedMotionChange() {
  if (reducedMotionQuery?.matches) {
    for (const entry of cards) {
      entry.element.style.removeProperty("--spotlight-x");
      entry.element.style.removeProperty("--spotlight-y");
    }
  }
}

function attachSharedListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  window.addEventListener("pointermove", handleSharedPointerMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", handleDocumentPointerLeave);
  window.addEventListener("blur", handleWindowBlur);
  window.addEventListener("scroll", invalidateBounds, { passive: true, capture: true });
  window.addEventListener("resize", invalidateBounds, { passive: true });
  reducedMotionQuery.addEventListener("change", handleReducedMotionChange);
}

function detachSharedListeners() {
  if (!listenersAttached) return;
  listenersAttached = false;
  window.removeEventListener("pointermove", handleSharedPointerMove);
  document.documentElement.removeEventListener("pointerleave", handleDocumentPointerLeave);
  window.removeEventListener("blur", handleWindowBlur);
  window.removeEventListener("scroll", invalidateBounds, { capture: true });
  window.removeEventListener("resize", invalidateBounds);
  reducedMotionQuery?.removeEventListener("change", handleReducedMotionChange);
  reducedMotionQuery = null;
}

export function SpotlightCard(props: SpotlightCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;

    const entry: RegisteredCard = { element, bounds: null };
    cards.add(entry);
    attachSharedListeners();

    return () => {
      cards.delete(entry);
      if (cards.size === 0) {
        detachSharedListeners();
      }
    };
  }, []);

  const setCardRef = (node: HTMLElement | null) => {
    cardRef.current = node;
  };

  const applyFocus = (card: HTMLElement) => {
    card.dataset.spotlightFocused = "true";
    if (!card.style.getPropertyValue("--spotlight-x")) {
      card.style.setProperty("--spotlight-x", `${card.clientWidth / 2}px`);
      card.style.setProperty("--spotlight-y", `${card.clientHeight / 2}px`);
    }
    card.dataset.spotlightActive = "true";
  };

  const applyBlur = (card: HTMLElement, relatedTarget: EventTarget | null) => {
    if (card.contains(relatedTarget as Node | null)) return;
    delete card.dataset.spotlightFocused;
    if (card.dataset.spotlightPointerNear !== "true") {
      card.dataset.spotlightActive = "false";
    }
  };

  if (props.as === "a") {
    const { as, className, children, onFocus, onBlur, ...anchorProps } = props;

    return (
      <a
        {...anchorProps}
        ref={setCardRef}
        className={`spotlight-card${className ? ` ${className}` : ""}`}
        data-spotlight-card=""
        onFocus={(event: ReactFocusEvent<HTMLAnchorElement>) => {
          applyFocus(event.currentTarget);
          onFocus?.(event);
        }}
        onBlur={(event: ReactFocusEvent<HTMLAnchorElement>) => {
          applyBlur(event.currentTarget, event.relatedTarget);
          onBlur?.(event);
        }}
      >
        {children}
      </a>
    );
  }

  if (props.as === "article") {
    const { as, className, children, onFocus, onBlur, ...articleProps } = props;

    return (
      <article
        {...articleProps}
        ref={setCardRef}
        className={`spotlight-card${className ? ` ${className}` : ""}`}
        data-spotlight-card=""
        onFocus={(event: ReactFocusEvent<HTMLElement>) => {
          applyFocus(event.currentTarget);
          onFocus?.(event);
        }}
        onBlur={(event: ReactFocusEvent<HTMLElement>) => {
          applyBlur(event.currentTarget, event.relatedTarget);
          onBlur?.(event);
        }}
      >
        {children}
      </article>
    );
  }

  const { as, className, children, onFocus, onBlur, ...sectionProps } = props;

  return (
    <section
      {...sectionProps}
      ref={setCardRef}
      className={`spotlight-card${className ? ` ${className}` : ""}`}
      data-spotlight-card=""
      onFocus={(event: ReactFocusEvent<HTMLElement>) => {
        applyFocus(event.currentTarget);
        onFocus?.(event);
      }}
      onBlur={(event: ReactFocusEvent<HTMLElement>) => {
        applyBlur(event.currentTarget, event.relatedTarget);
        onBlur?.(event);
      }}
    >
      {children}
    </section>
  );
}
