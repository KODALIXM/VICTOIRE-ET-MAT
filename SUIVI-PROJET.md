# SUIVI PROJET — VICTOIRE & MAT

## 2 décembre 2026 — Tarifs et modèle Elo (branche `tarifs-elo`)

Fait :
- Écran **Tarifs** (3e onglet) : Gratuit, Pass Simple 2 000 FCFA (Elo 400–1 000), Pass Max 4 000 FCFA (1 000–2 000), Pass Premium Plus 10 000 FCFA (2 000–3 600).
- **Pas d'inscription** : le Pass est enregistré sur l'appareil.
- **Modèle Elo dynamique** : départ 800 ; K = 40 (10 premières parties), 24 sous 2 000, 16 au-delà ; adversaire réel avec Elo saisi (sinon le même que toi) ; ordinateur 900 / 1 300 / 1 700.
- Le **Pass plafonne les gains** d'Elo : il n'offre jamais l'Elo maximum, on monte en jouant.
- Simulateur Elo sur l'écran Tarifs (chance de gagner, gain si victoire / nulle / défaite).
- **5 parties gratuites par jour**, compteur persistant avec somme de contrôle.

À faire / à décider :
- Brancher un vrai paiement mobile (aujourd'hui l'activation du Pass est locale, d'essai).
- Contrôle serveur du quota si la protection locale ne suffit pas.
- Préciser la durée des Pass (mois, année, achat unique) : non définie à ce stade.
- PWA Android installable, tests complets, audit final.

## 3 décembre 2026 — HIBOU STOCKFISH (branche `tarifs-elo`)

Moteur : Stockfish 19.0.1, build `lite-single` (WebAssembly, petit réseau de neurones « lite » ; son intégration au fichier n'est pas confirmée par la documentation), chargé dans un Web Worker.
Licence : moteur GPL v3. Il n'est pas copié dans le dépôt (chargé du CDN). Si tu distribues l'application avec les fichiers du moteur, tu dois fournir le code source de Stockfish (https://github.com/official-stockfish/Stockfish) et indiquer la licence.

Fait et testé (voir « Tests ») :
- Couche moteur réécrite : une seule analyse à la fois, la plus récente annule l'ancienne, arrêt et reprise, délai maximal, aucun résultat périmé, coup refusé s'il est illégal, MultiPV (variantes), `ucinewgame`, Hash adapté à l'appareil.
- Aucun résultat fictif : si Stockfish ne répond pas, le coach bascule sur l'ancien moteur intégré et l'annonce clairement (« moteur de secours »). L'analyse de partie, elle, refuse de tourner sans Stockfish.
- Règles : correction de la génération des promotions (cavalier, fou, tour manquaient). Perft exact sur 5 positions de référence.
- Panneau HIBOU STOCKFISH : messages issus du score et des variantes du moteur, évaluation, variantes principales, « Revoir la position », « Afficher les variantes », « Pourquoi ce coup ? ».
- Répertoire de 17 ouvertures (7 blancs, 10 noirs), transpositions gérées, choix selon la couleur, le coup adverse, l'Elo estimé et la variété. Un coup du livre n'est retenu que si Stockfish le juge à moins de 0,4 pion du meilleur.
- Trois modes : Apprentissage (coach détaillé), Compétition (adversaire Stockfish, coaching en direct désactivé), Analyse (rapport depuis l'Historique).
- Rapport de partie par Stockfish : méthode documentée (chances de gain, précision, concordance) ; statistiques cumulées 5/10/25/50 ; profil du joueur (ouvertures, phase fragile, finales, défense, conversion).
- Android : Hash/temps adaptés, pause du calcul en arrière-plan et reprise au retour.

Non fait / limites connues :
- Le vrai Stockfish n'a pas pu être exécuté ici (le CDN est bloqué dans l'environnement de travail). Le chargement réel (2 méthodes) et la force effective sont à vérifier sur un appareil connecté.
- Aucune force Elo certifiée n'est affichée : 2 400 pour le niveau « Stockfish » est un repère interne du calcul Elo.
- Pas d'exercices interactifs ; seulement « À revoir » (position avant l'erreur, meilleur coup surligné).
- « Habitudes de déplacement » et « style de jeu » : non mesurés. Le coup « Coup faible » en direct vient encore de l'ancien moteur.
- L'objectif « 4,5 points sur 5 » et « 99 % de concordance » sont des cibles de référence, non atteintes ni mesurées avec le vrai Stockfish.
- Pas de déploiement : rien n'a été publié, `main` n'est pas touchée.

### Tests (3 décembre 2026, navigateur Chromium)
- Règles : perft exact sur 5 positions de référence (20/400/8 902/197 281 ; Kiwipete 48/2 039/97 862 ; positions 3, 4, 5), FEN conforme, roques, prise en passant, promotions, pat, mat.
- Ouvertures : 17 lignes, 220 demi-coups tous légaux, transposition, choix selon Elo, variété, refus si le moteur juge le coup trop faible.
- Couche moteur avec un FAUX moteur UCI (pas le vrai Stockfish) : démarrage, MultiPV, synchronisation FEN, 20 demandes simultanées → 1 réponse, annulation/reprise, coup illégal rejeté, moteur muet → aucun résultat inventé, repli annoncé.
- Cinq parties complètes (2 compétition, 3 apprentissage), 525 coups tous légaux, quota de 5 parties respecté ; analyse, annulation, reprise, statistiques 5/10/25/50, profil. Les chiffres de ces analyses viennent du faux moteur.
- Android émulé (Pixel 5, CPU ralenti 4x) : chargement 166 ms, aucun défilement horizontal, cibles tactiles ≥ 44 px, pause et reprise en arrière-plan. Ce n'est pas un vrai téléphone.
- Non-régression : coup joué, saisie adverse, fiche, indice, Rejouer, barre de pression, plan de victoire, écran Tarifs.

## 4 décembre 2026 — Calcul Stockfish pendant les parties + reste du « non fait » (branche `tarifs-elo`)

Ajouté :
- **Chargement du moteur** : dossier `engine/` (hors ligne), puis jsDelivr, puis unpkg ; chaque tentative est notée. Pastille d'état dans le coach, panneau « Moteur » et bouton **Tester Stockfish** (règles perft, 2 mats, stabilité 150 ms / 1,5 s, vitesse). Le moteur se précharge dès l'écran de choix du clan.
- **Démarrage rapide** : pendant le chargement, le premier conseil vient du moteur de secours (annoncé) puis Stockfish prend le relais.
- **Barre de pression calculée par Stockfish** (affiche « Stockfish +0,3 »), y compris pendant le coup de l'adversaire en niveau Stockfish.
- **« Coup faible » calculé par Stockfish** (perte ≥ 1,5 pion ou mat manqué) ; l'ancien moteur ne sert plus qu'en secours.
- **Exercices interactifs** tirés des erreurs analysées (indice, solution, variante Stockfish), ordonnés selon la phase la plus fragile.
- **Habitudes et style** mesurés sur les coups : pièces jouées, captures, échecs, roque, dame sortie tôt, longueur, style indicatif. Rappel personnalisé dans « Pourquoi ce coup ? ».

Tests : 20 nouveaux (ordre des sources, échecs de chargement, préchargement, démarrage rapide, barre, coup faible, auto-test, exercices, habitudes) + 5 suites précédentes rejouées (perft, ouvertures et couche moteur, Android, diagnostics, 5 parties complètes). Tous avec un FAUX moteur UCI quand il s'agit du moteur.

Reste à faire :
- **Exécuter le vrai Stockfish** : impossible dans l'environnement de travail (réseau bloqué). À vérifier avec « Tester Stockfish » sur un appareil connecté.
- L'objectif 4,5 / 5 et 99 % de concordance ne peuvent être mesurés qu'avec le vrai moteur sur appareil.
- Le coup faible vient du faux moteur dans mes tests, jamais d'un vrai Stockfish.

Note du 4 décembre 2026 (documentation officielle du paquet) : le `.js` attend son `.wasm` **à côté de lui**, le Worker se crée sur un fichier du même site (`new Worker("stockfish-19-lite-single.js")`), aucun en-tête spécial n'est requis pour le build mono-thread, et le chargement depuis un CDN d'un autre site n'est **pas documenté**. La méthode fiable est donc le dossier `engine/` sur ton propre site ; les deux CDN restent un secours non garanti.

## 4 décembre 2026 — Coach Stockfish limité par Pass (branche `tarifs-elo`)

- Gratuit : meilleur coup, flèche, évaluation, 1 variante, calcul court.
- Pass Simple : 3 variantes, « Pourquoi ce coup ? », rapport de partie, 3 exercices, stats 5/10 parties, mode Compétition.
- Pass Max : calcul plus profond, 10 exercices, stats jusqu'à 25, profil et habitudes.
- Pass Premium Plus : 5 variantes, calcul le plus profond, 20 exercices, stats jusqu'à 50.
- Une fonction verrouillée affiche le Pass requis. Le Pass n'ajoute jamais d'Elo. Aucun changement de prix ni de paiement.
- Test par Pass : 36 / 36 (faux moteur UCI) ; suites précédentes inchangées. Le vrai Stockfish reste à vérifier sur appareil (« Tester Stockfish », fichiers dans `engine/`).

## 4 décembre 2026 — Vraie application et publication gratuite (branche `tarifs-elo`)

- **Application installable (PWA)** : `manifest.webmanifest`, icônes 192/512 (dont masquables), `sw.js` (hors ligne après la première visite ; page en réseau d'abord, moteur et icônes en cache).
- **Publication gratuite** : workflow `.github/workflows/pages.yml` (GitHub Pages). Il télécharge Stockfish 19.0.1 depuis npm pendant la publication et le place dans `engine/` : le moteur est alors sur ton propre site, la méthode documentée.
- **À faire une fois par toi** (je n'ai pas le droit de régler Pages depuis ici) : Settings → Pages → Source « GitHub Actions » ; Settings → Environments → github-pages → Deployment branches → ajouter `tarifs-elo` ; puis Actions → « Publier le site » → Run workflow.
- Non vérifié : le workflow n'a pas encore tourné ; le vrai Stockfish n'a jamais été exécuté par moi ; l'installation sur un vrai téléphone n'est pas testée. `main` n'est pas touchée.

## 4 décembre 2026 — APK Android gratuit (branche `tarifs-elo`)

- Workflow `.github/workflows/android.yml` : Capacitor 6.1.2 + Gradle sur GitHub Actions, avec Stockfish téléchargé depuis npm. Produit `app-debug.apk` (artefact « victoire-et-mat-apk »). Gratuit, sans compte Google Play.
- Non vérifié : le workflow n'a jamais tourné, l'APK n'a jamais été installé. Icône Android par défaut de Capacitor (les icônes du site ne sont pas encore reprises). APK de test (debug) : pas publiable tel quel sur le Play Store.

## 4 décembre 2026 — Logo officiel
- Logo fourni par Dominique (roi doré sur fond #12203A) : source `icons/logo-source.jpg`, script `tools/make_icons.py` (icônes du site/PWA et icônes Android générées à la construction de l'APK). APK téléchargeable : Release `apk-latest`.
- Non fait : l'écran d'accueil animé de l'application n'utilise pas encore ce logo.

## 4 décembre 2026 — Tarifs en carrousel 3D
- Écran Tarifs : les 4 Pass sont sur un cylindre 3D qu'on fait tourner au doigt, à la souris, aux flèches ou aux points ; il s'arrête sur le Pass conseillé à l'entrée. Test navigateur : 7 / 7 (4 cartes, bouton, glisser, 4 Pass atteignables, prix, aucun défilement horizontal, aucune erreur).
- Musique : aucune musique ni aucun son dans cette version (recherche dans le code : aucun Audio ni AudioContext). Rien à retirer ; si une musique est entendue, elle vient d'une autre version.

## 4 décembre 2026 — Vrai Stockfish installé et exécuté
- `engine/` contient maintenant **Stockfish 19.0.1 lite (un thread, 1,8 Mo)**, ajouté au dépôt par le workflow « Ajouter Stockfish au dépôt » ; licence GPL v3 dans `engine/Copying.txt`. Il est servi par ton propre site : plus besoin de CDN.
- **Exécuté pour de vrai** dans Chromium (serveur local, version de bureau, pas un téléphone) : chargement 0,24 s, position de départ → e2e4 (profondeur 18, 3 variantes), mat du berger → h5f7 mat en 1, perft 4 = 197 281, environ 400 000 nœuds/s sur cette machine, aucune erreur.
- **Deux parties** Stockfish (250 ms/coup) contre le moteur de secours bridé : 2 victoires par mat (65 et 62 coups). Cela ne mesure aucun Elo.
- Toujours non mesuré : la vitesse et la force sur un vrai téléphone, l'objectif 4,5 / 5 et 99 % de concordance.

## 4 décembre 2026 — Mise à jour plateforme (branche `maj-plateforme`, NON fusionnée)
Décisions de Dominique : 2 Pass de la mission ; comptes Supabase.
Fait et testé (navigateur) :
- Audit : `AUDIT-VICTOIRE-ET-MAT.md`. Tests réels : le Pass se débloque en modifiant le stockage de l'appareil (faille critique, sans serveur) ; le compteur résiste à un effacement mais reste contournable ; aucune clé secrète dans le dépôt.
- Pass : Gratuit, **Pass 1 (2 000 FCFA, Elo 400–1 200)**, **Pass 2 (6 000 FCFA, Elo 1 200–3 600)** ; carrousel 3D à 3 faces ; coach par palier ; anciens Pass enregistrés convertis (simple→Pass 1, max/plus→Pass 2). Les « puissances cibles » 2 000 / 6 000 sont affichées comme objectifs, pas comme Elo ; aucune limitation de force UCI n'est encore branchée.
- Réglages : pseudo (validé), thème clair / sombre / système, mon Pass, historique des achats (vide), partage avec le vrai lien, confidentialité, conditions (textes de projet, à valider), suppression des données de l'appareil. Test : 15 / 15.
- Historique malformé : n'entraîne plus d'erreur.
Écrit mais NON testé / non branché : `supabase/schema.sql` (tables, RLS, fonctions `start_game`, `report_match`, `delete_account`) et `supabase/LISEZMOI.md`.
Pas fait : connexion Google / OTP, synchronisation, validation serveur du quota et du Pass, paiements (Wave, Orange Money, Djamo), publicités AdMob / AdSense et vidéos récompensées, journalisation, limitation des connexions, tests de sécurité côté serveur. Ils exigent le projet Supabase, les comptes marchands et publicitaires.

## 5 décembre 2026 — Comptes réels (branche `maj-plateforme`, NON fusionnée)
Fait :
- **Projet Supabase créé** (« victoire-et-mat ») et **base appliquée** ; tests de sécurité réels sur la base (voir `supabase/LISEZMOI.md`).
- **Bouton Réglages (engrenage) en haut** de tous les écrans ; l'onglet Réglages du bas est retiré.
- **Partage** : fenêtre avec le lien réel dans un champ sélectionnable, « Copier le lien » et « Partager… » (si le téléphone le propose).
- **Compte par code e-mail** (création et connexion), déconnexion, suppression du compte, session conservée au rechargement, pseudo synchronisé.
- **Serveur autoritaire** une fois connecté : Pass, Elo, compteur de 5 parties (start_game), remontée de chaque partie (report_match), historique récupéré sur un autre appareil.
- **Faille corrigée côté application** : le Pass n'est plus lu dans le stockage de l'appareil (sans compte = Gratuit). **Plus d'activation locale d'un Pass** : un Pass payant ne s'active qu'après un vrai paiement confirmé par le serveur (à venir).
- Tests : 31/31 (comptes avec faux serveur), + 27 (paliers), 15 (réglages), 7 (carrousel), régression moteur/règles/mobile.
Pas fait / non testé :
- Les appels réels du site vers Supabase (réseau bloqué ici) ; l'envoi réel des e-mails (SMTP à régler par toi) ; Google OAuth ; Android : connexion non testée sur téléphone.
- **Paiements réels** : aucun (comptes marchands Wave / Orange Money / Djamo absents). **Publicités AdMob/AdSense et vidéos récompensées** : non branchées (pas de compte AdMob/AdSense).
- Limites connues : le serveur ne vérifie pas la légalité des coups (un utilisateur peut envoyer une partie inventée ; l'Elo est plafonné par Pass mais pas anti-triche) ; pas de journalisation côté application ; pas de limitation de tentatives autre que celle de Supabase.
