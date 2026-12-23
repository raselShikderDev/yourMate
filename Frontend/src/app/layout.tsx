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
          data-agent="agt_c4476c57c6d75b79015ab1a1"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
