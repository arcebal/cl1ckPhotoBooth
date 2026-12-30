import type { Metadata } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import { ToastProvider } from "@/components/toast";
import { getActiveTheme } from "@/lib/theme-server";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-dm-sans",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: "cl1ck",
  description: "A photo booth you can share by link, so people far away can take photos with you.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await getActiveTheme();

  const themeVars = {
    "--t-bg": theme.bgCream,
    "--t-card": theme.card,
    "--t-card-border": theme.cardBorder,
    "--t-text": theme.text,
    "--t-muted": theme.muted,
    "--t-primary": theme.accentRed,
    "--t-secondary": theme.primaryGreen,
    "--t-dark": theme.darkGreen,
    "--t-dark-soft": theme.darkSoft,
    "--t-gold": theme.accentGold,
    "--t-tint-bg": theme.tintBg,
    "--t-tint-text": theme.tintText,
    "--t-flow-bg": theme.flowBg,
    "--t-stripe": theme.stripe,
  } as React.CSSProperties;

  return (
    <html
      lang="en"
      data-theme={theme.id}
      style={themeVars}
      className={`${dmSans.variable} ${fraunces.variable}`}
    >
      <body
        className="transition-colors duration-300"
        style={{ backgroundColor: "var(--t-bg)", color: "var(--t-text)" }}
      >
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
