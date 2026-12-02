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
