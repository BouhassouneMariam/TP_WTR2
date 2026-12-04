# TP Web Temps Réel 2

[Dépôt Git](https://github.com/BouhassouneMariam/TP_WTR2)

## Lancement

Avec Docker démarré, exécuter depuis la racine du projet :

```sh
docker compose up --build -d
```

Ouvrir http://localhost:3000, saisir un pseudo, puis rejoindre une salle.

L'espace animateur est accessible sur http://localhost:3000/animateur.html. Le token de test est `tp-wtr2-test`. Pour le changer, copier `.env.example` vers `.env` à la racine du projet et modifier `ANIMATEUR_TOKEN` avant le lancement.

Avant d'ouvrir un sondage, l'animateur peut saisir une durée en secondes entières, entre 1 et 2 147 483. Si le champ est vide, le sondage reste ouvert jusqu'à sa clôture manuelle.

## Fonctionnalités

| Exigence | Fonctionnalité | État |
| --- | --- | --- |
| F1 | Connexion par pseudo avec refus motivé | Terminée |
| F2 | Trois salles et une seule salle par participant | Terminée |
| F3 | Liste des présents mise à jour en direct | Terminée |
| F4 | Espace animateur séparé et protégé par token | Terminée |
| F5 | Ouverture d'un sondage de 2 à 4 choix avec confirmation ou motif de refus | Terminée |
| F6 | Clôture du sondage et affichage des résultats finaux | Terminée |
| F7 | Réception du sondage et de ses résultats à l'ouverture ou à l'arrivée dans la salle | Terminée |
| F8 | Validation du vote et réponse directe au participant | Terminée |
| F9 | Résultats en direct pour la salle concernée et l'animateur | Terminée |
| F10 | Un seul vote par pseudo et par sondage, même après reconnexion | Terminée |
| B1 | Retour automatique dans la salle et affichage du choix voté après une coupure | Non réalisé |
| B2 | Durée du sondage, décompte et clôture automatique | Réalisé |
| B3 | Compteurs de présence et de votants par salle côté animateur | Réalisé |
| B4 | Message de l'animateur à un seul participant | Réalisé |

## Événements Socket.IO

Le participant se connecte sur `/` avec `auth.pseudo`. Les espaces en début et en fin de pseudo sont ignorés. L'animateur se connecte à l'espace Socket.IO `/animateur` avec `auth.token`.

| Événement | Sens | Données |
| --- | --- | --- |
| `connect` | Socket.IO → client | Aucun argument. Signale une connexion acceptée. |
| `connect_error` | Serveur → client | Objet d'erreur dont `message` indique le motif du refus. |
| `connection` | Socket.IO → serveur | Socket du participant ou de l'animateur connecté. |
| `disconnect` | Socket.IO → client et serveur | Raison de la déconnexion. |
| `rooms:list` | Serveur → client | Tableau des noms des salles, envoyé à la connexion. |
| `room:join` | Client → serveur | Nom de la salle à rejoindre. |
| `room:error` | Serveur → client | Motif du refus de rejoindre la salle. |
| `room:participants` | Serveur → salle et animateur | Nom de la salle, puis tableau des pseudos présents après une arrivée, un départ ou une déconnexion. L'animateur reçoit aussi les listes à la connexion. |
| `room:stats` | Serveur → animateur | Objet `{ room, present, voted }`. `present` est le nombre de présents dans la salle et `voted` le nombre d'entre eux ayant voté au dernier sondage de la salle. |
| `message:send` | Animateur → serveur | Objet `{ room, pseudo, message }` et fonction de confirmation. |
| `message:private` | Serveur → participant choisi | Texte du message privé de l'animateur. |
| `poll:open` | Animateur → serveur | Objet `{ room, question, choices, durationSeconds? }` et fonction de confirmation. `durationSeconds` est une durée facultative en secondes. |
| `poll:close` | Animateur → serveur | Nom de la salle et fonction de confirmation. |
| `poll:vote` | Participant → serveur | Objet `{ pollId, choice }` et fonction de confirmation. `choice` correspond au texte d'un choix du sondage. |
| `poll:state` | Serveur → animateur et participants de la salle | Nom de la salle, puis état `{ poll, results, remainingMs }` ou `null` si le participant rejoint une salle sans sondage. `results` donne le nombre de votes pour chaque choix, dans l'ordre des choix. `remainingMs` donne le temps restant en millisecondes pour un sondage chronométré ouvert, ou `null`. À la fin du temps, le serveur envoie les résultats finaux. |

Les confirmations de `poll:open`, `poll:close`, `poll:vote` et `message:send` contiennent `{ ok: true }` si l'action a abouti, ou `{ ok: false, reason }` si elle a été refusée. Chaque vote accepté déclenche l'envoi de `poll:state` avec les résultats actualisés. Le serveur garde le vote associé au pseudo même si le participant se déconnecte.
