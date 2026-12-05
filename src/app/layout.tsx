import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "India Fresher Tech Radar · 0–1 Yrs AI/ML, SDE & EE (>20 LPA)",
  description:
    "Auto-updating every 4 hours — strictly 0–1 years / fresher, M.Tech & New Grad AI/ML, SDE, Silicon/EE & Quant jobs and internships in India (>20 LPA base), plus an Annual New Grad Hiring Timeline.",
};

const FOUC_THEME_SCRIPT = `try{var v=localStorage.getItem("color-scheme");document.querySelector('meta[name="color-scheme"]').content=v||"light dark";}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_THEME_SCRIPT }} />
      </head>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
