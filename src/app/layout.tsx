import type { Metadata } from "next";
import localFont from "next/font/local";
import { Londrina_Solid } from "next/font/google";
import "./globals.css";

// Fonte hospedada no próprio projeto (licença OFL): Archivo com eixo de largura.
const corpo = localFont({
  variable: "--font-corpo",
  src: [{ path: "../fonts/archivo-wdth.woff2", weight: "100 900", style: "normal" }],
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

// Letreiro dos títulos da tela inicial (Receita x Custo), como no design da marca.
const letreiro = Londrina_Solid({ variable: "--font-londrina", weight: "900", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Gestão · Delícias do Sertão", template: "%s · Delícias do Sertão" },
  description: "Sistema interno de gestão da Delícias do Sertão.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${corpo.variable} ${letreiro.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
