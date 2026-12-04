# Dossier engine/ : Stockfish hors ligne (recommandé)

VICTOIRE & MAT cherche d'abord Stockfish ici, puis sur jsDelivr, puis sur unpkg.
Avec les fichiers ici, le moteur démarre vite et fonctionne sans Internet. C'est la méthode documentée par le paquet (le .wasm doit être à côté du .js, sur le même site) ; les CDN ne sont qu'un secours non garanti.

Fichiers à copier (paquet npm `stockfish@19.0.1`, dossier `bin`) :
- `stockfish-19-lite-single.js`
- `stockfish-19-lite-single.wasm`

Le site doit être servi en http(s) (pas en `file://`) pour que le navigateur accepte le Worker local.

Licence : Stockfish est sous GPL v3. Si tu distribues ces fichiers avec l'application, fournis aussi
le code source de Stockfish (https://github.com/official-stockfish/Stockfish) et indique la licence.

Pour vérifier : écran « Choisis ton clan » → panneau « Moteur » → « Tester Stockfish ».
