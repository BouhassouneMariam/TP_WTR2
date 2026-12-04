# TP Web Temps Réel 2

## Lancement

Avec Docker démarré, exécuter depuis la racine du projet :

```sh
docker compose up --build -d
```

Ouvrir http://localhost:3000, saisir un pseudo, puis rejoindre une salle.

L'espace animateur est accessible sur http://localhost:3000/animateur.html. Le token de test est `tp-wtr2-test`. Pour le changer, copier `.env.example` vers `.env` à la racine du projet et modifier `ANIMATEUR_TOKEN` avant le lancement.

## Événements Socket.IO

Le participant se connecte sur `/` avec `auth.pseudo`. Les espaces en début et en fin de pseudo sont ignorés. L'animateur se connecte à l'espace Socket.IO `/animateur` avec `auth.token`.

| Événement | Sens | Données |
| --- | --- | --- |
| `connect_error` | Serveur → client | Objet d'erreur dont `message` indique le motif du refus. |
| `rooms:list` | Serveur → client | Tableau des noms des salles, envoyé à la connexion. |
| `room:join` | Client → serveur | Nom de la salle à rejoindre. |
| `room:error` | Serveur → client | Motif du refus de rejoindre la salle. |
| `room:participants` | Serveur → salle | Nom de la salle, puis tableau des pseudos présents après une arrivée, un départ ou une déconnexion. |
| `poll:open` | Animateur → serveur | Objet `{ room, question, choices }` et fonction de confirmation. |
| `poll:close` | Animateur → serveur | Nom de la salle et fonction de confirmation. |
| `poll:vote` | Participant → serveur | Objet `{ pollId, choice }` et fonction de confirmation. `choice` correspond au texte d'un choix du sondage. |
| `poll:state` | Serveur → animateur et participants de la salle | Nom de la salle, puis état `{ poll, results }` ou `null` si le participant rejoint une salle sans sondage. `results` donne le nombre de votes pour chaque choix, dans l'ordre des choix. |

Les confirmations de `poll:open`, `poll:close` et `poll:vote` contiennent `{ ok: true }` si l'action a abouti, ou `{ ok: false, reason }` si elle a été refusée. Chaque vote accepté déclenche l'envoi de `poll:state` avec les résultats actualisés. Le serveur garde le vote associé au pseudo même si le participant se déconnecte.
