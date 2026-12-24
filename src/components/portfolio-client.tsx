"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { flushSync } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { AsciiField } from "@/components/ascii-field";
import type { TerminalMotion, ThemeWave } from "@/components/ascii-field";
import { ProfilePhotoHoverPreview } from "@/components/profile-photo-preview";
import { CodeLeafText } from "@/components/ui/code-leaf";
import type { CodeLeafMark } from "@/components/ui/code-leaf";
import { EncryptedText } from "@/components/ui/encrypted-text";
import { HoverTooltip } from "@/components/ui/hover-tooltip";
import { MusicPulse } from "@/components/ui/music-pulse";
import { PortfolioTerminal } from "@/components/ui/portfolio-terminal";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { useSpotifyPalette } from "@/components/use-spotify-palette";
import type { GitHubStatsPayload } from "@/lib/github-stats";
import {
  allReposUrl,
  copy,
  githubProfile,
  portfolioRepository,
  profileAlias,
  profileDisplayName,
  projectAliases,
  projects,
  stackItems,
  themeLabels,
} from "@/lib/portfolio-content";
import type { Language, Track } from "@/lib/portfolio-content";
import { introLogs, introTiming } from "@/lib/portfolio-intro";
import { isTheme, lightThemeQuery, motionPausedStorageKey, themes, themeStorageKey } from "@/lib/theme";
import type { Theme } from "@/lib/theme";

const languageKey = "renato0x-portfolio-language-v2";
const lastTrackKey = "renato0x-portfolio-last-track-v1";
const motionPausedKey = motionPausedStorageKey;
const themeRevealDuration = 620;
const introStyle = Object.fromEntries(
  Object.entries(introTiming).map(([key, value]) => [`--intro-${key}`, `${value}ms`]),
) as CSSProperties;

const fallbackStats: GitHubStatsPayload = {
  stats: {
    "SUB-SEEMG": { commits: 240, commitScope: "LouasDev/SistemaBiblioteca", source: "snapshot" },
    CashPad: { commits: 48, commitScope: "renato0x/CashPad", source: "snapshot" },
    Transcrypty: { commits: 27, commitScope: "renato0x/Transcrypty", source: "snapshot" },
  },
  source: "snapshot",
  snapshotLabel: {
    pt: "Contagens de referência (dez 2026).",
    en: "Snapshot counts (Dec 2026).",
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function readCachedTrack(): Track | null {
  try {
    const raw = window.localStorage.getItem(lastTrackKey);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      typeof value.title !== "string" ||
      typeof value.artist !== "string" ||
      !isHttpsUrl(value.cover)
    ) {
      return null;
    }
    return { title: value.title, artist: value.artist, cover: value.cover, source: "cached" };
  } catch {
    return null;
  }
}

function IntroOutline() {
  return (
    <svg className="intro-outline" aria-hidden="true" focusable="false">
      <rect pathLength="100" />
    </svg>
  );
}

function LocaleSwap({
  children,
  className = "",
  block = false,
  ready,
  transitionId,
  highlightTerms = [],
}: {
  children: string;
  className?: string;
  block?: boolean;
  ready: boolean;
  transitionId: number;
  highlightTerms?: readonly CodeLeafMark[];
}) {
  const reduceMotion = useReducedMotion();
  const [activeTransition, setActiveTransition] = useState(0);
  const completedTransition = useRef(0);
  const slotClass = `locale-slot${block ? " locale-slot--block" : ""}${className ? ` ${className}` : ""}`;
  const textClass = `locale-swap${block ? " locale-swap--block" : ""}`;

  useLayoutEffect(() => {
    if (!ready || reduceMotion || transitionId === 0) return;

    if (completedTransition.current !== transitionId) {
      completedTransition.current = transitionId;
      setActiveTransition(transitionId);
    }

    const timeout = window.setTimeout(() => {
      setActiveTransition((current) => (current === transitionId ? 0 : current));
    }, 950);

    return () => window.clearTimeout(timeout);
  }, [ready, reduceMotion, transitionId]);

  if (!ready || reduceMotion || activeTransition !== transitionId || transitionId === 0) {
    return (
      <span className={slotClass}>
        <span className={textClass}>
          <CodeLeafText text={children} terms={highlightTerms} />
        </span>
      </span>
    );
  }

  return (
    <span className={slotClass}>
      <EncryptedText
        key={transitionId}
        text={children}
        highlightTerms={highlightTerms}
        className={`${textClass} locale-settle`}
        revealMode="organic"
        revealDurationMs={800}
        scrambleRatio={0.2}
        flipDelayMs={150}
        glitchIntervalMs={0}
        charset=".:=+*#@"
        encryptedClassName="scrambled-text"
      />
    </span>
  );
}

function ExternalArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 11 11 5" />
      <path d="M6.5 5H11v4.5" />
    </svg>
  );
}

