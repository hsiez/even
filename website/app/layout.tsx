import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eve Lens — a pocket GUI for Eve",
  description:
    "A local browser companion for Eve. Read conversations, browse traces, and inspect agent runs in a clear interface.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-eve-lens-theme="dark">
      <body>{children}</body>
    </html>
  );
}
