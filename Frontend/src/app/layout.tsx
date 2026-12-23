import type { Metadata } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "yourMate",
    template: "%s · yourMate",
  },
  description: "yourMate’s storefront and order desk.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="bg-background">
      <body>
        <Providers>{children}</Providers>
        <Script
          src="https://chattermate.ai/widget/v1/loader.js"
          data-agent="agt_4500737ca3f50a63b3ad9c6e"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
