import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trim — Make every token count",
  description:
    "Map your LLM workloads. Find room for a smaller bill. A free cost optimization tool by Meterline, currently in development.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
