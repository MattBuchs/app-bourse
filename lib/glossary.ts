export const GLOSSARY = {
  pea: ["PEA", "Un compte pour investir en actions européennes et en ETF, avec moins d'impôts après cinq ans."],
  etf: ["ETF", "Un panier qui contient des centaines d'entreprises. En acheter une part revient à acheter un petit bout de chacune."],
  action: ["Action", "Un morceau d'une seule entreprise. Plus risqué qu'un ETF : tout dépend de cette entreprise."],
  cible: ["Cible", "La part que tu veux donner à une ligne. Avec une cible de 20 %, elle devrait représenter 20 € sur 100 €."],
  especes: ["Espèces", "L'argent versé sur ton PEA mais pas encore investi. Il ne rapporte rien tant qu'il attend."],
  cours: ["Cours", "Le prix actuel d'une part ou d'une action."],
  moyen: ["Prix moyen payé", "Ce que chaque titre t'a coûté en moyenne, frais compris. Si le cours est au-dessus, tu es gagnant."],
  courtage: ["Courtage", "La commission que Fortuneo prend quand tu achètes ou vends."],
  limite: ["Ordre à cours limité", "Tu fixes le prix maximum que tu acceptes de payer. Ça évite une mauvaise surprise."],
  ttf: ["Taxe sur les transactions", "Une taxe de l'État sur l'achat des grandes actions françaises. Les ETF n'y sont pas soumis."],
  dividende: ["Dividende", "Une partie des bénéfices versée aux actionnaires. Tes ETF actuels la réinvestissent automatiquement."],
  capitalisant: ["ETF capitalisant", "Un ETF qui réinvestit les dividendes tout seul. Son nom contient souvent « C » ou « Acc »."],
  volatilite: ["Volatilité", "L'ampleur des montagnes russes. Autour de 15 %, c'est courant pour un grand ETF ; à 35 %, ça secoue fort."],
  moyenne200: ["Moyenne 200 jours", "Le prix moyen des derniers mois. Au-dessus, la tendance est plutôt à la hausse."],
  per: ["Prix / bénéfice", "Combien d'années de bénéfices tu paies. Plus c'est bas, moins l'action est chère, parfois pour une bonne raison."],
  croissance: ["Croissance attendue", "La hausse du bénéfice prévue par les analystes pour l'an prochain. Ils peuvent se tromper."],
  objectif: ["Objectif des analystes", "L'écart entre le cours actuel et le prix que les analystes imaginent. Ils sont souvent trop optimistes."],
  diversifier: ["Diversifier", "Ne pas mettre tous ses œufs dans le même panier : plusieurs pays, secteurs et entreprises."],
} as const;

export type Term = keyof typeof GLOSSARY;
