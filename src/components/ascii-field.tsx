"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { useMotionValue, useSpring } from "motion/react";
import { COMPACT_QUERY, FINE_HOVER_QUERY } from "@/lib/portfolio-content";
import { introLogs, introTiming } from "@/lib/portfolio-intro";
import { asciiIntroStorageKey } from "@/lib/theme";

export type ThemeWave = {
  x: number;
  y: number;
  radius: number;
  startedAt: number;
  reveal?: Animation;
};

export type TerminalMotion = {
  bounds: DOMRect;
  opening: boolean;
  startedAt: number;
};

type ThemeReveal = {
  x: number;
  y: number;
  radiusSquared: number;
};

type MaskZone = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  strength: number;
  feather: number;
};

const themeRevealDuration = 620;
const terminalDuration = 520;
const maskBandHeight = 48;

const maskTargets: ReadonlyArray<{ selector: string; strength: number; feather: number }> = [
  { selector: ".terminal-dock", strength: 0.94, feather: 40 },
  { selector: ".profile-details", strength: 0.96, feather: 42 },
  { selector: ".projects-heading", strength: 0.94, feather: 36 },
  { selector: ".projects-snapshot", strength: 0.92, feather: 36 },
  { selector: ".all-repos-link", strength: 0.92, feather: 36 },
  { selector: ".portfolio-status", strength: 0.94, feather: 40 },
  { selector: ".profile-head", strength: 0.92, feather: 38 },
  { selector: ".socials", strength: 0.9, feather: 36 },
  { selector: ".bio-block", strength: 0.96, feather: 48 },
  { selector: ".project-card", strength: 0.92, feather: 36 },
  { selector: ".music-card", strength: 0.92, feather: 36 },
  { selector: ".stack-row", strength: 0.9, feather: 36 },
  { selector: ".preference-switch", strength: 0.92, feather: 36 },
];

