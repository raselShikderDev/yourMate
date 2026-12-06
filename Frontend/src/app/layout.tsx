import type { Metadata } from "next";
import type { ReactNode } from "react";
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
        <div className="bg-accent px-4 py-2 text-center text-sm leading-6 text-accent-foreground">
          Demo mode: data resets on refresh, sign-in is simulated, and no payments are collected.
        </div>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
