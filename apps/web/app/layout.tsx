import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Inkfish Intelligence",
  description: "Care recording and compliance for children's homes.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
