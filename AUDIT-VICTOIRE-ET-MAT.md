# Audit de VICTOIRE & MAT — 4 décembre 2026

Base auditée : `main` au commit 601e92d (sauvegardée dans la branche `sauvegarde-avant-maj-plateforme`). Travail sur la branche `maj-plateforme`. Rien n'est fusionné dans `main` sans validation.
Mise à jour : voir SUIVI-PROJET.md (section « Mise à jour plateforme »).
Méthode : lecture du dépôt et tests exécutés dans Chromium (fichier local). Ce qui n'a pas été testé est indiqué comme tel.

## 1. Architecture existante
- Un seul fichier `index.html` (HTML, CSS, JavaScript, sans serveur, sans base de données). Aucun framework.
- Stockfish 19.0.1 lite, un thread, dans `engine/`, exécuté dans un Web Worker.
- Application installable (PWA : `manifest.webmanifest`, `sw.js`) et APK Android construit par GitHub Actions (Capacitor 6.1.2, APK de test non signé).
- Site : GitHub Pages depuis `main`. Une autre configuration, `render.yaml`, existe pour Render (non testée).
- Toutes les données (Elo, Pass, compteur de parties, historique) sont dans `localStorage`, sur l'appareil.
- Dépôt distant : 11 autres branches `feature/...` et `renforcement` (issues d'autres sessions) ; `main` ne contient ni musique ni son (recherche : aucun Audio).

## 2. Fonctionnalités opérationnelles (testées)
- Règles complètes (perft exact sur 5 positions), parties contre l'ordinateur et contre un adversaire saisi.
- Stockfish réel : chargement 0,24 s, coup juste, mat en 1 trouvé, 2 victoires sur 2 contre le moteur de secours bridé (bureau, pas téléphone).
- Coach par Pass (test 36/36 avec faux moteur UCI), carrousel 3D des Pass, modèle Elo, quota de 5 parties par jour, historique, rapport de partie, exercices.
- APK construit (5,1 Mo) ; installation sur téléphone non testée.

## 3. Fonctionnalités absentes ou incomplètes
- **Aucun compte, aucune authentification** : pas de Supabase, pas de Google OAuth, pas de code e-mail. Rien n'est synchronisé entre téléphone et site ; changer de téléphone fait perdre les données.
- **Aucun paiement réel** : l'activation du Pass est une simulation locale. Pas de Wave, Orange Money, Djamo, pas de webhook.
- **Aucune publicité** (AdMob, AdSense) ni vidéo récompensée.
- **Pas de page Paramètres** (thème clair, pseudo, partage, suppression du compte, etc.), pas de politique de confidentialité ni de conditions d'utilisation.
- Pas de thème clair.
- Structure des Pass actuelle (Gratuit, Simple 2 000, Max 4 000, Premium Plus 10 000 FCFA) différente de la mission (Pass 1 : 2 000 FCFA, Elo 400–1 200 ; Pass 2 : 6 000 FCFA, Elo 1 200–3 600).
- Force réelle de Stockfish sur téléphone et objectifs de puissance non mesurés.

## 4. Failles et risques (tests réels)
| Risque | Test | Résultat |
|---|---|---|
| Pass gratuit débloqué à la main | écriture de `vem_pass_v1 = plus` dans le stockage | **Pass Premium Plus activé** et coach au maximum : **faille critique**, car tout est côté appareil |
| Compteur de parties | effacement de `vem_quota_v1` après 5 parties | le compteur reste à 0 (somme de contrôle) ; mais la protection est dans le code client : quelqu'un qui lit le code peut la recalculer ; **non fiable sans serveur** |
| Injection HTML via l'historique forgé | historique contenant `<img onerror>` | exécution **non observée** sur la page Historique (un seul chemin testé) ; audit complet des 16 usages de `innerHTML` non terminé |
| Historique malformé | enregistrement sans coups | **erreur JavaScript** à l'ouverture de l'Historique (robustesse) |
| Clés secrètes | recherche de clés, jetons, mots de passe dans le dépôt | aucune trouvée (aucun service externe encore branché) |
| Dépendances externes | liens `https` dans le code | Google Fonts, jsDelivr/unpkg (secours moteur) ; pas de contrôle d'intégrité (SRI) |
| Publication | workflows GitHub | `engine.yml` peut écrire dans le dépôt ; `pages.yml` échoue (sans effet) |
| Supabase RLS, OAuth, webhooks, limitation de connexions, journalisation, sauvegardes | — | **Non testés : rien n'existe encore** |

## 5. Modifications nécessaires
1. Un serveur : Supabase (offre gratuite) pour comptes, Elo, Pass, compteur, historique ; règles RLS ; fonctions serveur pour le compteur, les récompenses et l'activation des Pass.
2. Authentification : Google OAuth et code OTP e-mail ; aucune saisie de mot de passe Gmail.
3. Paiements : prestataires officiels, activation du Pass uniquement par webhook signé ; nécessite les comptes marchands du représentant légal.
4. Publicités : AdMob (Android), AdSense (web), annonces de test d'abord ; récompense validée côté serveur.
5. Paramètres, politique de confidentialité, conditions d'utilisation, thème clair.
6. Réécriture de la structure des Pass selon la mission, après validation.
7. Corriger l'Historique malformé ; échapper toutes les données affichées.

## 6. Éléments à fournir (impossibles à créer depuis ici)
- Projet Supabase gratuit : adresse du projet et clé publique « anon ».
- Client Google OAuth (Google Cloud Console).
- Comptes AdMob et AdSense, comptes marchands Wave / Orange Money / Djamo.
- Texte légal définitif (représentant légal).
