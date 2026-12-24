import type { CodeLeafMark } from "@/components/ui/code-leaf";
import type { Theme } from "@/lib/theme";

export type Language = "pt" | "en";
export type ProjectName = "SUB-SEEMG" | "CashPad" | "Transcrypty";
export type TrackSource = "spotify" | "discord" | "recent" | "stored" | "cached";

export type Track = {
  title: string;
  artist: string;
  cover: string;
  source: TrackSource;
};

export type ProjectLink = {
  label: Record<Language, string>;
  href: string;
  primary?: boolean;
};

export type ProjectSignal = {
  text: string;
  kind?: "commit" | "meta";
};

export type Project = {
  name: ProjectName;
  lead?: boolean;
  logo: string;
  href: string;
  stack: string;
  description: Record<Language, string>;
  note?: Record<Language, string>;
  links: readonly ProjectLink[];
  getSignals: (language: Language, commits: number) => readonly ProjectSignal[];
};

export type PageCopy = {
  title: string;
  content: string;
  about: string;
  handleLabel: string;
  role: string;
  bio: readonly [string, string];
  bioHighlights: readonly CodeLeafMark[];
  technologies: string;
  technologyList: string;
  projects: string;
  openProject: (name: string) => string;
  allRepos: string;
  snapshotNote: string;
  profile: string;
  socialLinks: string;
  spotify: string;
  noPlayback: string;
  noRecentTrack: string;
  noRecentArtist: string;
  lastPlayed: string;
  listening: string;
  viaDiscord: string;
  statusStarting: string;
  statusReady: string;
  statusReadyShort: string;
  pauseAnimations: string;
  resumeAnimations: string;
  pauseAriaLabel: string;
  resumeAriaLabel: string;
  siteSource: string;
};

export const COMPACT_QUERY = "(max-width: 55.9375rem)";
export const PHONE_QUERY = "(max-width: 39.9375rem)";
export const FINE_HOVER_QUERY = "(any-hover: hover) and (any-pointer: fine)";
export const COARSE_POINTER_QUERY = "(pointer: coarse)";

export const profileDisplayName = "Renato Monteiro";
export const profileAlias = "renato0x";
export const githubProfile = "https://github.com/renato0x";
export const portfolioRepository = "https://github.com/renato0x/renato0x-website";
export const allReposUrl = "https://github.com/renato0x?tab=repositories";

export const projectAliases: Record<ProjectName, readonly string[]> = {
  "SUB-SEEMG": ["sub", "seemg"],
  CashPad: ["cash"],
  Transcrypty: ["transcrypt", "trans"],
};

export const themeLabels: Record<Language, Record<Theme, string>> = {
  pt: { light: "Tema claro", dark: "Tema escuro", spotify: "Tema Spotify" },
  en: { light: "Light theme", dark: "Dark theme", spotify: "Spotify theme" },
};

export const stackItems = [
  ["Next.js", "/assets/stack/nextdotjs.svg"],
  ["TypeScript", "/assets/stack/typescript.svg"],
  ["C#", "/assets/stack/csharp.svg"],
  ["JavaScript", "/assets/stack/javascript.svg"],
  ["Firebase", "/assets/stack/firebase.svg"],
  ["Python", "/assets/stack/python.svg"],
  ["Tailwind CSS", "/assets/stack/tailwindcss.svg"],
  ["Vercel", "/assets/stack/vercel.svg"],
  ["NumPy", "/assets/stack/numpy.svg"],
] as const;

