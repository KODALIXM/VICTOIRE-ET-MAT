# SUIVI-PROJET — VICTOIRE & MAT

_Dernière mise à jour : 2026-12-02 — toutes les phases exécutées ; livraison préparée (aucune publication)._

## Décisions validées par Dominique
Pass Simple 2 000 FCFA (Elo 400–1 000) · Max 4 000 FCFA (1 000–2 000) · Premium Plus 10 000 FCFA (2 000–3 600) · Intervalles KEEP · Pass PROGRESSIVE · Elo DYNAMIC · 5 parties gratuites/jour/compte, compteur protégé · jamais `main`, rien publié.

## Décisions techniques prises (à confirmer si besoin)
| # | Décision | Pourquoi |
|---|---|---|
| D1 | Backend Node sans dépendance, stockage JSON atomique | seul moyen de protéger Elo/Pass/compteur |
| D2 | Parties classées jouées contre l'adversaire du serveur, résultat jamais déclaré par le client | l'Elo devient vérifiable |
| D3 | Sans Pass : parties classées possibles mais Elo fixe à 400 | « le Pass donne accès à la progression » |
| D4 | Avec un Pass : parties illimitées (`PASS_DAILY_GAMES`) | non précisé ; modifiable en config |
| D5 | Plancher Elo 400 global ; plafond = plus haut Pass actif ; l'Elo continue d'où il est quand on monte de Pass | « pas l'Elo maximum automatiquement » |
| D6 | Entraînement hors-ligne illimité et non classé ; « Rejouer » seulement en entraînement | garde les fonctions existantes sans fausser l'Elo |
| D7 | Activation des Pass par codes à usage unique émis par l'admin | aucune dépense / aucun accès paiement |
| D8 | Moteur intégré (pas Stockfish) ; Elo nominal adverse plafonné à 2 300 | Stockfish non installable ici (réseau coupé) et soumis à la GPL |
| D9 | Abandon ou 24 h d'inactivité = défaite ; partie reprenable sans nouveau décompte | anti-triche |

## Phases
| # | Phase | Statut |
|---|---|---|
| 1 | Audit | VALIDÉ (rapport remis) |
| 2 | Architecture (découpage `public/` + `server/` + `tests/`, git local `renforcement`) | VALIDÉ |
| 3 | Stabilisation (Worker, nulles, répétition, mémoire, historique sûr, viewport) | VALIDÉ |
| 4 | Pass, Elo, parties gratuites (serveur) | VALIDÉ (tests API) ; paiement réel : BLOQUÉ (hors périmètre, aucune dépense) |
| 5 | PWA / Android | VALIDÉ sur Chromium ; appareil Android réel : NON TESTÉ |
| 6 | Design et performance | VALIDÉ à 360 px (captures, 0 débordement, boutons ≥ 44 px) ; téléphone modeste réel : NON TESTÉ |
| 7 | Tests | VALIDÉ : 32 unitaires/API, 44 E2E, mise à jour PWA, échelle des niveaux |
| 8 | Audit final | VALIDÉ ; bugs trouvés et corrigés pendant les cycles (ci-dessous) |
| 9 | Livraison | ZIP + rapport + instructions |

## Bugs trouvés et corrigés pendant la mission
- Version du Service Worker jamais mise à jour (marqueur remplacé dans le commentaire) → détecté par E2E, corrigé.
- Course sur le compteur quotidien (démarrages simultanés côté noir) → test ajouté, corrigé.
- Réglages : `window.PWA` inexistant (const globale) → corrigé.
- Reprise de partie sans possibilité de « Rejouer » → instantanés reconstruits.
- Corps > 4 Ko : connexion coupée au lieu d'un 413 → corrigé.
- Initiaux : matériel insuffisant F+F, répétition (case en passant), TT trop gourmande, pas de viewport/doctype, interface gelée par le moteur, historique corruptible/non échappé.

## Bugs / limites restants
Voir `RAPPORT-FINAL.md` § Problèmes restants.

## Prochaine étape exacte
1. Choisir l'hébergeur HTTPS avec disque persistant (voir `INSTALLATION.md`) et confirmer D3/D4/D5/D6.
2. Tester sur un vrai téléphone Android (installation, hors-ligne, performance).
3. Décider du coach en classé et de l'intégration Stockfish serveur pour dépasser ~2 300.
