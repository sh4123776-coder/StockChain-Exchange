# Interface StockChain Exchange

Application Angular 22 autonome, entièrement présentée en français. Elle fournit les parcours de connexion, inscription, changement obligatoire du mot de passe temporaire, administration, marché, portefeuille, transactions et vérification Fabric.

## Commandes

```powershell
npm ci
npm start
npm test -- --watch=false --progress=false --isolate=false
npm run build -- --configuration production
npm run e2e
```

Le serveur de développement utilise `proxy.conf.json` pour rediriger `/api` vers `http://localhost:8081`.
