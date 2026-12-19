import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { GLOSSARY } from "@/lib/glossary";

export const metadata: Metadata = { title: "Astuces" };

const GROUPS: [string, [string, string][]][] = [
  [
    "Avant d'investir",
    [
      ["Garde trois à six mois de dépenses de côté", "Sur un livret, pas sur le PEA. C'est ce qui t'évitera de vendre au mauvais moment si ta voiture lâche."],
      ["Rembourse d'abord les crédits chers", "Un crédit à la consommation coûte souvent plus que ce que la bourse rapporte en moyenne."],
      ["Investis seulement l'argent dont tu peux te passer", "Compte au moins cinq ans, et plutôt huit ou dix."],
    ],
  ],
  [
    "Payer moins de frais",
    [
      ["Utilise ton ordre offert chaque mois", "Le premier ordre du mois est offert jusqu'à 500 €. Passe ton plus gros achat en premier, sans dépasser ce montant."],
      ["Regroupe tes achats", "Un seul ETF par mois, en alternant, peut suffire : tout passe alors dans l'ordre offert."],
      ["Préfère les ETF aux actions françaises", "Ils échappent à la taxe de 0,4 % que tu as payée sur Air Liquide et Schneider."],
    ],
  ],
  [
    "Bien passer un ordre",
    [
      ["Choisis « cours limité »", "Tu fixes le prix maximum. Avec un ordre « au marché », tu acceptes n'importe quel prix."],
      ["Achète le S&P 500 après 15 h 30", "La bourse américaine est alors ouverte, et le prix de l'ETF est en général plus juste."],
      ["Évite les premières et dernières minutes", "Les prix bougent davantage juste après 9 h et juste avant 17 h 30."],
    ],
  ],
  [
    "Garder la tête froide",
    [
      ["Choisis un jour fixe dans le mois", "Acheter à date fixe évite d'attendre le « bon moment », que personne ne sait prévoir."],
      ["Regarde ton PEA une fois par mois", "Plus on regarde souvent, plus on voit de baisses, et plus on a envie de faire une bêtise."],
      ["Ne vends pas parce que ça baisse", "Les fortes baisses arrivent régulièrement. Les grands indices ont fini par remonter jusqu'ici, parfois après plusieurs années ; une entreprise seule, pas toujours."],
      ["Méfie-toi des conseils sur les réseaux", "Si quelqu'un promet un gain rapide ou sûr, c'est au mieux une erreur, au pire une arnaque."],
    ],
  ],
  [
    "Profiter du PEA",
    [
      ["Ne retire rien avant cinq ans", "Un retrait avant les cinq ans ferait en principe fermer ton PEA et perdre l'avantage fiscal."],
      ["Deux ou trois ETF suffisent", "Un seul ETF Monde couvre déjà plus de mille entreprises. Au-delà de trois, tu te compliques la vie pour rien."],
      ["Laisse les dividendes travailler", "Tes ETF actuels les réinvestissent tout seuls. Pour tes actions, note les dividendes reçus et réinvestis-les."],
    ],
  ],
];

export default function Page() {
  return (
    <>
      <PageTitle title="Astuces">
        Si tu ne retiens qu&apos;une chose : achète un peu chaque mois, surtout des ETF, et ne vends pas quand ça baisse.
      </PageTitle>
      <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
        {GROUPS.map(([title, tips]) => (
          <section key={title}>
            <h2 className="h2 mb-2">{title}</h2>
            <dl>
              {tips.map(([tip, why]) => (
                <div key={tip} className="border-t border-line py-3">
                  <dt className="font-medium">{tip}</dt>
                  <dd className="text-muted">{why}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <section className="card mt-10">
        <h2 className="h2">Les mots à connaître</h2>
        <p className="mt-1 mb-2 text-muted">Partout sur le site, clique sur un mot souligné en pointillés pour revoir sa définition.</p>
        <dl className="grid gap-x-10 md:grid-cols-2">
          {Object.entries(GLOSSARY).map(([key, [word, text]]) => (
            <div key={key} className="border-t border-line py-3">
              <dt className="font-medium">{word}</dt>
              <dd className="text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Link href="/strategie" className="btn mt-8">Vérifier ma stratégie</Link>
    </>
  );
}
