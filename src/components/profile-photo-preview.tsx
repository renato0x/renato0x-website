"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion, useSpring } from "motion/react";
import { COARSE_POINTER_QUERY, COMPACT_QUERY } from "@/lib/portfolio-content";

export function ProfilePhotoHoverPreview({
  src,
  label,
  outline,
}: {
  src: string;
  label: string;
  outline?: ReactNode;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const triggerBoundsRef = useRef<DOMRect | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [previewBounds, setPreviewBounds] = useState({ left: 0, top: 0, size: 0 });
  const reduceMotion = useReducedMotion();
  const spring = { stiffness: 300, damping: 28, mass: 0.3 };
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  const rotate = useSpring(0, spring);

  useEffect(() => setIsMounted(true), []);

  const openPreview = (trigger: HTMLButtonElement) => {
    const bounds = trigger.getBoundingClientRect();
    triggerBoundsRef.current = bounds;
    const isCompact = window.matchMedia(COMPACT_QUERY).matches;
    const margin = 16;
    const top = Math.max(margin, bounds.bottom + margin);
    const { clientWidth, clientHeight } = document.documentElement;
    const size = Math.min(165, clientWidth - margin * 2, clientHeight - top - margin);
    if (size <= 0) return;

    const left = isCompact
      ? (clientWidth - size) / 2
      : Math.max(margin, Math.min(bounds.left, clientWidth - size - margin));
    x.jump(0);
    y.jump(0);
    rotate.jump(0);
    setPreviewBounds({ left, top, size });
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const closeOnTouchOutside = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || triggerRef.current?.contains(event.target as Node)) return;
      setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    const closePreview = () => setIsOpen(false);

    window.addEventListener("pointerdown", closeOnTouchOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", closePreview, { passive: true });
    window.addEventListener("resize", closePreview);
    return () => {
      window.removeEventListener("pointerdown", closeOnTouchOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", closePreview);
      window.removeEventListener("resize", closePreview);
    };
  }, [isOpen]);

  const preview = isMounted
    ? createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="profile-photo-preview"
              id="profile-photo-preview"
              className="profile-photo-preview"
              data-open="true"
              style={{
                left: previewBounds.left,
                top: previewBounds.top,
                width: previewBounds.size,
                height: previewBounds.size,
                x: reduceMotion ? 0 : x,
                y: reduceMotion ? 0 : y,
                rotate: reduceMotion ? 0 : rotate,
              }}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : {
                      opacity: { duration: 0.16, ease: "easeOut" },
                      scale: { type: "spring", stiffness: 360, damping: 28 },
                    }
              }
              aria-hidden="true"
            >
              <img src={src} alt="" width={165} height={165} draggable={false} />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )
    : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="avatar-preview-trigger"
        style={{ "--avatar-image": `url(${src})` } as CSSProperties}
        aria-label={label}
        aria-controls="profile-photo-preview"
        aria-expanded={isOpen}
        onPointerEnter={(event) => {
          if (event.pointerType === "touch") return;
          event.currentTarget.dataset.portraitHover = "true";
          openPreview(event.currentTarget);
        }}
        onPointerMove={(event) => {
          if (!isOpen || reduceMotion || event.pointerType === "touch") return;
          const bounds = triggerBoundsRef.current;
          if (!bounds || bounds.width === 0 || bounds.height === 0) return;
          const horizontal = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
          const vertical = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
          x.set(horizontal * 8);
          y.set(vertical * 4);
          rotate.set(horizontal * 3);
        }}
        onPointerLeave={(event) => {
          delete event.currentTarget.dataset.portraitHover;
          x.set(0);
          y.set(0);
          rotate.set(0);
          if (event.pointerType !== "touch" && !event.currentTarget.matches(":focus-visible")) {
            setIsOpen(false);
          }
        }}
        onFocus={(event) => {
          if (!event.currentTarget.matches(":focus-visible")) return;
          openPreview(event.currentTarget);
        }}
        onBlur={() => setIsOpen(false)}
        onClick={(event) => {
          if (!window.matchMedia(COARSE_POINTER_QUERY).matches) return;
          if (event.detail === 0 || !isOpen) openPreview(event.currentTarget);
          else setIsOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setIsOpen(false);
            return;
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (isOpen) setIsOpen(false);
            else openPreview(event.currentTarget);
          }
        }}
      >
        {outline}
        <img className="avatar" src={src} alt="" width={64} height={64} />
      </button>
      {preview}
    </>
  );
}
