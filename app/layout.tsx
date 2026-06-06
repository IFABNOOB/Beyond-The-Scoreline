import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Beyond The Scoreline Production System",
  description: "A football YouTube content production workspace."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