export function AsciiField({
  wave,
  repaint,
  terminalMotion,
  paused = false,
  onIntroStep,
  onIntroDone,
}: {
  wave: RefObject<ThemeWave | null>;
  repaint: RefObject<(() => void) | null>;
  terminalMotion: RefObject<TerminalMotion | null>;
  paused?: boolean;
  onIntroStep: (step: number) => void;
  onIntroDone?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const onIntroStepRef = useRef(onIntroStep);
  const onIntroDoneRef = useRef(onIntroDone);
  const syncPauseRef = useRef<(() => void) | null>(null);
  const pointerTargetX = useMotionValue(0);
  const pointerTargetY = useMotionValue(0);
  const pointerX = useSpring(pointerTargetX, { stiffness: 130, damping: 32, mass: 0.55 });
  const pointerY = useSpring(pointerTargetY, { stiffness: 130, damping: 32, mass: 0.55 });

  useEffect(() => {
    onIntroStepRef.current = onIntroStep;
    onIntroDoneRef.current = onIntroDone;
  }, [onIntroStep, onIntroDone]);

  useEffect(() => {
    pausedRef.current = paused;
    syncPauseRef.current?.();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const root = document.documentElement;
    const readPalette = () => {
      const style = window.getComputedStyle(root);
      return {
        cloud: style.getPropertyValue("--ascii-cloud").trim(),
        grain: style.getPropertyValue("--ascii-grain").trim(),
        cloudFont: style.getPropertyValue("--ascii-cloud-font").trim() || "400 10px ui-monospace, monospace",
        cloudContrast: Number(style.getPropertyValue("--ascii-cloud-contrast")) || 1,
        light: root.dataset.theme === "light",
      };
    };
    let palette = readPalette();
    let lastPaletteSample = 0;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hoverQuery = window.matchMedia(FINE_HOVER_QUERY);
    const compactQuery = window.matchMedia(COMPACT_QUERY);
    const chars = " .,:;-=+*#%@";
    const dotChars = ".:";
    const wake: Array<{ x: number; y: number; time: number; energy: number }> = [];
    const clickPulses: Array<{ x: number; y: number; startedAt: number }> = [];
    const contentMaskBands = new Map<number, MaskZone[]>();
    let time = 0;
    let stormElapsed = 0;
    const nextStormInterval = () => 5_500 + Math.random() * 4_500;
    let nextStormFlashAt = nextStormInterval();
    type StormNode = {
      x: number;
      y: number;
      delay: number;
      duration: number;
      strength: number;
      radiusScale: number;
    };
    type StormFlash = { startedAt: number; duration: number; nodes: StormNode[] };
    type ActiveStormNode = { x: number; y: number; radiusSquared: number; envelope: number };
    let stormFlash: StormFlash | null = null;
    const activeStormNodes: ActiveStormNode[] = [];
    let frame = 0;
    let width = 0;
    let height = 0;
    let canvasRatio = 0;
    let canvasBounds = canvas.getBoundingClientRect();
    let fieldBounds: DOMRect | null = null;
    let lastFrameTime = 0;
    let reduceMotion = motionQuery.matches;
    let finePointer = hoverQuery.matches;
    let lastWakePoint: { x: number; y: number; time: number } | null = null;
    let introStarted =
      !reduceMotion && !pausedRef.current && !document.hidden && root.dataset.asciiIntro === "pending"
        ? performance.now()
        : null;
    let introStep = 0;
    let fieldElement: HTMLElement | null = null;
    let fieldHovered = false;
    let fieldStrength = 0;
    let fieldStarted = 0;

    const isStatic = () => reduceMotion || pausedRef.current;

    const finishIntro = () => {
      if (introStarted === null && root.dataset.asciiIntro !== "building" && root.dataset.asciiIntro !== "pending") {
        return;
      }
      introStarted = null;
      root.dataset.asciiIntro = "ready";
      onIntroStepRef.current(-1);
      onIntroDoneRef.current?.();
    };

    if (introStarted !== null) {
      root.dataset.asciiIntro = "building";
      onIntroStepRef.current(introStep);
      try {
        sessionStorage.setItem(asciiIntroStorageKey, "1");
      } catch {
        // Intro still runs cleanly for this view.
      }
    } else if (root.dataset.asciiIntro === "pending") {
      delete root.dataset.asciiIntro;
      onIntroDoneRef.current?.();
    }

    const handleIntroFocus = (event: FocusEvent) => {
      if (
        introStarted !== null &&
        event.target instanceof Element &&
        event.target.closest(".page, .terminal-dock")
      ) {
        finishIntro();
      }
    };
    const handleIntroKey = (event: KeyboardEvent) => {
      if (introStarted !== null && event.key === "Escape") finishIntro();
    };

    const clamp = (value: number, minimum: number, maximum: number) =>
      Math.max(minimum, Math.min(maximum, value));
    const smoothStep = (value: number) => {
      const normalized = clamp(value, 0, 1);
      return normalized * normalized * (3 - 2 * normalized);
    };

    const refreshFieldBounds = () => {
      fieldBounds = fieldElement && fieldElement.isConnected ? fieldElement.getBoundingClientRect() : null;
    };

    const syncField = (event: PointerEvent) => {
      if (introStarted !== null || isStatic() || !finePointer || event.pointerType === "touch") return;
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(
              ".spotlight-card, .avatar-preview-trigger, .preference-switch button, .socials a, .stack-item, .code-leaf, .portfolio-status a",
            )
          : null;
      const newHover = target && (!fieldHovered || target !== fieldElement);
      fieldHovered = target !== null;
      if (newHover) {
        if (target !== fieldElement) fieldStrength = 0;
        fieldElement = target;
        fieldStarted = performance.now();
        refreshFieldBounds();
      }
    };

    const cellNoise = (column: number, row: number, variant = 0) => {
      const value = Math.sin(column * 127.1 + row * 311.7 + variant * 74.7) * 43758.5453123;
      return value - Math.floor(value);
    };

    const refreshBounds = () => {
      canvasBounds = canvas.getBoundingClientRect();
      refreshFieldBounds();
      const compact = compactQuery.matches;
      const light = root.dataset.theme === "light";
      contentMaskBands.clear();

      for (const { selector, strength, feather } of maskTargets) {
        for (const element of document.querySelectorAll<HTMLElement>(selector)) {
          const bounds = element.getBoundingClientRect();
          if (bounds.width === 0 || bounds.height === 0) continue;
          const resolvedStrength = light ? Math.min(0.98, strength + 0.02) : strength;
          const resolvedFeather = compact
            ? light
              ? Math.max(24, Math.min(feather, 36))
              : Math.min(feather, 18)
            : feather;
          const zone: MaskZone = {
            left: bounds.left - canvasBounds.left,
            top: bounds.top - canvasBounds.top,
            right: bounds.right - canvasBounds.left,
            bottom: bounds.bottom - canvasBounds.top,
            strength: resolvedStrength,
            feather: resolvedFeather,
          };
          const firstBand = Math.floor((zone.top - zone.feather) / maskBandHeight);
          const lastBand = Math.floor((zone.bottom + zone.feather) / maskBandHeight);
          for (let band = firstBand; band <= lastBand; band += 1) {
            const zones = contentMaskBands.get(band);
            if (zones) zones.push(zone);
            else contentMaskBands.set(band, [zone]);
          }
        }
      }
    };

    const contentMask = (x: number, y: number) => {
      const zones = contentMaskBands.get(Math.floor(y / maskBandHeight));
      if (!zones) return 1;
      let visibility = 1;
      for (const zone of zones) {
        const outsideX = x < zone.left ? zone.left - x : x > zone.right ? x - zone.right : 0;
        if (outsideX >= zone.feather) continue;
        const outsideY = y < zone.top ? zone.top - y : y > zone.bottom ? y - zone.bottom : 0;
        if (outsideY >= zone.feather) continue;
        const distance = Math.sqrt(outsideX * outsideX + outsideY * outsideY);
        if (distance >= zone.feather) continue;

        const influence = 1 - smoothStep(distance / zone.feather);
        visibility *= 1 - zone.strength * influence;
      }
      return visibility;
    };

    const dotWave = { opacity: 0.62, offsetX: 0, offsetY: 0 };
    const sampleDotWave = (x: number, y: number, elapsedSeconds: number) => {
      if (isStatic()) {
        dotWave.opacity = 0.62;
        dotWave.offsetX = 0;
        dotWave.offsetY = 0;
        return dotWave;
      }

      const normalizedX = x / Math.max(width, 1);
      const normalizedY = y / Math.max(height, 1);
      const cycle = elapsedSeconds * ((Math.PI * 2) / 15);
      const primary = Math.sin(normalizedX * 5.8 + normalizedY * 2.8 - cycle);
      const cross = Math.sin(
        normalizedX * -2.1 + normalizedY * 6.2 + cycle * 2 + Math.sin(cycle) * 0.46,
      );
      const ripple = Math.sin(
        (normalizedX + normalizedY) * 8.6 -
          cycle * 3 +
          Math.sin(normalizedX * 1.7 - normalizedY * 1.2) * 0.42,
      );
      const field = (primary * 0.62 + cross * 0.26 + ripple * 0.12 + 1) * 0.5;

      dotWave.opacity = 0.28 + smoothStep(field) * 0.54;
      dotWave.offsetX = primary * 0.95 + cross * 0.48 + ripple * 0.18;
      dotWave.offsetY = -primary * 0.3 + cross * 0.68 - ripple * 0.24;
      return dotWave;
    };

    const getFieldValue = (x: number, y: number, nx: number, ny: number) => {
      const drift = isStatic() ? 0 : time;
      const bank = Math.sin(
        ny * 5.8 + nx * 3.4 + Math.sin(nx * 3.8 - drift * 0.42) - drift * 0.82,
      );
      const lobes = Math.cos(nx * 5.6 - ny * 3.1 + drift * 0.57);
      const grain =
        Math.sin(x * 0.039 + y * 0.031 + drift * 0.6) *
        Math.cos(x * 0.012 - y * 0.021 + drift * 0.37);
      return bank * 0.56 + lobes * 0.27 + grain * 0.17;
    };

    const getStormFront = (
      nx: number,
      ny: number,
      flow: number,
      crossPhase: number,
      filamentPhase: number,
    ) => {
      if (isStatic()) return 0;

      const primary = (Math.sin(nx * 3.1 + ny * 1.6 - flow) + 1) * 0.5;
      const cross = (Math.sin(nx * -1.8 + ny * 4.8 + crossPhase) + 1) * 0.5;
      const filaments = (Math.sin(nx * 7.2 - ny * 2.4 + filamentPhase) + 1) * 0.5;
      return smoothStep(primary * 0.54 + cross * 0.31 + filaments * 0.15);
    };

    const createGranularGrid = () => {
      const dots = [];
      const compact = compactQuery.matches;
      const stepX = compact ? 25 : 20;
      const stepY = compact ? 24 : 20;
      for (let row = 0, y = 12; y < height; row += 1, y += stepY) {
        for (let column = 0, x = 10; x < width; column += 1, x += stepX) {
          const seed = cellNoise(column, row, 1);
          if (seed > 0.25) continue;
          dots.push({
            x,
            y,
            seed,
            glyph: dotChars[cellNoise(column, row, 4) > 0.82 ? 1 : 0],
            driftDepth: 0.22 + cellNoise(column, row, 2) * 0.42,
            parallaxDepth: 0.55 + cellNoise(column, row, 5) * 0.55,
            pulseRate: 0.15 + cellNoise(column, row, 3) * 0.1,
            fadeRate: 0.33 + cellNoise(column, row, 6) * 0.16,
            edgeFade: smoothStep(Math.min(x, y, width - x, height - y) / 74),
          });
        }
      }
      return dots;
    };
    let granularGrid: ReturnType<typeof createGranularGrid> = [];

    type IntroDrift = { elapsed: number; distance: number };
    const paintIntroGlyph = (
      glyph: string,
      x: number,
      y: number,
      alpha: number,
      intro: IntroDrift,
      fine = false,
    ) => {
      const nx = x / Math.max(width, 1);
      const ny = y / Math.max(height, 1);
      const diagonal = nx * 0.64 + ny * 0.36;
      const ripple = Math.sin(ny * 11 + nx * 5) * 0.11 + Math.sin(nx * 11 - ny * 7) * 0.07;
      const travelTime = 420;
      const start =
        clamp((diagonal + ripple - 0.17) / 0.83, 0, 1) * Math.max(0, introTiming.settle - travelTime);
      const progress = clamp((intro.elapsed - start + (fine ? 60 : 0)) / travelTime, 0, 1);
      const remaining = (1 - progress) ** 2;
      const distance = intro.distance * (fine ? 0.52 : 1) * remaining;
      const driftX = distance * (0.83 + 0.17 * Math.sin(ny * 7 - nx * 3));
      const driftY = distance * (0.33 + 0.12 * Math.sin(nx * 9 - ny * 5 + progress * 3));

      context.globalAlpha = alpha * (0.25 + 0.75 * smoothStep(progress / 0.72));
      context.fillText(glyph, x - driftX, y - driftY);
    };

    const drawGranularDots = (
      parallaxX: number,
      parallaxY: number,
      stormNodes: ActiveStormNode[],
      intensity: number,
      intro: IntroDrift | null,
      reveal: ThemeReveal | null,
    ) => {
      const elapsedSeconds = stormElapsed / 1000;
      const staticMode = isStatic();
      context.fillStyle = palette.grain;
      let currentFont = "";

      for (const {
        x,
        y,
        seed,
        glyph,
        driftDepth,
        parallaxDepth,
        pulseRate,
        fadeRate,
        edgeFade,
      } of granularGrid) {
        if (reveal && (x - reveal.x) ** 2 + (y - reveal.y) ** 2 > reveal.radiusSquared) continue;
        const phase = elapsedSeconds * pulseRate + seed * 15;
        const fadePhase = elapsedSeconds * fadeRate + seed * 47;
        const pulse = staticMode ? 0.58 : 0.48 + Math.sin(phase) * 0.16;
        const localFade = staticMode ? 0.92 : 0.84 + smoothStep((Math.sin(fadePhase) + 1) * 0.5) * 0.16;
        const driftX = staticMode ? 0 : Math.sin(elapsedSeconds * 0.19 + seed * 27) * (0.28 + seed * 0.52);
        const driftY = staticMode ? 0 : Math.cos(elapsedSeconds * 0.15 + seed * 19) * (0.22 + seed * 0.42);
        const offsetX = Math.round(-parallaxX * parallaxDepth * 4 + driftX * (0.76 + driftDepth));
        const offsetY = Math.round(-parallaxY * parallaxDepth * 3 + driftY * (0.76 + driftDepth));
        const renderedX = x + offsetX;
        const renderedY = y + offsetY;
        const waveSample = sampleDotWave(renderedX, renderedY, elapsedSeconds);
        const maskedX = renderedX + waveSample.offsetX;
        const maskedY = renderedY + waveSample.offsetY;
        let stormBoost = 0;

        for (const stormNode of stormNodes) {
          const distanceSquared = (maskedX - stormNode.x) ** 2 + (maskedY - stormNode.y) ** 2;
          if (distanceSquared < stormNode.radiusSquared) {
            const falloff = 1 - distanceSquared / stormNode.radiusSquared;
            stormBoost = Math.max(stormBoost, falloff * falloff * stormNode.envelope);
          }
        }

        const alpha =
          (0.12 + pulse * 0.14) *
          edgeFade *
          contentMask(maskedX, maskedY) *
          waveSample.opacity *
          localFade *
          (1 + stormBoost * 0.55) *
          intensity;
        if (alpha < 0.04) continue;

        const dotAlpha = Math.min(palette.light ? 0.24 : 0.32, alpha);
        const font = glyph === ":" ? "12px ui-monospace, monospace" : "11px ui-monospace, monospace";
        if (currentFont !== font) {
          context.font = font;
          currentFont = font;
        }
        if (intro) {
          paintIntroGlyph(glyph, maskedX, maskedY, dotAlpha, intro, true);
        } else {
          context.globalAlpha = dotAlpha;
          context.fillText(glyph, maskedX, maskedY);
        }
      }
    };

    const findCloudCenter = () => {
      let centerX = width * 0.5;
      let centerY = height * 0.5;
      let bestScore = -Infinity;

      for (let sample = 0; sample < 28; sample += 1) {
        const x = width * (0.16 + Math.random() * 0.68);
        const y = height * (0.16 + Math.random() * 0.68);
        const nx = (x / width - 0.5) * 2;
        const ny = (y / height - 0.5) * 2;
        const radius = Math.hypot(nx, ny);
        if (radius >= 1.45) continue;

        const score =
          getFieldValue(x, y, nx, ny) + contentMask(x, y) * 0.26 - Math.max(0, radius - 0.8) * 0.18;
        if (score > bestScore) {
          bestScore = score;
          centerX = x;
          centerY = y;
        }
      }

      return { x: centerX / width, y: centerY / height };
    };

    const createStormFlash = (): StormFlash => {
      const center = findCloudCenter();
      const direction = Math.random() * Math.PI * 2;
      const curve = (Math.random() - 0.5) * 0.9;
      const placeNode = (distance: number, turn: number) => ({
        x: clamp(center.x + Math.cos(direction + turn) * distance, 0.1, 0.9),
        y: clamp(center.y + Math.sin(direction + turn) * distance * 0.78, 0.12, 0.88),
      });
      const firstDuration = 760 + Math.random() * 160;
      const secondDelay = 460 + Math.random() * 160;
      const secondDuration = 700 + Math.random() * 160;
      const thirdDelay = secondDelay + 420 + Math.random() * 180;
      const thirdDuration = 640 + Math.random() * 160;
      const second = placeNode(0.15 + Math.random() * 0.05, curve);
      const third = placeNode(0.29 + Math.random() * 0.07, curve * 1.75);
      const nodes: StormNode[] = [
        { ...center, delay: 0, duration: firstDuration, strength: 1, radiusScale: 1 },
        { ...second, delay: secondDelay, duration: secondDuration, strength: 0.68, radiusScale: 0.82 },
        { ...third, delay: thirdDelay, duration: thirdDuration, strength: 0.46, radiusScale: 0.66 },
      ];

      return {
        startedAt: stormElapsed,
        duration: thirdDelay + thirdDuration,
        nodes,
      };
    };

    const clearWake = () => {
      wake.length = 0;
      lastWakePoint = null;
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (introStarted !== null) {
        finishIntro();
        return;
      }
      if (isStatic()) return;
      if (event.target instanceof Element && event.target.closest(".terminal-dock, .terminal-panel")) {
        return;
      }
      if (
        typeof document.startViewTransition === "function" &&
        event.target instanceof Element &&
        event.target.closest('.theme-switch button[aria-pressed="false"]')
      ) {
        return;
      }

      clickPulses.push({
        x: event.clientX - canvasBounds.left,
        y: event.clientY - canvasBounds.top,
        startedAt: performance.now(),
      });
      if (clickPulses.length > 3) clickPulses.shift();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (introStarted !== null || !finePointer || event.pointerType === "touch") return;
      if (isStatic()) return;

      const nextX = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      const nextY = (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      const point = {
        x: event.clientX - canvasBounds.left,
        y: event.clientY - canvasBounds.top,
        time: performance.now(),
      };
      if (lastWakePoint) {
        const distance = Math.hypot(point.x - lastWakePoint.x, point.y - lastWakePoint.y);
        const steps = Math.floor(distance / 16);
        const elapsed = Math.max(1, point.time - lastWakePoint.time);
        const speed = (distance / elapsed) * 1000;
        const energy = Math.min(1, 0.72 + speed / 2200);

        for (let step = 1; step <= steps; step += 1) {
          const progress = step / (steps + 1);
          wake.push({
            x: lastWakePoint.x + (point.x - lastWakePoint.x) * progress,
            y: lastWakePoint.y + (point.y - lastWakePoint.y) * progress,
            time: lastWakePoint.time + elapsed * progress,
            energy,
          });
        }
      }

      wake.push({ ...point, energy: 0.72 });
      if (wake.length > 42) wake.splice(0, wake.length - 42);
      lastWakePoint = point;

      pointerTargetX.set(nextX);
      pointerTargetY.set(nextY);
    };

    const resetParallax = () => {
      lastWakePoint = null;
      pointerTargetX.set(0);
      pointerTargetY.set(0);

      if (isStatic()) {
        clearWake();
        pointerTargetX.jump(0);
        pointerTargetY.jump(0);
        pointerX.jump(0);
        pointerY.jump(0);
      }
    };

    const handleDocumentPointerLeave = (event: PointerEvent) => {
      if (event.relatedTarget !== null) return;
      fieldHovered = false;
      resetParallax();
    };

    const handleHoverPreference = (event: MediaQueryListEvent) => {
      finePointer = event.matches;
      if (!finePointer) {
        resetParallax();
      }
    };

    const draw = (timestamp = performance.now()) => {
      const staticMode = isStatic();
      const delta = lastFrameTime ? Math.min(timestamp - lastFrameTime, 50) : 1000 / 60;
      lastFrameTime = timestamp;

      if (
        root.dataset.theme === "spotify" &&
        root.dataset.spotifyPalette === "moving" &&
        timestamp - lastPaletteSample > 42
      ) {
        palette = readPalette();
        lastPaletteSample = timestamp;
      }

      const ratio = window.devicePixelRatio || 1;
      if (!width || !height || ratio !== canvasRatio) {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvasRatio = ratio;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.textBaseline = "middle";
        granularGrid = createGranularGrid();
      }

      context.clearRect(0, 0, width, height);
      context.font = palette.cloudFont;

      const now = performance.now();
      let intro: IntroDrift | null = null;
      if (introStarted !== null) {
        const elapsed = now - introStarted;
        if (elapsed < introTiming.settle) {
          intro = { elapsed, distance: compactQuery.matches ? 20 : 32 };
        }
        if (elapsed >= introTiming.ready) {
          finishIntro();
        } else {
          let nextStep = introStep;
          while (introLogs[nextStep + 1] && elapsed >= introLogs[nextStep + 1].at) nextStep += 1;
          if (nextStep !== introStep) {
            introStep = nextStep;
            onIntroStepRef.current(introStep);
          }
        }
      }

      fieldStrength +=
        ((fieldHovered && !staticMode ? 1 : 0) - fieldStrength) * (1 - Math.exp(-delta / 105));
      const fieldIsAvatar = fieldElement?.classList.contains("avatar-preview-trigger") ?? false;
      const fieldIsCard = fieldElement?.classList.contains("spotlight-card") ?? false;
      const avatarGlitch = fieldIsAvatar ? 1 - smoothStep((now - fieldStarted) / 420) : 0;
      const cachedField =
        fieldStrength > 0.015 && (!fieldIsAvatar || avatarGlitch > 0) && fieldBounds ? fieldBounds : null;
      const fieldLeft = cachedField ? cachedField.left - canvasBounds.left : 0;
      const fieldTop = cachedField ? cachedField.top - canvasBounds.top : 0;
      const fieldRight = fieldLeft + (cachedField?.width ?? 0);
      const fieldBottom = fieldTop + (cachedField?.height ?? 0);
      const fieldRange = fieldIsCard ? 60 : fieldIsAvatar ? 56 : 26;

      const terminal = staticMode || introStarted !== null ? null : terminalMotion.current;
      const terminalProgress = terminal ? clamp((now - terminal.startedAt) / terminalDuration, 0, 1) : 1;
      const terminalExtent = terminal?.opening
        ? 1 - (1 - terminalProgress) ** 3
        : (1 - terminalProgress) ** 3;
      const terminalField =
        terminal && terminalProgress < 1
          ? {
              left: terminal.bounds.left - canvasBounds.left,
              top: terminal.bounds.top - canvasBounds.top,
              width:
                Math.min(80, terminal.bounds.width) +
                Math.max(0, terminal.bounds.width - 80) * terminalExtent,
              height:
                Math.min(40, terminal.bounds.height) +
                Math.max(0, terminal.bounds.height - 40) * terminalExtent,
              energy:
                smoothStep(terminalProgress / 0.18) * (1 - smoothStep((terminalProgress - 0.28) / 0.72)),
            }
          : null;

      const activeWave = staticMode ? null : wave.current;
      const revealTime = activeWave?.reveal?.currentTime;
      const waveElapsed = activeWave
        ? typeof revealTime === "number"
          ? revealTime
          : now - activeWave.startedAt
        : themeRevealDuration;
      const waveProgress = clamp(waveElapsed / themeRevealDuration, 0, 1);
      const waveCenter = waveProgress * (activeWave?.radius ?? 0) - 12;
      const waveHalfWidth = 42;
      const waveX = (activeWave?.x ?? 0) - canvasBounds.left;
      const waveY = (activeWave?.y ?? 0) - canvasBounds.top;
      const waveInnerSquared = Math.max(0, waveCenter - waveHalfWidth) ** 2;
      const waveOuterSquared = (waveCenter + waveHalfWidth) ** 2;
      const reveal =
        activeWave && typeof revealTime === "number" && revealTime < themeRevealDuration
          ? {
              x: waveX,
              y: waveY,
              radiusSquared: (clamp((revealTime + 34) / themeRevealDuration, 0, 1) * activeWave.radius + 32) ** 2,
            }
          : null;

      const intensity = compactQuery.matches ? 0.84 : 1;
      const parallaxX = staticMode || !finePointer ? 0 : pointerX.get();
      const parallaxY = staticMode || !finePointer ? 0 : pointerY.get();
      if (!staticMode) {
        stormElapsed += delta;

        if (!stormFlash && stormElapsed >= nextStormFlashAt && width > 0 && height > 0) {
          stormFlash = createStormFlash();
        }

        if (stormFlash && stormElapsed - stormFlash.startedAt >= stormFlash.duration) {
          stormFlash = null;
          nextStormFlashAt = stormElapsed + nextStormInterval();
        }
      }

      const shortEdge = Math.min(width, height);
      const flashRadius = shortEdge * 0.33;
      activeStormNodes.length = 0;
      if (stormFlash) {
        for (const node of stormFlash.nodes) {
          const rawProgress = (stormElapsed - stormFlash.startedAt - node.delay) / node.duration;
          if (rawProgress <= 0 || rawProgress >= 1) continue;

          const progress = clamp(rawProgress, 0, 1);
          const envelope = smoothStep(Math.sin(Math.PI * progress)) * node.strength;
          if (envelope <= 0) continue;

          const radius = flashRadius * node.radiusScale;
          activeStormNodes.push({
            x: node.x * width,
            y: node.y * height,
            radiusSquared: radius * radius,
            envelope,
          });
        }
      }
      const stormFlow = stormElapsed * ((Math.PI * 2) / 7_600);
      const stormCrossFlow = stormElapsed * ((Math.PI * 2) / 11_000);
      const stormCrossPhase = stormCrossFlow + Math.sin(stormFlow) * 0.58;
      const stormFilamentPhase = stormFlow * 0.6 - stormCrossFlow * 0.22;
      while (wake.length && now - wake[0].time > 1050) wake.shift();
      while (clickPulses.length && now - clickPulses[0].startedAt >= 900) clickPulses.shift();
      const activeClickPulses = clickPulses.map(({ x, y, startedAt }) => {
        const progress = (now - startedAt) / 900;
        const radius = 28 + shortEdge * 0.31 * (1 - (1 - progress) ** 2);
        const envelope = smoothStep(progress / 0.18) * (1 - smoothStep((progress - 0.18) / 0.82));
        return { x, y, radius, envelope, maxDistanceSquared: (radius * 1.18) ** 2 };
      });

      let wakeLeft = Infinity;
      let wakeRight = -Infinity;
      let wakeTop = Infinity;
      let wakeBottom = -Infinity;
      for (const sample of wake) {
        wakeLeft = Math.min(wakeLeft, sample.x);
        wakeRight = Math.max(wakeRight, sample.x);
        wakeTop = Math.min(wakeTop, sample.y);
        wakeBottom = Math.max(wakeBottom, sample.y);
      }
      wakeLeft -= 60;
      wakeRight += 60;
      wakeTop -= 60;
      wakeBottom += 60;

      if (width > 0 && height > 0) {
        context.fillStyle = palette.cloud;
        // Pad grid inside canvas coordinates so parallax shift never leaves bare edges.
        const maxAlpha = palette.light ? 0.42 : 0.64;
        for (let y = -8; y < height + 16; y += 14) {
          const remaining = reveal ? reveal.radiusSquared - (y - reveal.y) ** 2 : Infinity;
          if (remaining < 0) continue;
          const reach = Math.sqrt(remaining);
          const left = reveal ? Math.max(-10, -10 + Math.ceil((reveal.x - reach + 10) / 10) * 10) : -10;
          const right = reveal ? Math.min(width + 10, reveal.x + reach) : width + 10;
          const ny = (y / height - 0.5) * 2;
          for (let x = left; x < right; x += 10) {
            const nx = (x / width - 0.5) * 2;
            let influence = 0;
            let cardInk = 0;
            let fieldOffsetX = 0;
            let fieldOffsetY = 0;
            if (
              cachedField &&
              x > fieldLeft - fieldRange &&
              x < fieldRight + fieldRange &&
              y > fieldTop - fieldRange &&
              y < fieldBottom + fieldRange
            ) {
              const dx = x - clamp(x, fieldLeft, fieldRight);
              const dy = y - clamp(y, fieldTop, fieldBottom);
              const distance = Math.hypot(dx, dy);
              influence =
                smoothStep(1 - distance / fieldRange) *
                fieldStrength *
                (fieldIsCard ? 0.78 : fieldIsAvatar ? avatarGlitch : 0.28);
              if (fieldIsCard && distance > 0 && distance < 48) {
                const seed = cellNoise(x, y, 8);
                const edge = smoothStep(distance / 10) * smoothStep(1 - distance / 48);
                cardInk = fieldStrength * edge * smoothStep((seed - 0.18) / 0.62);
              }
              fieldOffsetX =
                (Math.sign(dx) * (fieldIsCard ? 7 : 4) +
                  Math.sin(y * 0.35 + time * 25) * avatarGlitch * 9) *
                influence;
              fieldOffsetY = Math.sign(dy) * 5 * influence;
            }
            if (
              terminalField &&
              x > terminalField.left - 48 &&
              x < terminalField.left + terminalField.width + 48 &&
              y > terminalField.top - 48 &&
              y < terminalField.top + terminalField.height + 48
            ) {
              const dx = x - clamp(x, terminalField.left, terminalField.left + terminalField.width);
              const dy = y - clamp(y, terminalField.top, terminalField.top + terminalField.height);
              const distance = Math.hypot(dx, dy);
              const pressure = smoothStep(1 - distance / 48) * terminalField.energy;
              influence = Math.max(influence, pressure);
              cardInk = Math.max(cardInk, pressure * smoothStep(distance / 12) * cellNoise(x, y, 8));
              fieldOffsetX += Math.sign(dx) * pressure * 8;
              fieldOffsetY += Math.sign(dy) * pressure * 7;
            }
            if (activeWave && waveProgress < 1) {
              const dx = x - waveX;
              const dy = y - waveY;
              const distanceSquared = dx * dx + dy * dy;
              if (distanceSquared >= waveInnerSquared && distanceSquared < waveOuterSquared) {
                const distance = Math.sqrt(distanceSquared);
                const ripple =
                  smoothStep(1 - Math.abs(distance - waveCenter) / waveHalfWidth) *
                  (1 - waveProgress * 0.55);
                influence = Math.max(influence, ripple * 0.7);
                const radial = (ripple * 7) / Math.max(1, distance);
                fieldOffsetX += dx * radial;
                fieldOffsetY += dy * radial;
              }
            }
            const value = getFieldValue(x, y, nx, ny) + influence * 0.15;
            let trail = 0;
            let flash = 0;
            let clickPulse = 0;

            for (const stormNode of activeStormNodes) {
              const dx = x - stormNode.x;
              const dy = y - stormNode.y;
              const distanceSquared = dx * dx + dy * dy;
              if (distanceSquared < stormNode.radiusSquared) {
                const falloff = 1 - distanceSquared / stormNode.radiusSquared;
                const cloudAffinity = smoothStep((value + 0.04) / 0.55);
                flash = Math.max(flash, smoothStep(falloff) * stormNode.envelope * cloudAffinity);
              }
            }

            for (const pulse of activeClickPulses) {
              const dx = x - pulse.x;
              const dy = y - pulse.y;
              const distanceSquared = dx * dx + dy * dy;
              if (distanceSquared >= pulse.maxDistanceSquared) continue;

              const angle = Math.atan2(dy, dx);
              const edge =
                1 + Math.sin(angle * 5 + time * 2) * 0.11 + Math.cos(angle * 9 - time) * 0.07;
              const distance = Math.sqrt(distanceSquared) / (pulse.radius * edge);
              const core = smoothStep(1 - distance);
              const rim = smoothStep(1 - Math.abs(distance - 0.7) / 0.3) * 0.3;
              clickPulse = Math.max(clickPulse, Math.max(core, rim) * pulse.envelope);
            }

            if (
              !staticMode &&
              finePointer &&
              wake.length &&
              x >= wakeLeft &&
              x <= wakeRight &&
              y >= wakeTop &&
              y <= wakeBottom
            ) {
              for (let index = wake.length - 1; index >= 0; index -= 1) {
                const sample = wake[index];
                const age = now - sample.time;
                if (age > 1050) continue;

                const dx = x - sample.x;
                const dy = y - sample.y;
                const trailRadius = 60;
                const distanceSquared = dx * dx + dy * dy;
                if (distanceSquared >= trailRadius * trailRadius) continue;

                const spatial = 1 - distanceSquared / (trailRadius * trailRadius);
                const temporal = Math.exp(-age / 430);
                trail = Math.max(trail, spatial * spatial * temporal * sample.energy);
                if (trail > 0.96) break;
              }
            }

            const interactiveInk = trail > 0.08 || clickPulse > 0.08 || cardInk > 0.055;
            const baseThreshold = 0.14 - flash * 0.15 - trail * 0.25 - clickPulse * 0.22;
            const stormThresholdSpan = 0.065;
            if (!interactiveInk && value <= baseThreshold - stormThresholdSpan) continue;
            const stormFront = getStormFront(nx, ny, stormFlow, stormCrossPhase, stormFilamentPhase);
            const threshold = baseThreshold - stormFront * stormThresholdSpan;

            if (value > threshold || interactiveInk) {
              const cloudDepth = clamp((value - threshold) / (1 - threshold), 0, 1);
              const cloud = smoothStep(cloudDepth) * 0.68 + cloudDepth * 0.32;
              const crest = cloud * stormFront;
              const density = clamp(
                0.12 +
                  cloud * 0.72 +
                  crest * 0.14 +
                  trail * 0.76 +
                  flash * 0.23 +
                  clickPulse * 0.48 +
                  cardInk * 0.5,
                0,
                1,
              );
              const depth = 0.42 + (1 - Math.min(Math.hypot(nx, ny), 1)) * 0.72;
              const offsetX = Math.round(-parallaxX * depth * 4);
              const offsetY = Math.round(-parallaxY * depth * 3);
              const ambient = cloud * 0.47 + crest * 0.23;
              const response = Math.max(trail * 0.37, flash * 0.35, clickPulse * 0.62);
              const renderedX = x + offsetX + fieldOffsetX;
              const renderedY = y + offsetY + fieldOffsetY;

              const alpha =
                Math.min(
                  maxAlpha,
                  (ambient + response + influence * 0.15 + cardInk * 0.31) * palette.cloudContrast,
                ) *
                contentMask(renderedX, renderedY) *
                intensity;
              if (alpha < 0.008) continue;

              const glyph = chars[Math.floor(density * (chars.length - 1))];
              if (intro) {
                paintIntroGlyph(glyph, renderedX, renderedY, alpha, intro);
              } else {
                context.globalAlpha = alpha;
                context.fillText(glyph, renderedX, renderedY);
              }
            }
          }
        }

        drawGranularDots(parallaxX, parallaxY, activeStormNodes, intensity, intro, reveal);
      }

      context.globalAlpha = 1;
      if (!isStatic() && !document.hidden) {
        time += delta * 0.00094;
        frame = window.requestAnimationFrame(draw);
      }
    };

    const handleVisibility = () => {
      window.cancelAnimationFrame(frame);
      lastFrameTime = 0;
      if (!document.hidden) {
        refreshBounds();
        draw();
      }
    };

    const stopMotionState = () => {
      if (introStarted !== null) finishIntro();
      fieldHovered = false;
      fieldStrength = 0;
      stormFlash = null;
      nextStormFlashAt = stormElapsed + nextStormInterval();
      clearWake();
      clickPulses.length = 0;
      resetParallax();
    };

    syncPauseRef.current = () => {
      if (pausedRef.current) stopMotionState();
      handleVisibility();
    };

    const handleMotionPreference = (event: MediaQueryListEvent) => {
      reduceMotion = event.matches;
      if (reduceMotion) stopMotionState();
      handleVisibility();
    };

    const resizeObserver = new ResizeObserver(() => {
      width = 0;
      height = 0;
      clearWake();
      clickPulses.length = 0;
      handleVisibility();
    });

    const updateContentMask = () => {
      refreshBounds();
      if (isStatic() && !document.hidden) draw();
    };
    const layoutObserver = new ResizeObserver(updateContentMask);
    const paletteObserver = new MutationObserver(() => {
      palette = readPalette();
      refreshBounds();
      if (isStatic() && !document.hidden) draw();
    });

    repaint.current = () => {
      palette = readPalette();
      refreshBounds();
      window.cancelAnimationFrame(frame);
      draw();
    };

    resizeObserver.observe(canvas);
    paletteObserver.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme", "data-spotify-palette"],
    });
    const layoutTargets = [".content-layout", ...maskTargets.map(({ selector }) => selector)].join(", ");
    document
      .querySelectorAll<HTMLElement>(layoutTargets)
      .forEach((element) => layoutObserver.observe(element));
    refreshBounds();

    const handleWindowBlur = () => {
      fieldHovered = false;
      resetParallax();
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerover", syncField, { passive: true });
    document.documentElement.addEventListener("pointerleave", handleDocumentPointerLeave);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("scroll", updateContentMask, { passive: true });
    window.addEventListener("resize", updateContentMask, { passive: true });
    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("focusin", handleIntroFocus);
    document.addEventListener("keydown", handleIntroKey);
    motionQuery.addEventListener("change", handleMotionPreference);
    hoverQuery.addEventListener("change", handleHoverPreference);
    draw();

    return () => {
      repaint.current = null;
      syncPauseRef.current = null;
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      layoutObserver.disconnect();
      paletteObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerover", syncField);
      document.documentElement.removeEventListener("pointerleave", handleDocumentPointerLeave);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("scroll", updateContentMask);
      window.removeEventListener("resize", updateContentMask);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("focusin", handleIntroFocus);
      document.removeEventListener("keydown", handleIntroKey);
      motionQuery.removeEventListener("change", handleMotionPreference);
      hoverQuery.removeEventListener("change", handleHoverPreference);
    };
  }, [pointerTargetX, pointerTargetY, pointerX, pointerY, wave, repaint, terminalMotion]);

  return <canvas ref={canvasRef} className="ascii-field" aria-hidden="true" />;
}
