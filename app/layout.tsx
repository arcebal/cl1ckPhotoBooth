import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "cl1ck — photo booth, together",
  description: "A photo booth you can share by link, so people far away can take photos with you.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#f6f0e5] text-[#173f31]">{children}</body>
    </html>
  );
}
