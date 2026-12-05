# Comptes et synchronisation (Supabase, gratuit)

## État (5 décembre 2026)
- Projet Supabase **victoire-et-mat** créé (région Paris), base appliquée : profils, parties, compteur journalier, achats, récompenses, journal ; sécurité RLS ; fonctions serveur `start_game`, `report_match`, `set_pseudo`, `delete_account`.
- Testé sur la vraie base (transaction annulée) : modification directe du Pass, insertion directe de partie, faux achat, accès anonyme → refusés ; 5 parties gratuites puis refus de la 6e ; Elo calculé et plafonné par le serveur ; doublon de partie ignoré ; pseudo invalide refusé.
- Le site et l'APK utilisent l'adresse du projet et la clé **publique** (`sb_publishable_…`), faite pour être dans le code. La clé secrète n'est jamais utilisée.
- Les appels réseau du site vers Supabase n'ont PAS pu être testés pour de vrai depuis mon environnement (réseau bloqué) : ils sont testés avec un faux serveur.

## Ce que tu dois régler dans le tableau de bord Supabase (je n'y ai pas accès)
1. **Envoi des codes par e-mail** : par défaut, Supabase n'envoie qu'aux adresses de ton équipe (erreur « Email address not authorized ») et en petite quantité. Pour que tout le monde reçoive son code : Authentication → Emails → SMTP Settings → active un SMTP personnalisé (Resend, Brevo ou autre ; offres gratuites).
2. **Modèle du message** : Authentication → Email Templates → « Magic Link » : remplace le lien par `Ton code VICTOIRE & MAT : {{ .Token }}` pour que le code à 6 chiffres soit dans le message.
3. **Google** : Authentication → Providers → Google (client OAuth créé dans Google Cloud Console). Le bouton Google reste désactivé dans l'application tant que ce n'est pas branché.
4. Limites de connexion : Authentication → Rate Limits (réglage Supabase).

## À écrire quand les comptes existent
- Webhook de paiement signé (Wave, Orange Money, Djamo) : écrit dans `purchases`, passe `profiles.pass` à `p1` ou `p2`.
- Vérification serveur des vidéos récompensées AdMob : écrit dans `ad_rewards`, incrémente `daily_usage.rewards`.
