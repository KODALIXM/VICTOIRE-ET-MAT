# VICTOIRE & MAT

Jeu d'échecs avec coach stratégique (flèche d'indice, barre de pression, plan de victoire, fiche de l'adversaire), progression Elo, Pass et parties gratuites **vérifiés côté serveur**, installable sur Android comme application web (PWA).

## Démarrage rapide
```bash
node server/server.js          # Node ≥ 18, aucune dépendance à installer
# → http://localhost:3000
```
Variables d'environnement : voir `server/config.js` (`PORT`, `DATA_DIR`, `ADMIN_TOKEN`, `PURCHASE_INFO`, `NODE_ENV=production`, `TRUST_PROXY=1`).

## Structure
| Dossier | Contenu |
|---|---|
| `public/` | Application (HTML, CSS, JS), `sw.js`, `manifest.webmanifest`, icônes |
| `public/js/chess-core.js` | Moteur d'échecs partagé navigateur / Worker / serveur |
| `server/` | API (comptes, Pass, Elo, compteur quotidien), adversaire en threads, administration |
| `tests/` | Tests unitaires, API, bout en bout (Chromium), PWA, force des niveaux |
| `scripts/` | Génération des icônes, tampon de version du Service Worker |

## Modes de jeu
- **Classée** (compte requis) : le serveur valide chaque coup, joue l'adversaire, tranche le résultat et calcule l'Elo. « Rejouer » est désactivé.
- **Entraînement** (hors-ligne possible) : adversaire réel saisi à la main ou ordinateur ; aucun Elo officiel.

## Règles métier (dans `server/config.js` et `server/elo.js`)
| Palier | Prix | Plafonds Elo |
|---|---|---|
| Gratuit | 0 | Elo 400 fixe (parties non classées) |
| Pass Simple | 2 000 FCFA | 400 – 1 000 |
| Pass Max | 4 000 FCFA | 1 000 – 2 000 |
| Pass Premium Plus | 10 000 FCFA | 2 000 – 3 600 |

Le Pass ouvre la progression de sa tranche, jamais l'Elo maximum d'office. 5 parties gratuites par jour et par compte (jour UTC = Abidjan), compteur serveur. Progression dynamique : K = 40 (< 10 parties), 32, 24 (≥ 2 000), 16 (≥ 2 400) ; adversaire ajusté ±150 selon la série en cours.

## Commandes
```bash
npm test          # unitaires + API (32 tests)
npm run e2e       # navigateur : jeu, compte, hors-ligne, mise à jour PWA
npm run strength  # cohérence de l'échelle des niveaux de l'adversaire
```
Documentation : `INSTALLATION.md` (publication et installation), `SECURITE.md`, `RAPPORT-FINAL.md`, `SUIVI-PROJET.md`.
