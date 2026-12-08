import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fontes hospedadas no próprio projeto (licença OFL): não dependem do Google Fonts no build.
const corpo = localFont({
  variable: "--font-corpo",
  src: [
    { path: "../fonts/source-sans-3-latin-wght-normal.woff2", weight: "200 900", style: "normal" },
    { path: "../fonts/source-sans-3-latin-wght-italic.woff2", weight: "200 900", style: "italic" },
  ],
});
const display = localFont({ variable: "--font-display", src: "../fonts/alfa-slab-one-latin-400-normal.woff2", weight: "400" });

export const metadata: Metadata = {
  title: { default: "Gestão · Delícias do Sertão", template: "%s · Delícias do Sertão" },
  description: "Sistema interno de gestão da Delícias do Sertão.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${corpo.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
