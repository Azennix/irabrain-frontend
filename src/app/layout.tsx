import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Manrope, JetBrains_Mono } from "next/font/google";

import { AuthProvider } from "../lib/auth/AuthProvider";
import { AuthModalProvider } from "../lib/auth/AuthModalContext";
import { ThemeProvider } from "../components/theme/ThemeProvider";

import "./globals.css";

// ============================================
// IRABRAIN TYPOGRAPHY SYSTEM V1
// ============================================

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-ira-display",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-ira-body",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-ira-mono",
  display: "swap",
});

// ============================================
// VIEWPORT
// ============================================

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
  themeColor: "#111111",
};

// ============================================
// METADATA
// ============================================

export const metadata: Metadata = {
  title: "IRABRAIN",
  description: "Your AI Brain",
  applicationName: "IRABRAIN",
  manifest: "/manifest.json",

  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      {
        url: "/irabrain-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: "/irabrain-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
  },

  appleWebApp: {
    capable: true,
    title: "IRABRAIN",
    statusBarStyle: "black-translucent",
  },
};

// ============================================
// ROOT LAYOUT
// ============================================

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${spaceGrotesk.variable} ${manrope.variable} ${jetbrainsMono.variable}`}
      >
        <ThemeProvider>
          <AuthProvider>
            <AuthModalProvider>
              {children}
            </AuthModalProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}