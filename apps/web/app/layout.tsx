import type { ReactNode } from "react";
import { headers } from "next/headers";

import "./globals.css";

export const metadata = {
  title: "ServiceFlow",
  description: "ServiceFlow foundation",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = (await headers()).get("x-locale") === "en" ? "en" : "tr";
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
