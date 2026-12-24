import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { themeBootstrap } from "@/lib/theme";
import "./globals.css";
import "./interactions.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-plex-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-plex-mono",
});

const siteTitle = "Renato Monteiro (renato0x)";
const siteDescription =
  "Portfólio de Renato Monteiro (renato0x): engenharia criativa com Motion e ASCII, projetos abertos no GitHub e experimentos na web e desktop.";

export const metadata: Metadata = {
  metadataBase: new URL("https://renatoox.is-a.dev"),
  title: siteTitle,
  description: siteDescription,
  keywords: [
    "renato0x",
    "Renato Monteiro",
    "desenvolvedor de software",
    "portfólio",
    "open source",
    "Motion",
    "ASCII",
    "IFNMG",
  ],
  authors: [{ name: "Renato Monteiro (renato0x)", url: "https://github.com/renato0x" }],
  creator: "Renato Monteiro",
  alternates: { canonical: "/" },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: "/",
    siteName: "renato0x",
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2ef" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d10" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="pt-BR"
      className={`${plexSans.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
