import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClickUp Clone — Workspace & Project Management",
  description: "Organize work into workspaces, projects, and tasks.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
