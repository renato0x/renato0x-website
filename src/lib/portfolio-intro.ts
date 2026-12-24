export const introTiming = {
  header: 0,
  profile: 80,
  name: 80,
  projects: 200,
  projectInterval: 60,
  settle: 750,
  ready: 1100,
};

export const introLogs = [
  { at: 0, ok: true, pt: "tema aplicado", en: "theme applied" },
  { at: 320, ok: false, pt: "campo ASCII", en: "ASCII field" },
  { at: 720, ok: false, pt: "projetos e terminal", en: "projects and terminal" },
  { at: introTiming.ready, ok: true, pt: "pronto", en: "ready" },
] as const;
