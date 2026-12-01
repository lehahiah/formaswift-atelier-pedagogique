import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import { Shell } from "./components/Shell";

// Manrope (SIL OFL 1.1) : fichiers fournis par FormaSwift, servis par l'application elle-même (aucun service tiers).
const manrope = localFont({
  src: [
    { path: "../../assets/fonts/manrope/Manrope-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../assets/fonts/manrope/Manrope-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Atelier de conception pédagogique | FormaSwift",
  description: "Concevez une formation professionnelle en construisant votre propre formation. Vos projets restent dans votre navigateur.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={manrope.variable}>
      <body>
        <a className="skip" href="#contenu">Aller au contenu</a>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
