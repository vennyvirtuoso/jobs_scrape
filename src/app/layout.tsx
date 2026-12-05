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
  title: "India Grad Tech Radar · AI/ML, SDE & EE (>20 LPA)",
  description:
    "Auto-updating every 4 hours — live market tracker for newly released AI/ML, SDE, Systems, Silicon/EE & Quant jobs and internships in India for Masters & New Grads (>20 LPA base).",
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
