import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "CredChain Verifier",
  description: "Real-time verification of Stellar-backed credentials."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

