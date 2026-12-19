import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Nav } from "@/components/nav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Suivi PEA", template: "%s · Suivi PEA" },
  description: "Suivi de mon PEA et plan d'achat du mois.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geistSans.variable} antialiased`}>
      <body>
        <Nav />
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 text-sm text-muted sm:px-6">
          Cours Yahoo Finance, différés d&apos;environ 15 minutes. Les conseils appliquent les règles de ta page
          Stratégie. Ils ne remplacent pas un conseiller financier, et un placement en actions peut perdre de la valeur.
        </footer>
      </body>
    </html>
  );
}
