"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { isTheme, themes } from "@/lib/theme";
import type { Theme } from "@/lib/theme";

type Language = "pt" | "en";
type Track = { title: string; artist: string; source: string };
type Project = {
  name: string;
  href: string;
  aliases: readonly string[];
  description?: Record<Language, string>;
};
type TerminalProps = {
  language: Language;
  theme: Theme | null;
  about: readonly string[];
  projects: readonly Project[];
  github: string;
  repository: string;
  track: Track | null;
  onTheme: (theme: Theme) => void;
  onLanguage: (language: Language) => void;
  onMotion: (bounds: DOMRect, opening: boolean) => void;
};
type HelpRow = readonly [command: string, description: string];
type Entry =
  | { id: number; command: string; kind: "text"; output: string }
  | { id: number; command: string; kind: "help"; rows: readonly HelpRow[] };

const commands = [
  "help",
  "about",
  "projects",
  "open",
  "github",
  "repo",
  "theme",
  "lang",
  "spotify",
  "clear",
  "exit",
];
const quickCommands = ["help", "projects", "theme", "spotify"];
const normalizeProject = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const FOCUSABLE_SELECTOR =
  'button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])';
export const terminalDuration = 520;

export function PortfolioTerminal(props: TerminalProps) {
  const { language, theme, projects, track, onMotion } = props;
  const pt = language === "pt";
  const id = useId();
  const [reduced, setReduced] = useState(false);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const counter = useRef(0);
  const history = useRef<string[]>([]);
  const historyIndex = useRef(0);
  const draft = useRef("");
  const previousFocus = useRef<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  const focusInput = () => field.current?.focus({ preventScroll: true });

  const toggle = useCallback(
    (next: boolean, focusImmediately = false) => {
      if (next === open) return;
      if (next) {
        previousFocus.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        flushSync(() => setOpen(true));
        if (panel.current) {
          panel.current.inert = false;
          onMotion(panel.current.getBoundingClientRect(), true);
        }
        if (focusImmediately || reduced) {
          field.current?.focus({ preventScroll: true });
        }
        return;
      }

      if (panel.current) {
        panel.current.inert = true;
        onMotion(panel.current.getBoundingClientRect(), false);
      }
      setOpen(false);
      const returnTo = previousFocus.current;
      if (returnTo?.isConnected && returnTo !== document.body) {
        returnTo.focus();
      } else {
        trigger.current?.focus({ preventScroll: true });
      }
    },
    [open, reduced, onMotion],
  );

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target !== field.current &&
        target.closest("input,textarea,select,[contenteditable]:not([contenteditable=false])")
      ) {
        return;
      }
      if (event.key === "Escape" && open) {
        event.preventDefault();
        toggle(false);
      } else if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        toggle(!open);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open, toggle]);

  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const element = panel.current;
    if (!viewport || !element) return;
    const fit = () => {
      element.style.setProperty("--terminal-visible-height", `${viewport.height}px`);
    };
    fit();
    viewport.addEventListener("resize", fit);
    return () => viewport.removeEventListener("resize", fit);
  }, [open]);

  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [entries, open]);

  const typed = input.trimStart().toLowerCase().replace(/\s+/g, " ");
  const [verb, ...parts] = typed.trim().split(/\s+/);
  const argument = parts.join(" ");
  const candidates =
    verb === "open"
      ? projects
          .filter(({ name, aliases }) =>
            [name, ...aliases].some((alias) =>
              normalizeProject(alias).startsWith(normalizeProject(argument)),
            ),
          )
          .map(({ name }) => `open ${name}`)
      : verb === "theme"
        ? themes.map((option) => `theme ${option}`)
        : verb === "lang"
          ? ["lang pt", "lang en"]
          : typed
            ? commands
            : quickCommands;
  const suggestions = candidates
    .filter((candidate) => candidate.toLowerCase().startsWith(typed) || verb === "open")
    .filter((candidate) => candidate.toLowerCase() !== typed)
    .slice(0, 5);

  const handleDialogKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab" || event.defaultPrevented || !panel.current) return;
    const focusables = Array.from(
      panel.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    );
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    } else if (!active || !panel.current.contains(active)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  };

  const submit = () => {
    const command = input.trim();
    if (!command) return;
    setInput("");
    draft.current = "";
    history.current = [...history.current.slice(-99), command];
    historyIndex.current = history.current.length;
    const reply = (output: string) => {
      const entry: Entry = { id: ++counter.current, command, kind: "text", output };
      setEntries((previous) => [...previous.slice(-99), entry]);
    };
    const openLink = (href: string) => {
      window.open(href, "_blank", "noopener,noreferrer");
      reply(href);
    };
    const usage = (example: string) => reply(`${pt ? "Use" : "Usage"} ${example}`);

    switch (verb) {
      case "help": {
        const helpRows: readonly HelpRow[] = pt
          ? [
              ["help", "listar comandos"],
              ["about", "apresentação"],
              ["projects", "listar projetos"],
              ["open <projeto>", "abrir projeto"],
              ["github", "perfil no GitHub"],
              ["repo", "código deste site"],
              ["theme light|dark|spotify", "trocar tema"],
              ["lang pt|en", "trocar idioma"],
              ["spotify", "música atual ou recente"],
              ["clear", "limpar histórico"],
              ["exit", "fechar terminal"],
            ]
          : [
              ["help", "list commands"],
              ["about", "introduction"],
              ["projects", "list projects"],
              ["open <project>", "open project"],
              ["github", "GitHub profile"],
              ["repo", "site source"],
              ["theme light|dark|spotify", "switch theme"],
              ["lang pt|en", "switch language"],
              ["spotify", "active or recent track"],
              ["clear", "clear history"],
              ["exit", "close terminal"],
            ];
        const entry: Entry = { id: ++counter.current, command, kind: "help", rows: helpRows };
        setEntries((previous) => [...previous.slice(-99), entry]);
        break;
      }
      case "about":
        reply(props.about.join("\n\n"));
        break;
      case "projects":
        reply(
          projects
            .map(({ name, description }) => {
              const summary = description?.[language];
              return summary ? `open ${name}\n  ${summary}` : `open ${name}`;
            })
            .join("\n\n"),
        );
        break;
      case "open": {
        if (!argument) {
          usage(pt ? "open <projeto>" : "open <project>");
          break;
        }
        const query = normalizeProject(argument);
        const project =
          query &&
          projects.find(({ name, aliases }) =>
            [name, ...aliases].some((alias) => normalizeProject(alias) === query),
          );
        if (project) openLink(project.href);
        else reply(pt ? "Projeto desconhecido. Digite projects." : "Unknown project. Type projects.");
        break;
      }
      case "github":
        openLink(props.github);
        break;
      case "repo":
        openLink(props.repository);
        break;
      case "theme":
        if (!argument) {
          reply(
            `${pt ? "Tema atual" : "Current theme"}: ${theme ?? "dark"}\n${themes.join(" | ")}`,
          );
        } else if (isTheme(argument)) {
          props.onTheme(argument);
          reply(`${pt ? "Tema" : "Theme"}: ${argument}`);
        } else {
          usage("theme light|dark|spotify");
        }
        break;
      case "lang":
        if (argument === "pt" || argument === "en") {
          props.onLanguage(argument);
          reply(argument === "pt" ? "Idioma: Português" : "Language: English");
        } else {
          usage("lang pt|en");
        }
        break;
      case "spotify":
        if (!track) {
          reply(
            pt
              ? "Nenhuma faixa recente ou ativa no Spotify ou Discord."
              : "No active or recent track on Spotify or Discord.",
          );
        } else {
          const status =
            track.source === "spotify"
              ? pt
                ? "Tocando agora"
                : "Now playing"
              : track.source === "discord"
                ? pt
                  ? "Tocando via Discord"
                  : "Playing via Discord"
                : pt
                  ? "Última faixa conhecida"
                  : "Last known track";
          reply(`${status}\n${track.title} - ${track.artist}`);
        }
        break;
      case "clear":
        setEntries([]);
        history.current = [];
        historyIndex.current = 0;
        break;
      case "exit":
        toggle(false);
        break;
      default:
        reply(
          pt
            ? `Comando "${verb}" não encontrado. Digite help para ver a lista.`
            : `Command "${verb}" not found. Type help to list commands.`,
        );
    }
  };

  return (
    <div className="terminal-dock">
      <button
        ref={trigger}
        type="button"
        className="terminal-trigger"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => toggle(!open, matchMedia("(pointer: coarse)").matches)}
      >
        <span aria-hidden="true">&gt;</span> terminal
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="terminal-backdrop"
            className="terminal-backdrop"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => toggle(false)}
          />
        )}
        {open && (
          <motion.section
            key="terminal-panel"
            id={id}
            ref={panel}
            className="terminal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={pt ? "Terminal ASCII" : "ASCII terminal"}
            initial={reduced ? false : { opacity: 0, scale: 0.98, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.985, y: -6 }}
            transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            onKeyDown={handleDialogKeyDown}
            onAnimationComplete={() => {
              if (
                panel.current &&
                !panel.current.inert &&
                (document.activeElement === trigger.current ||
                  document.activeElement === previousFocus.current)
              ) {
                focusInput();
              }
            }}
          >
            <svg className="terminal-trace" aria-hidden="true">
              <rect pathLength="1" />
            </svg>
            <div
              className="terminal-log"
              ref={log}
              role="log"
              tabIndex={entries.length ? 0 : undefined}
              aria-label={pt ? "Histórico do terminal" : "Terminal history"}
            >
              {entries.map((entry) => (
                <div className="terminal-entry" key={entry.id}>
                  <div className="terminal-command">
                    <span aria-hidden="true">&gt;</span> {entry.command}
                  </div>
                  {entry.kind === "help" ? (
                    <dl className="terminal-help">
                      {entry.rows.map(([cmd, desc]) => (
                        <div className="terminal-help-row" key={cmd}>
                          <dt>{cmd}</dt>
                          <dd>{desc}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <div className="terminal-output">{entry.output}</div>
                  )}
                </div>
              ))}
            </div>
            <form
              className="terminal-input"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <span aria-hidden="true">&gt;</span>
              <input
                ref={field}
                aria-label={pt ? "Comando" : "Command"}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="go"
                placeholder={pt ? "Comando" : "Command"}
                maxLength={180}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (
                    (event.key === "ArrowUp" || event.key === "ArrowDown") &&
                    history.current.length
                  ) {
                    event.preventDefault();
                    if (historyIndex.current === history.current.length) {
                      draft.current = input;
                    }
                    const direction = event.key === "ArrowUp" ? -1 : 1;
                    historyIndex.current = Math.max(
                      0,
                      Math.min(history.current.length, historyIndex.current + direction),
                    );
                    setInput(history.current[historyIndex.current] ?? draft.current);
                  } else if (
                    event.key === "Tab" &&
                    !event.shiftKey &&
                    typed &&
                    suggestions[0]
                  ) {
                    event.preventDefault();
                    setInput(suggestions[0]);
                  }
                }}
              />
              <button type="submit" disabled={!input.trim()}>
                {pt ? "Executar" : "Run"}
              </button>
            </form>
            {suggestions.length > 0 && (
              <div className="terminal-assist">
                <div
                  className="terminal-suggestions"
                  role="group"
                  aria-label={pt ? "Sugestões" : "Suggestions"}
                >
                  {suggestions.map((candidate) => (
                    <button
                      key={candidate}
                      type="button"
                      onClick={() => {
                        setInput(candidate);
                        focusInput();
                      }}
                    >
                      {candidate}
                    </button>
                  ))}
                </div>
                <span className="terminal-escape" aria-hidden="true">
                  Esc
                </span>
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
