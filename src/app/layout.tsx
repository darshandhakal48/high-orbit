import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono, Syne } from "next/font/google";
import type { JSX, ReactNode } from "react";

import { env } from "@/shared/lib/env";

import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  weight: ["400", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: "High Orbit",
  description:
    "An interactive scroll-driven 3D WebGL experience featuring a procedural GLSL solar system and synthesized cosmic audio.",
  openGraph: {
    title: "High Orbit",
    description:
      "An interactive scroll-driven 3D WebGL experience featuring a procedural GLSL solar system and synthesized cosmic audio.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "High Orbit",
    description:
      "An interactive scroll-driven 3D WebGL experience featuring a procedural GLSL solar system and synthesized cosmic audio.",
  },
};

export const viewport: Viewport = {
  themeColor: "#05060d",
  width: "device-width",
  initialScale: 1,
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps): JSX.Element {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${syne.variable} ${jetbrainsMono.variable} dark`}
    >
      <body
        suppressHydrationWarning
        className="overflow-x-hidden bg-[#05060d] text-[#f5efe3] antialiased selection:bg-[#f5b855]/30 selection:text-[#fff6e5]"
      >
        {children}
      </body>
    </html>
  );
}