export const projects: readonly Project[] = [
  {
    name: "SUB-SEEMG",
    lead: true,
    logo: "/assets/projects/SUB-SEEMG.png",
    href: "https://github.com/renato0x/SUB-SEEMG",
    stack: "C#, .NET 4.8, WinForms, SQL CE 4.0, MSTest",
    description: {
      pt: "Sistema desktop com banco local para bibliotecas escolares (iniciativa SEE/MG): acervo, circulação, relatórios e etiquetas.",
      en: "Local-database desktop library system for Minas Gerais schools (SEE/MG initiative): catalog, loans, reports, and labels.",
    },
    note: {
      pt: "Registro público; código C# em LouasDev/SistemaBiblioteca.",
      en: "Public record; C# source in LouasDev/SistemaBiblioteca.",
    },
    links: [
      {
        label: { pt: "Registro", en: "Record" },
        href: "https://github.com/renato0x/SUB-SEEMG",
        primary: true,
      },
      {
        label: { pt: "Código C# e v1.0.0", en: "C# source & v1.0.0" },
        href: "https://github.com/LouasDev/SistemaBiblioteca/releases/tag/v1.0.0",
      },
    ],
    getSignals: (language, commits) =>
      language === "pt"
        ? [
            { text: "v1.0.0" },
            { text: "118 testes" },
            { text: `${commits} commits no código`, kind: "commit" },
          ]
        : [
            { text: "v1.0.0" },
            { text: "118 tests" },
            { text: `${commits} code commits`, kind: "commit" },
          ],
  },
  {
    name: "CashPad",
    logo: "/assets/projects/CashPad.svg",
    href: "https://github.com/renato0x/CashPad",
    stack: "Vanilla JS, PWA, Firestore, Vercel Functions",
    description: {
      pt: "PWA sem framework para dividir despesas de república, com modo offline no Firestore, QR Code e cobrança via WhatsApp/Pix.",
      en: "Zero-framework PWA for splitting shared-house bills, with offline Firestore sync, QR sharing, and WhatsApp/Pix summaries.",
    },
    links: [
      {
        label: { pt: "Repositório", en: "Repository" },
        href: "https://github.com/renato0x/CashPad",
        primary: true,
      },
      {
        label: { pt: "Abrir app", en: "Open app" },
        href: "https://cashpadapp.vercel.app",
      },
    ],
    getSignals: (language, commits) =>
      language === "pt"
        ? [
            { text: `${commits} commits`, kind: "commit" },
            { text: "sem framework" },
          ]
        : [
            { text: `${commits} commits`, kind: "commit" },
            { text: "no framework" },
          ],
  },
  {
    name: "Transcrypty",
    logo: "/assets/projects/Transcrypty.svg",
    href: "https://github.com/renato0x/Transcrypty",
    stack: "Python, PySide6, faster-whisper, webrtcvad, NumPy",
    description: {
      pt: "Transcrição de voz em português no Windows via Ctrl+Alt+Z, com processamento local na CPU (faster-whisper int8).",
      en: "Portuguese speech-to-text for Windows via Ctrl+Alt+Z, transcribing audio locally on CPU (faster-whisper int8).",
    },
    links: [
      {
        label: { pt: "Repositório", en: "Repository" },
        href: "https://github.com/renato0x/Transcrypty",
        primary: true,
      },
      {
        label: { pt: "Release v0.2", en: "Release v0.2" },
        href: "https://github.com/renato0x/Transcrypty/releases/tag/v0.2",
      },
    ],
    getSignals: (_language, commits) => [
      { text: "v0.2" },
      { text: "MIT" },
      { text: `${commits} commits`, kind: "commit" },
    ],
  },
];

export const copy: Record<Language, PageCopy> = {
  pt: {
    title: "Renato Monteiro (renato0x)",
    content: "Conteúdo do portfólio",
    about: "Sobre renato0x",
    handleLabel: "Alternar exibição entre Renato Monteiro e renato0x",
    role: "Desenvolvedor de software (web, desktop e automação)",
    bio: [
      "Tenho 18 anos, estudo Análise e Desenvolvimento de Sistemas no IFNMG, em Montes Claros, e faço estágio em suporte de TI.",
      "No tempo livre programo ferramentas de desktop, web e automação. Gosto de entender o que roda por baixo e depurar até funcionar direito.",
    ],
    bioHighlights: [
      { term: "IFNMG", description: "Instituto Federal do Norte de Minas Gerais" },
    ],
    technologies: "Tecnologias usadas",
    technologyList: "Tecnologias",
    projects: "Projetos",
    openProject: (name: string) => `Abrir o repositório ${name} no GitHub`,
    allRepos: "Ver todos os repositórios no GitHub",
    snapshotNote: "Contagens de referência (dez 2026).",
    profile: "Perfil",
    socialLinks: "Redes sociais",
    spotify: "Spotify",
    noPlayback: "parado",
    noRecentTrack: "Nada tocando agora",
    noRecentArtist: "Quando algo tocar no Spotify ou Discord, aparece aqui.",
    lastPlayed: "ouvida por último",
    listening: "agora",
    viaDiscord: "via Discord",
    statusStarting: "iniciando",
    statusReady: "sistema pronto",
    statusReadyShort: "pronto",
    pauseAnimations: "pausar",
    resumeAnimations: "retomar",
    pauseAriaLabel: "Pausar animações do fundo e da música",
    resumeAriaLabel: "Retomar animações do fundo e da música",
    siteSource: "código deste site",
  },
  en: {
    title: "Renato Monteiro (renato0x)",
    content: "Portfolio content",
    about: "About renato0x",
    handleLabel: "Toggle display between Renato Monteiro and renato0x",
    role: "Software developer (web, desktop, and automation)",
    bio: [
      "I’m 18, studying Systems Analysis and Development at IFNMG in Montes Claros, and working as an IT support intern.",
      "In my free time I build desktop, web, and automation tools. I like seeing what runs underneath and debugging until things hold up.",
    ],
    bioHighlights: [
      { term: "IFNMG", description: "Federal Institute of Northern Minas Gerais" },
    ],
    technologies: "Technologies",
    technologyList: "Technologies",
    projects: "Projects",
    openProject: (name: string) => `Open the ${name} repository on GitHub`,
    allRepos: "View all repositories on GitHub",
    snapshotNote: "Snapshot counts (Dec 2026).",
    profile: "Profile",
    socialLinks: "Social links",
    spotify: "Spotify",
    noPlayback: "idle",
    noRecentTrack: "Nothing playing right now",
    noRecentArtist: "Tracks from Spotify or Discord appear here.",
    lastPlayed: "last played",
    listening: "now",
    viaDiscord: "via Discord",
    statusStarting: "starting",
    statusReady: "system ready",
    statusReadyShort: "ready",
    pauseAnimations: "pause",
    resumeAnimations: "resume",
    pauseAriaLabel: "Pause background and music animations",
    resumeAriaLabel: "Resume background and music animations",
    siteSource: "site source",
  },
};
