# Suivi PEA

Suivi d'un PEA et plan d'achat mensuel, avec Next.js.

```bash
npm run dev
```

Puis ouvre http://localhost:3000. Le site n'a pas de mot de passe : il n'est accessible que depuis cet ordinateur.

- `data/portfolio.json` : ordres, versements, cibles et frais. Ignoré par git, pense à le sauvegarder.
- `lib/portfolio.ts` : totaux, prix moyen, historique.
- `lib/advice.ts` : règles du plan d'achat et estimation des frais.
- `lib/sheet.ts`, `lib/sync.ts` : lecture du Google Sheet relié.
- `lib/ideas.ts` : filtre des idées d'actions.
- `lib/market.ts` : cours Yahoo Finance.
