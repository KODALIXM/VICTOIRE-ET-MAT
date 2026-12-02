# Publier et installer VICTOIRE & MAT

## 1. PWA ou APK ?
- **PWA (ce projet)** : l'application s'installe depuis le site en HTTPS, gratuitement, sans Play Store ni fichier à transmettre. Elle se met à jour toute seule (avec bandeau « Nouvelle version disponible »).
- **APK** : fichier Android à distribuer à part. Non fourni. Si un jour tu en veux un, une PWA peut être emballée (TWA/Bubblewrap), ce qui demande un compte développeur pour le Play Store (payant) ou une distribution manuelle de l'APK.

## 2. Publier (ne rien faire tant que tu n'as pas décidé)
Le serveur est nécessaire : sans lui, pas de comptes, de Pass ni de parties classées (GitHub Pages seul ne suffit pas, il ne fait que l'entraînement).

Il faut un hébergeur Node avec **HTTPS** (Render, Railway, Fly.io, VPS…). Des offres gratuites existent mais peuvent s'endormir ou effacer le disque : **le stockage doit être persistant** (volume).

Réglages à définir chez l'hébergeur :
```
NODE_ENV=production
TRUST_PROXY=1              # derrière le proxy HTTPS de l'hébergeur
DATA_DIR=/chemin/persistant
ADMIN_TOKEN=<32 caractères aléatoires, secret>
PURCHASE_INFO=Pour obtenir un code, écris au +225 …
```
Commande de démarrage : `node server/server.js`. Un `Dockerfile` est fourni.
Vérifier ensuite : `https://ton-site/api/health` renvoie `{"ok":true,…}`.

## 3. Vendre des Pass (aucune intégration de paiement n'est incluse)
Après réception du paiement (Mobile Money, etc.), génère un code et envoie-le à l'acheteur :
```bash
curl -s -X POST https://ton-site/api/admin/mint -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"tier":"simple","count":1}'
# tiers : simple | max | premium
```
Le joueur saisit le code dans Compte → « Activer un Pass ». Chaque code ne sert qu'une fois. Pour activer directement : `POST /api/admin/grant {"username":"…","tier":"max"}`. Statistiques : `GET /api/admin/stats`.

## 4. Installer sur Android (joueur)
1. Ouvrir l'adresse HTTPS du site dans **Chrome**.
2. Réglages → « Installer VICTOIRE & MAT » (ou menu ⋮ → « Installer l'application »).
3. L'icône apparaît sur l'écran d'accueil ; l'application s'ouvre en plein écran.
Samsung Internet : menu ≡ → « Ajouter la page à » → « Écran d'accueil ». Firefox : menu ⋮ → « Installer ». iPhone (Safari) : Partager → « Sur l'écran d'accueil ».

## 5. Mettre à jour
Redéployer les fichiers : l'empreinte du Service Worker change toute seule (le serveur la calcule). Les joueurs voient « Nouvelle version disponible » → « Mettre à jour ». Hébergement statique sans serveur : lancer `node scripts/stamp.js` avant chaque publication.

## 6. Sauvegarde
Copier régulièrement `DATA_DIR/db.json` (comptes, Elo, Pass, codes hachés).

## 7. Déploiement en 4 clics (Render, configuration prête : `render.yaml`)
1. Mettre le dossier du projet dans un dépôt GitHub (le tien).
2. Sur render.com : New → Blueprint → choisir le dépôt. `render.yaml` configure tout (HTTPS automatique, santé, secrets générés).
3. Récupérer `ADMIN_TOKEN` dans Environment, puis ouvrir l'adresse `https://…onrender.com` sur Android → Réglages → Installer.
4. **Plan gratuit = test uniquement** (service endormi, aucune persistance). Pour la production : plan payant + disque (lignes commentées dans `render.yaml`).
Hébergement statique gratuit (entraînement seulement, sans comptes ni Pass) : Netlify/GitHub Pages sur le dossier `public/` après `node scripts/stamp.js` ; `netlify.toml` est fourni.

## 8. Connexion Google / Microsoft (optionnel, gratuit)
Les boutons n'apparaissent que si les variables existent (sinon : pseudo + mot de passe uniquement).
1. Définis `PUBLIC_URL` (ex. `https://mon-site.onrender.com`, sans `/` final).
2. Google : console.cloud.google.com → API et services → Identifiants → ID client OAuth (application Web). URI de redirection : `PUBLIC_URL/api/oauth/google/callback`. Variables : `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
3. Microsoft : portal.azure.com → Entra ID → Inscriptions d'applications → comptes personnels et professionnels. URI de redirection (Web) : `PUBLIC_URL/api/oauth/microsoft/callback`. Variables : `MS_CLIENT_ID`, `MS_CLIENT_SECRET`.
4. Redémarre le serveur. Testé avec un faux fournisseur (tests/oauth.test.js) ; non testé avec les vrais Google/Microsoft.
