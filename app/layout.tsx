import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BenchHost — Hosted Discovery-Tool Runs for Robotics Labs",
  description:
    "Submit stack config YAML, queue benchmark runs, download JSON certificates with compound excess and knob maps.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
