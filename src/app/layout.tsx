import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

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
        <header className="site-header">
          <div className="in">
            <a className="brand" href="/" aria-label="FormaSwift, accueil de l'atelier">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-formaswift.png" alt="FormaSwift" width={204} height={34} />
            </a>
          </div>
        </header>
        <main id="contenu" tabIndex={-1}>{children}</main>
        <footer className="site-footer">
          <div className="in">© 2026 FormaSwift, www.formaswift.com. Tous droits réservés.</div>
        </footer>
      </body>
    </html>
  );
}
