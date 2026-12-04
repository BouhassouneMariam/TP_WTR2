import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";

type Participant = {
  pseudo: string;
  room: string | null;
};

type ClientToServerEvents = {
  "room:join": (room: unknown) => void;
};

type ServerToClientEvents = {
  "rooms:list": (rooms: string[]) => void;
  "room:participants": (room: string, pseudos: string[]) => void;
  "room:error": (reason: string) => void;
};

const app = express();
const httpServer = createServer(app);
const port = 3001;
const rooms = ["Salle 1", "Salle 2", "Salle 3"];
const participants = new Map<string, Participant>();

const io = new Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<never, never>,
  Participant
>(httpServer, { transports: ["websocket"] });

function sendParticipants(room: string) {
  const pseudos: string[] = [];

  for (const participant of participants.values()) {
    if (participant.room === room) {
      pseudos.push(participant.pseudo);
    }
  }

  io.to(room).emit("room:participants", room, pseudos);
}

io.use((socket, next) => {
  const requestedPseudo: unknown = socket.handshake.auth?.pseudo;

  if (typeof requestedPseudo !== "string" || requestedPseudo.trim() === "") {
    return next(new Error("Le pseudo est obligatoire."));
  }

  const pseudo = requestedPseudo.trim();

  if (participants.has(pseudo)) {
    return next(new Error("Ce pseudo est déjà utilisé."));
  }

  const participant: Participant = { pseudo, room: null };
  participants.set(pseudo, participant);
  socket.data = participant;

  const releasePseudo = () => {
    participants.delete(pseudo);
  };

  // La connexion peut se fermer avant que le socket puisse émettre « disconnect ».
  socket.conn.once("close", releasePseudo);
  socket.once("disconnect", () => {
    socket.conn.off("close", releasePseudo);
    releasePseudo();
  });

  next();
});

io.on("connection", (socket) => {
  const participant = socket.data;
  socket.emit("rooms:list", rooms);

  socket.on("room:join", (room) => {
    if (typeof room !== "string" || !rooms.includes(room)) {
      socket.emit("room:error", "Cette salle n'existe pas.");
      return;
    }

    const previousRoom = participant.room;
    if (previousRoom === room) {
      return;
    }

    if (previousRoom !== null) {
      socket.leave(previousRoom);
    }

    socket.join(room);
    participant.room = room;

    if (previousRoom !== null) {
      sendParticipants(previousRoom);
    }

    sendParticipants(room);
  });

  socket.on("disconnect", () => {
    if (participant.room !== null) {
      sendParticipants(participant.room);
    }
  });
});

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`Serveur en écoute sur le port ${port}`);
});
