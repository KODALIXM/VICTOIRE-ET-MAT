# Sécurité — état et limites

## Mesures en place (testées : `tests/server.test.js`)
- Elo, Pass, compteur de 5 parties : **uniquement côté serveur**. Chaque coup est rejoué et validé par le moteur du serveur ; le résultat n'est jamais déclaré par le client. Le stockage local ne contient plus aucun droit.
- Mots de passe : scrypt + sel ; sessions : jeton aléatoire 256 bits stocké haché, cookie `HttpOnly; SameSite=Strict` (+ `Secure` en production) ; codes Pass : stockés hachés, usage unique, 80 bits d'entropie.
- Anti-abus : limitation de débit (connexion, inscription, codes, API), verrouillage après 8 échecs, corps limité à 4 Ko, contrôle `Content-Type` JSON et `Origin`, aucune route admin sans `ADMIN_TOKEN` (comparaison à temps constant).
- Compteur quotidien : réservé avant tout traitement asynchrone (course testée), abandon = défaite (pas de remboursement), reprise de partie sans décompte.
- En-têtes : CSP stricte (scripts `self` uniquement), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`. Protection contre la traversée de chemin. Aucun secret dans le code ; aucune dépendance npm (rien à auditer).
- Client : historique local validé et échappé (plus de plantage ni d'injection via `localStorage`).

## Limites connues (à connaître avant publication)
1. **Le coach est un aide-joueur** : un joueur classé peut s'appuyer sur ses conseils. L'Elo mesure donc « joueur + coach ». À décider : l'accepter, ou désactiver le coach en classé.
2. **Pas de réinitialisation de mot de passe** (aucun e-mail/SMS collecté) ni de suppression de compte automatisée.
3. **Stockage JSON, un seul processus** : suffisant pour quelques milliers de comptes ; au-delà, passer à une vraie base.
4. **Aucun paiement intégré** : l'activation passe par des codes émis manuellement.
5. **Moteur intégré, pas Stockfish** : voir `RAPPORT-FINAL.md` (plafond de force ≈ 2 300 nominal).
6. HTTPS est indispensable en production (cookies, PWA, jeton admin).
