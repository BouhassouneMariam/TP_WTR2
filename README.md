# TP Web Temps Réel 2

## Lancement

Avec Docker démarré, exécuter depuis la racine du projet :

```sh
docker compose up --build -d
```

Ouvrir http://localhost:3000, saisir un pseudo, puis rejoindre une salle.

## Événements Socket.IO

Le participant fournit `auth.pseudo` à la connexion. Les espaces en début et en fin de pseudo sont ignorés.

| Événement | Sens | Données |
| --- | --- | --- |
| `connect_error` | Serveur → client | Objet d'erreur dont `message` indique le motif du refus. |
| `rooms:list` | Serveur → client | Tableau des noms des salles, envoyé à la connexion. |
| `room:join` | Client → serveur | Nom de la salle à rejoindre. |
| `room:error` | Serveur → client | Motif du refus de rejoindre la salle. |
| `room:participants` | Serveur → salle | Nom de la salle, puis tableau des pseudos présents après une arrivée, un départ ou une déconnexion. |
