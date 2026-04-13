import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prescription Reference",
  description: "Prescription reference table for C4C Sales Order Item embedding",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
