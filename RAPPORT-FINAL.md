# RAPPORT FINAL — VICTOIRE & MAT renforcé

## Ce qui a été fait
- **Architecture** : le fichier unique de 1 776 lignes est découpé : `public/` (app, moteur partagé, Worker, PWA), `server/` (API), `tests/`. Fonctionnalités d'origine conservées (logo animé, clans, coach, flèche, barre de pression, fiche adversaire, plan, historique animé, courbe, animations 3D, Rejouer, corriger l'adversaire).
- **Stabilité** : moteur dans un Web Worker (plus de gel de 1–4 s), repli automatique sans Worker, table de transposition ramenée à 250 000 entrées, matériel insuffisant (F+F même couleur), répétition correcte (case en passant réelle), sous-promotions acceptées, historique validé/échappé, partie d'entraînement reprise après rechargement, bouton Retour Android géré.
- **Pass / Elo / gratuites** : comptes, Elo dynamique (K variable, adversaire ±150), plafonds par Pass, 5 parties/jour, abandon = défaite, tout côté serveur ; coups validés un par un.
- **PWA Android** : manifest valide, icônes 192/512/maskable, Service Worker (hors-ligne, version par empreinte, mise à jour avec bandeau), bouton Installer + instructions par navigateur, mode standalone.
- **Design/perf** : viewport, safe areas, 4 onglets, 0 débordement à 360 px, boutons ≥ 44 px. Poids transféré ≈ 46 Ko (gzip).
- **Sécurité** : voir `SECURITE.md`.

## Résultats réels des tests (exécutés)
| Suite | Résultat |
|---|---|
| Perft, 5 positions de référence (profondeur 3–4) | 5/5 exacts |
| Unitaires moteur (nulles, répétition, mats, niveaux) + API serveur (auth, compteur, course, Pass, Elo, triche, en-têtes, traversée de chemin) | **32/32** |
| E2E Chromium mobile 360×740 (jeu, Worker, reprise, adversaire réel, compte, classée, abandon, historique, manifest, SW, **hors-ligne**, débordement, tailles tactiles, erreurs JS) | **44/44** |
| Cycle de mise à jour PWA (nouvelle version → bandeau → activation → ancien cache supprimé) | OK |
| Échelle des niveaux (2300>1900>1300>700 en parties) | cohérente |

## Problèmes restants / non vérifié
1. **Non testé sur un vrai Android** : installation réelle, invite native `beforeinstallprompt` (non déclenchable en test), performance sur téléphone modeste.
2. **Stockfish non intégré** : réseau d'installation coupé et licence GPL. Le moteur intégré est cohérent mais plafonne : au-delà d'environ 2 300 nominal, l'Elo monte très peu. Les tranches Max (haut) et Premium Plus (2 000–3 600) ne sont donc pas pleinement crédibles sans Stockfish côté serveur.
3. **Aucun paiement** : codes émis à la main. Intégrer Mobile Money = dépense/accès à valider par toi.
4. **Le coach aide en classé** (l'Elo mesure joueur + coach) : à trancher.
5. Pas de réinitialisation de mot de passe, stockage JSON mono-processus, Docker non testé (pas de Docker ici), pas de test de charge.
6. Polices Google Fonts : chargées en ligne puis mises en cache ; sans elles, polices de secours (lisibles).
7. Décisions D3–D6 du `SUIVI-PROJET.md` à confirmer (business).

## Instructions
Voir `INSTALLATION.md` (publication, ventes de Pass, installation Android, mise à jour, sauvegarde).
