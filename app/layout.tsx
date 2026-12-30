import type { Metadata } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import { ToastProvider } from "@/components/toast";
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${fraunces.variable}`}>
      <body className="bg-[#f6f0e5] text-[#173f31]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
