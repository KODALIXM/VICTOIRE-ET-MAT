# Comptes et synchronisation (Supabase, gratuit)

Statut : le schéma est écrit mais n'a jamais été exécuté. Le site et l'APK ne s'y connectent pas encore.

À faire par toi (je n'ai pas accès à ces comptes) :
1. Créer un projet sur https://supabase.com (offre gratuite).
2. Coller `schema.sql` dans SQL Editor et l'exécuter.
3. Authentication → Providers : activer Google (client OAuth créé dans Google Cloud Console) ; Email avec code OTP.
4. Me donner : l'adresse du projet (`https://xxxx.supabase.co`) et la clé publique « anon ». La clé « service_role » ne doit JAMAIS être donnée ni mise dans le code.

Ensuite je branche le site et l'APK (connexion, synchronisation, `start_game`, `report_match`) et je teste avec ton projet.