export default function PortfolioClient({
  initialStats = fallbackStats,
}: {
  initialStats?: GitHubStatsPayload;
}) {
  const [language, setLanguage] = useState<Language>("pt");
  const [theme, setTheme] = useState<Theme | null>(null);
  const manualTheme = useRef<Theme | null>(null);
  const themeTransition = useRef<ViewTransition | null>(null);
  const wave = useRef<ThemeWave | null>(null);
  const repaint = useRef<(() => void) | null>(null);
  const terminalMotion = useRef<TerminalMotion | null>(null);
  const [introStep, setIntroStep] = useState(-1);
  const [localeMotionReady, setLocaleMotionReady] = useState(false);
  const [localeTransitionId, setLocaleTransitionId] = useState(0);
  const [asciiPaused, setAsciiPaused] = useState(false);
  const reduceMotion = useReducedMotion();
  const [track, setTrack] = useState<Track | null>(null);
  const isPlaying = track?.source === "spotify" || track?.source === "discord";
  useSpotifyPalette(track?.cover, isPlaying);
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const [showingAlias, setShowingAlias] = useState(false);
  const [aliasTransitionId, setAliasTransitionId] = useState(0);
  const currentCopy = copy[language];
  const profileHeadingText = showingAlias ? profileAlias : profileDisplayName;

  useEffect(() => {
    const system = window.matchMedia(lightThemeQuery);
    try {
      const saved = window.localStorage.getItem(themeStorageKey);
      if (isTheme(saved)) manualTheme.current = saved;
    } catch {
      // Follow system preference until visitor chooses a theme.
    }

    const syncTheme = () => {
      const next = manualTheme.current ?? (system.matches ? "light" : "dark");
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    syncTheme();
    system.addEventListener("change", syncTheme);
    return () => system.removeEventListener("change", syncTheme);
  }, []);

  useEffect(() => {
    try {
      const savedLanguage = window.localStorage.getItem(languageKey);
      if (savedLanguage === "en" || savedLanguage === "pt") setLanguage(savedLanguage);
      const savedPaused = window.localStorage.getItem(motionPausedKey);
      if (savedPaused === "1") setAsciiPaused(true);
      setTrack(readCachedTrack());
    } catch {
      // Keep PT-BR default when storage is unavailable.
    }
    const frame = window.requestAnimationFrame(() => setLocaleMotionReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "pt-BR";
    document.title = currentCopy.title;
  }, [language, currentCopy.title]);

  useEffect(() => {
    let active = true;
    let timeout: number | null = null;
    let controller: AbortController | null = null;

    const clearTimer = () => {
      if (timeout !== null) {
        window.clearTimeout(timeout);
        timeout = null;
      }
    };

    const scheduleNext = () => {
      clearTimer();
      if (active && !document.hidden) {
        timeout = window.setTimeout(() => {
          void refreshTrack();
        }, 15_000);
      }
    };

    const refreshTrack = async () => {
      if (!active || document.hidden) return;
      controller?.abort();
      const currentController = new AbortController();
      controller = currentController;

      try {
        const response = await fetch("/api/spotify/now-playing", {
          cache: "no-store",
          signal: currentController.signal,
        });

        if (!active || controller !== currentController) return;
        if (response.status === 204 || !response.ok) {
          setTrack((current) => (current ? { ...current, source: "cached" } : null));
          return;
        }

        const value: unknown = await response.json();
        if (
          !isRecord(value) ||
          typeof value.title !== "string" ||
          typeof value.artist !== "string" ||
          !isHttpsUrl(value.cover) ||
          (value.source !== "spotify" &&
            value.source !== "discord" &&
            value.source !== "recent" &&
            value.source !== "stored")
        ) {
          setTrack((current) => (current ? { ...current, source: "cached" } : null));
          return;
        }

        const nextTrack: Track = {
          title: value.title,
          artist: value.artist,
          cover: value.cover,
          source: value.source,
        };
        setTrack(nextTrack);
        try {
          window.localStorage.setItem(
            lastTrackKey,
            JSON.stringify({
              title: nextTrack.title,
              artist: nextTrack.artist,
              cover: nextTrack.cover,
            }),
          );
        } catch {
          // Track stays visible for this session without storage.
        }
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (active) setTrack((current) => (current ? { ...current, source: "cached" } : null));
      } finally {
        if (active && controller === currentController) {
          scheduleNext();
        }
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clearTimer();
        controller?.abort();
      } else {
        void refreshTrack();
      }
    };

    if (!document.hidden) {
      void refreshTrack();
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      clearTimer();
      controller?.abort();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const changeLanguage = (nextLanguage: Language) => {
    if (nextLanguage === language) return;
    setLocaleTransitionId((current) => current + 1);
    setLanguage(nextLanguage);
    try {
      window.localStorage.setItem(languageKey, nextLanguage);
    } catch {
      // Language still updates for the active view.
    }
  };

  const toggleAsciiPaused = () => {
    setAsciiPaused((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(motionPausedKey, next ? "1" : "0");
      } catch {
        // State still updates for this view.
      }
      return next;
    });
  };

  const toggleProfileAlias = () => {
    setAliasTransitionId((current) => current + 1);
    setShowingAlias((current) => !current);
  };

  const changeTheme = (next: Theme) => {
    const root = document.documentElement;
    const current = manualTheme.current ?? root.dataset.theme;
    manualTheme.current = next;
    try {
      window.localStorage.setItem(themeStorageKey, next);
    } catch {
      // Theme still applies to the active view.
    }
    if (current === next) return;

    const apply = () => {
      root.dataset.theme = next;
      setTheme(next);
    };
    const trigger = document.querySelector<HTMLButtonElement>(
      `.theme-switch [data-theme-choice="${next}"]`,
    );
    if (
      !trigger ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.hidden ||
      !document.startViewTransition ||
      themeTransition.current
    ) {
      themeTransition.current?.skipTransition();
      wave.current = null;
      apply();
      repaint.current?.();
      return;
    }

    const bounds = trigger.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty("--theme-x", `${x}px`);
    root.style.setProperty("--theme-y", `${y}px`);
    root.style.setProperty("--theme-radius", `${radius}px`);
    root.style.setProperty("--theme-duration", `${themeRevealDuration}ms`);
    root.dataset.themeWave = "active";

    const transition = document.startViewTransition(() => {
      if (manualTheme.current !== next) return;
      flushSync(apply);
      repaint.current?.();
    });
    themeTransition.current = transition;
    void transition.ready.then(
      () => {
        if (manualTheme.current === next) {
          const reveal = document
            .getAnimations()
            .find((animation) => animation instanceof CSSAnimation && animation.animationName === "theme-reveal");
          wave.current = { x, y, radius, startedAt: performance.now(), reveal };
        }
      },
      () => {},
    );
    const finish = () => {
      themeTransition.current = null;
      wave.current = null;
      delete root.dataset.themeWave;
    };
    void transition.finished.then(finish, finish);
  };

  const handleCoverError = () => {
    if (track) setFailedCover(track.cover);
  };

  const animateTerminal = useCallback((bounds: DOMRect, opening: boolean) => {
    terminalMotion.current = { bounds, opening, startedAt: performance.now() };
  }, []);

  const handleIntroDone = useCallback(() => {
    setIntroStep(-1);
  }, []);

  const [bioLead, bioRest] = currentCopy.bio;
  const assembling = introStep >= 0;
  const visibleIntroLogs = assembling ? introLogs.slice(Math.max(0, introStep - 1), introStep + 1) : [];
  const statusPrefix = currentCopy.statusReady.endsWith(currentCopy.statusReadyShort)
    ? currentCopy.statusReady.slice(0, -currentCopy.statusReadyShort.length)
    : "";

  return (
    <>
      <AsciiField
        wave={wave}
        repaint={repaint}
        terminalMotion={terminalMotion}
        paused={asciiPaused}
        onIntroStep={setIntroStep}
        onIntroDone={handleIntroDone}
      />
      <svg className="spotify-icon-palette" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="spotify-icon-tone" colorInterpolationFilters="sRGB">
          <feFlood style={{ floodColor: "var(--soft)" }} />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </svg>
      <main className="page" aria-label={currentCopy.content} style={introStyle}>
        <header className="utility">
          <PortfolioTerminal
            language={language}
            theme={theme}
            about={currentCopy.bio}
            projects={projects.map((project) => ({
              name: project.name,
              href: project.href,
              aliases: projectAliases[project.name],
              description: project.description,
            }))}
            github={githubProfile}
            repository={portfolioRepository}
            track={track}
            onTheme={changeTheme}
            onLanguage={changeLanguage}
            onMotion={animateTerminal}
          />
          {assembling && (
            <div className="launch-log" aria-hidden="true">
              {visibleIntroLogs.map((log) => (
                <span key={log.at} data-complete={log.ok}>
                  [{log.ok ? "OK" : "··"}] {log[language]}
                </span>
              ))}
            </div>
          )}
          <div
            className="preference-switch theme-switch"
            data-pending={theme === null || undefined}
            role="group"
            aria-label={language === "pt" ? "Tema" : "Theme"}
          >
            {themes.map((option) => (
              <button
                key={option}
                type="button"
                data-theme-choice={option}
                aria-label={themeLabels[language][option]}
                aria-pressed={theme === option}
                onClick={() => changeTheme(option)}
              >
                {theme === option && (
                  <motion.span
                    layoutId="theme-indicator"
                    className="preference-indicator"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 520, damping: 38 }
                    }
                  />
                )}
                <svg
                  className="preference-label"
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {option === "light" ? (
                    <>
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19" />
                    </>
                  ) : option === "dark" ? (
                    <path d="M20.5 14.4A8.7 8.7 0 0 1 9.6 3.5a8.7 8.7 0 1 0 10.9 10.9Z" />
                  ) : (
                    <>
                      <path d="M9 17V6l12-2v11" />
                      <ellipse cx="6" cy="17.5" rx="3" ry="2.5" />
                      <ellipse cx="18" cy="15.5" rx="3" ry="2.5" />
                    </>
                  )}
                </svg>
              </button>
            ))}
          </div>
          <div
            className="preference-switch language-switch"
            role="group"
            aria-label={language === "pt" ? "Idioma" : "Language"}
          >
            <button
              type="button"
              lang="pt-BR"
              aria-label="Português"
              onClick={() => changeLanguage("pt")}
              aria-pressed={language === "pt"}
            >
              {language === "pt" &&
                (localeMotionReady ? (
                  <motion.span
                    layoutId="language-indicator"
                    className="preference-indicator"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 520, damping: 38 }
                    }
                  />
                ) : (
                  <span className="preference-indicator" />
                ))}
              <span className="preference-label">PT</span>
            </button>
            <button
              type="button"
              lang="en"
              aria-label="English"
              onClick={() => changeLanguage("en")}
              aria-pressed={language === "en"}
            >
              {language === "en" &&
                (localeMotionReady ? (
                  <motion.span
                    layoutId="language-indicator"
                    className="preference-indicator"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 520, damping: 38 }
                    }
                  />
                ) : (
                  <span className="preference-indicator" />
                ))}
              <span className="preference-label">EN</span>
            </button>
          </div>
        </header>

        <div className="content-layout">
          <aside className="profile-column" aria-label={currentCopy.profile}>
            <div className="profile-head">
              <ProfilePhotoHoverPreview
                src="/assets/profile.webp"
                label={
                  language === "pt"
                    ? "Prévia da foto de perfil de Renato Monteiro"
                    : "Preview Renato Monteiro’s profile photo"
                }
                outline={<IntroOutline />}
              />
              <div className="profile-details">
                <div className="profile-identity">
                  <span className="profile-name-wrap">
                    <h1 className="profile-name">
                      {aliasTransitionId > 0 && !reduceMotion ? (
                        <EncryptedText
                          key={`${profileHeadingText}-${aliasTransitionId}`}
                          text={profileHeadingText}
                          encryptedClassName="scrambled-text"
                          revealDelayMs={36}
                          flipDelayMs={36}
                          glitchIntervalMs={0}
                        />
                      ) : (
                        profileHeadingText
                      )}
                    </h1>
                  </span>
                  <button
                    type="button"
                    className="profile-handle"
                    aria-label={currentCopy.handleLabel}
                    aria-pressed={showingAlias}
                    onClick={toggleProfileAlias}
                  >
                    @{profileAlias}
                  </button>
                </div>
                <p className="profile-role">
                  <LocaleSwap ready={localeMotionReady} transitionId={localeTransitionId}>
                    {currentCopy.role}
                  </LocaleSwap>
                </p>
              </div>
            </div>

            <nav className="socials" aria-label={currentCopy.socialLinks}>
              <HoverTooltip
                as="a"
                label="Instagram"
                href="https://www.instagram.com/renato0x/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <img src="/assets/social/instagram.svg" alt="" width={18} height={18} />
              </HoverTooltip>
              <HoverTooltip
                as="a"
                label="GitHub"
                href={githubProfile}
                target="_blank"
                rel="noopener noreferrer"
              >
                <img src="/assets/social/github.svg" alt="" width={18} height={18} />
              </HoverTooltip>
              <HoverTooltip
                as="a"
                label="Discord"
                href="https://discord.com/users/726487228187934723"
                target="_blank"
                rel="noopener noreferrer"
              >
                <img src="/assets/social/discord.svg" alt="" width={18} height={18} />
              </HoverTooltip>
              <HoverTooltip
                as="a"
                label="LinkedIn"
                href="https://www.linkedin.com/in/renato-mont/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="monogram" aria-hidden="true">
                  in
                </span>
              </HoverTooltip>
            </nav>
          </aside>

          <section className="bio-block" aria-label={currentCopy.about}>
            <p>
              <LocaleSwap
                block
                ready={localeMotionReady}
                transitionId={localeTransitionId}
                highlightTerms={currentCopy.bioHighlights}
              >
                {bioLead}
              </LocaleSwap>
            </p>
            <p>
              <LocaleSwap block ready={localeMotionReady} transitionId={localeTransitionId}>
                {bioRest}
              </LocaleSwap>
            </p>
          </section>

          <section className="stacks" aria-label={currentCopy.technologies}>
            <ul className="stack-row" role="list" aria-label={currentCopy.technologyList}>
              {stackItems.map(([name, image], index) => (
                <HoverTooltip
                  as="li"
                  className="stack-item"
                  label={name}
                  key={name}
                  style={{ "--stack-index": index } as CSSProperties}
                >
                  <img src={image} alt="" width={20} height={20} />
                </HoverTooltip>
              ))}
            </ul>
          </section>

          <section className="projects" aria-labelledby="projects-title">
            <h2 className="projects-heading" id="projects-title">
              <LocaleSwap ready={localeMotionReady} transitionId={localeTransitionId}>
                {currentCopy.projects}
              </LocaleSwap>
            </h2>
            <div className="project-grid">
              {projects.map((project, index) => {
                const statsEntry = initialStats.stats[project.name];
                const signals = project.getSignals(language, statsEntry.commits);

                return (
                  <SpotlightCard
                    as="article"
                    className={project.lead ? "project-card project-card--lead" : "project-card"}
                    style={{ "--n": index + 1 } as CSSProperties}
                    key={project.name}
                  >
                    <IntroOutline />
                    <div className="project-head">
                      <img
                        className="project-mark"
                        src={project.logo}
                        alt=""
                        width={40}
                        height={40}
                      />
                      <h3>
                        <a
                          className="project-primary-link"
                          href={project.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {project.name}
                        </a>
                      </h3>
                      <ExternalArrowIcon className="project-open" />
                    </div>
                    <p className="project-description">
                      <LocaleSwap block ready={localeMotionReady} transitionId={localeTransitionId}>
                        {project.description[language]}
                      </LocaleSwap>
                    </p>
                    {project.note && (
                      <p className="project-note">
                        <LocaleSwap block ready={localeMotionReady} transitionId={localeTransitionId}>
                          {project.note[language]}
                        </LocaleSwap>
                      </p>
                    )}
                    <p className="project-stack">{project.stack}</p>
                    <dl className="project-signals">
                      {signals.map((signal) => (
                        <div
                          key={signal.text}
                          className={
                            signal.kind === "commit"
                              ? "project-signal project-signal--commit"
                              : "project-signal"
                          }
                        >
                          <dt className="sr-only">
                            {signal.kind === "commit"
                              ? `${language === "pt" ? "Origem" : "Source"}: ${statsEntry.commitScope}`
                              : project.name}
                          </dt>
                          <dd>{signal.text}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="project-actions">
                      {project.links.map((link) => (
                        <a
                          key={link.href}
                          className="project-action-link"
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {link.label[language]}
                          <span className="sr-only">
                            {link.primary
                              ? language === "pt"
                                ? ` de ${project.name}`
                                : ` for ${project.name}`
                              : ` ${project.name}`}
                          </span>
                        </a>
                      ))}
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
            {initialStats.source !== "live" && (
              <p className="projects-snapshot">{initialStats.snapshotLabel[language]}</p>
            )}
            <a
              className="all-repos-link"
              href={allReposUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{currentCopy.allRepos}</span>
              <ExternalArrowIcon />
            </a>
          </section>

          <SpotlightCard
            as="section"
            className="music-card"
            aria-label={currentCopy.spotify}
            data-source={track?.source ?? "empty"}
            data-playing={isPlaying}
          >
            <IntroOutline />
            <div className="music-art-column">
              <div className="music-art">
                {track && failedCover !== track.cover ? (
                  <img
                    className="music-cover"
                    src={track.cover}
                    alt=""
                    width={60}
                    height={60}
                    referrerPolicy="no-referrer"
                    onError={handleCoverError}
                  />
                ) : (
                  <div className="music-art-empty" aria-hidden="true" />
                )}
              </div>
              <MusicPulse
                trackKey={track ? JSON.stringify([track.title, track.artist]) : null}
                playing={isPlaying}
                paused={asciiPaused}
              />
            </div>
            <div className="music-info" aria-live="polite">
              <div className="music-heading">
                <span className="music-brand">
                  <img
                    className="spotify-mark"
                    src="/assets/social/spotify.svg"
                    alt=""
                    width={14}
                    height={14}
                  />
                  <span>{currentCopy.spotify}</span>
                </span>
                <LocaleSwap
                  className="music-state"
                  ready={localeMotionReady}
                  transitionId={localeTransitionId}
                >
                  {track?.source === "spotify"
                    ? currentCopy.listening
                    : track?.source === "discord"
                      ? currentCopy.viaDiscord
                      : track
                        ? currentCopy.lastPlayed
                        : currentCopy.noPlayback}
                </LocaleSwap>
              </div>
              <p className="music-title">
                {track ? (
                  <EncryptedText
                    text={track.title}
                    encryptedClassName="scrambled-text"
                    revealDelayMs={32}
                    flipDelayMs={28}
                    glitchIntervalMs={0}
                  />
                ) : (
                  currentCopy.noRecentTrack
                )}
              </p>
              <p className="music-artist">
                {track ? (
                  <EncryptedText
                    text={track.artist}
                    encryptedClassName="scrambled-text"
                    revealDelayMs={32}
                    flipDelayMs={28}
                    glitchIntervalMs={0}
                  />
                ) : (
                  currentCopy.noRecentArtist
                )}
              </p>
            </div>
          </SpotlightCard>
        </div>

        <footer
          className="portfolio-status"
          aria-label={language === "pt" ? "Status do portfólio" : "Portfolio status"}
        >
          <div className="portfolio-status-meta">
            <span className="portfolio-status-state" role="status">
              <span className="status-dot" aria-hidden="true" />
              {assembling ? (
                currentCopy.statusStarting
              ) : (
                <>
                  <span className="status-prefix">{statusPrefix}</span>
                  {currentCopy.statusReadyShort}
                </>
              )}
            </span>
            <button
              type="button"
              className="status-motion-toggle"
              aria-pressed={asciiPaused}
              aria-label={asciiPaused ? currentCopy.resumeAriaLabel : currentCopy.pauseAriaLabel}
              onClick={toggleAsciiPaused}
            >
              {asciiPaused ? currentCopy.resumeAnimations : currentCopy.pauseAnimations}
            </button>
          </div>
          <a href={portfolioRepository} target="_blank" rel="noopener noreferrer">
            <span className="status-chevron" aria-hidden="true">
              &gt;
            </span>{" "}
            <span>{currentCopy.siteSource}</span>
          </a>
        </footer>
      </main>
    </>
  );
}
