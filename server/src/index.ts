import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";

type Participant = {
  pseudo: string;
  room: string | null;
};

type Poll = {
  id: number;
  room: string;
  question: string;
  choices: string[];
  open: boolean;
};

type Vote = {
  pollId: Poll["id"];
  pseudo: Participant["pseudo"];
  choice: string;
};

type RoomPoll = {
  poll: Poll;
  votes: Map<Participant["pseudo"], Vote>;
};

type PollState = {
  poll: Poll;
  results: number[];
};

type RoomStats = {
  room: string;
  present: number;
  voted: number;
};

type ActionReply = (result: { ok: true } | { ok: false; reason: string }) => void;

type ClientToServerEvents = {
  "room:join": (room: unknown) => void;
  "poll:open": (payload: unknown, reply: ActionReply) => void;
  "poll:close": (room: unknown, reply: ActionReply) => void;
  "poll:vote": (payload: unknown, reply: ActionReply) => void;
  "message:send": (payload: unknown, reply: ActionReply) => void;
};

type ServerToClientEvents = {
  "rooms:list": (rooms: string[]) => void;
  "room:participants": (room: string, pseudos: string[]) => void;
  "room:error": (reason: string) => void;
  "room:stats": (stats: RoomStats) => void;
  "poll:state": (room: string, state: PollState | null) => void;
  "message:private": (message: string) => void;
};

const app = express();
const httpServer = createServer(app);
const port = 3001;
const rooms = ["Salle 1", "Salle 2", "Salle 3"];
const participants = new Map<string, Participant>();
const polls = new Map<string, RoomPoll>();
const animateurToken = process.env.ANIMATEUR_TOKEN;
let nextPollId = 1;

const io = new Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<never, never>,
  Participant
>(httpServer, { transports: ["websocket"] });

const animateurs = io.of("/animateur");

function isRoom(room: unknown): room is string {
  return typeof room === "string" && rooms.includes(room);
}

function getRoomPseudos(room: string) {
  const pseudos: string[] = [];

  for (const participant of participants.values()) {
    if (participant.room === room) {
      pseudos.push(participant.pseudo);
    }
  }

  return pseudos;
}

function getRoomStats(room: string, pseudos = getRoomPseudos(room)): RoomStats {
  const votes = polls.get(room)?.votes;
  const voted = votes ? pseudos.filter((pseudo) => votes.has(pseudo)).length : 0;
  return { room, present: pseudos.length, voted };
}

function sendParticipants(room: string) {
  const pseudos = getRoomPseudos(room);
  io.to(room).emit("room:participants", room, pseudos);
  animateurs.emit("room:participants", room, pseudos);
  animateurs.emit("room:stats", getRoomStats(room, pseudos));
}

function getPollState({ poll, votes }: RoomPoll): PollState {
  const counts = new Map<string, number>();

  for (const { choice } of votes.values()) {
    counts.set(choice, (counts.get(choice) ?? 0) + 1);
  }

  return { poll, results: poll.choices.map((choice) => counts.get(choice) ?? 0) };
}

function sendPollState(roomPoll: RoomPoll) {
  const state = getPollState(roomPoll);
  const { room } = roomPoll.poll;
  io.to(room).emit("poll:state", room, state);
  animateurs.emit("poll:state", room, state);
  animateurs.emit("room:stats", getRoomStats(room));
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
    if (!isRoom(room)) {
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
    const roomPoll = polls.get(room);
    socket.emit("poll:state", room, roomPoll ? getPollState(roomPoll) : null);
  });

  socket.on("poll:vote", (payload, reply) => {
    if (typeof reply !== "function") {
      return;
    }

    if (typeof payload !== "object" || payload === null) {
      return reply({ ok: false, reason: "Le vote est invalide." });
    }

    const { pollId, choice } = payload as { pollId?: unknown; choice?: unknown };
    const roomPoll = [...polls.values()].find(({ poll }) => poll.id === pollId);
    if (!roomPoll) {
      return reply({ ok: false, reason: "Ce sondage est introuvable ou clôturé." });
    }

    const { poll, votes } = roomPoll;
    if (participant.room !== poll.room) {
      return reply({ ok: false, reason: "Vous n'êtes pas dans la salle de ce sondage." });
    }

    if (!poll.open) {
      return reply({ ok: false, reason: "Ce sondage est clôturé." });
    }

    if (typeof choice !== "string" || !poll.choices.includes(choice)) {
      return reply({ ok: false, reason: "Ce choix ne fait pas partie du sondage." });
    }

    const { pseudo } = participant;
    if (votes.has(pseudo)) {
      return reply({ ok: false, reason: "Vous avez déjà voté à ce sondage." });
    }

    votes.set(pseudo, { pollId: poll.id, pseudo, choice });
    sendPollState(roomPoll);
    reply({ ok: true });
  });

  socket.on("disconnect", () => {
    if (participant.room !== null) {
      sendParticipants(participant.room);
    }
  });
});

animateurs.use((socket, next) => {
  if (!animateurToken || socket.handshake.auth?.token !== animateurToken) {
    return next(new Error("Token animateur incorrect."));
  }

  next();
});

animateurs.on("connection", (socket) => {
  socket.emit("rooms:list", rooms);
  for (const room of rooms) {
    const pseudos = getRoomPseudos(room);
    socket.emit("room:stats", getRoomStats(room, pseudos));
    socket.emit("room:participants", room, pseudos);
  }
  for (const [room, roomPoll] of polls) {
    socket.emit("poll:state", room, getPollState(roomPoll));
  }

  socket.on("message:send", (payload, reply) => {
    if (typeof reply !== "function") {
      return;
    }

    if (typeof payload !== "object" || payload === null) {
      return reply({ ok: false, reason: "Le message est invalide." });
    }

    const { room, pseudo, message } = payload as { room?: unknown; pseudo?: unknown; message?: unknown };
    if (!isRoom(room)) {
      return reply({ ok: false, reason: "Cette salle n'existe pas." });
    }

    if (typeof message !== "string" || message.trim() === "") {
      return reply({ ok: false, reason: "Le message est obligatoire." });
    }

    const recipient = [...io.sockets.sockets.values()].find(({ data }) => {
      return data.room === room && data.pseudo === pseudo;
    });
    if (!recipient) {
      return reply({ ok: false, reason: "Ce participant n'est pas présent dans cette salle." });
    }

    recipient.emit("message:private", message.trim());
    reply({ ok: true });
  });

  socket.on("poll:open", (payload, reply) => {
    if (typeof reply !== "function") {
      return;
    }

    if (typeof payload !== "object" || payload === null) {
      return reply({ ok: false, reason: "Le sondage est invalide." });
    }

    const { room, question, choices } = payload as {
      room?: unknown;
      question?: unknown;
      choices?: unknown;
    };

    if (!isRoom(room)) {
      return reply({ ok: false, reason: "Cette salle n'existe pas." });
    }

    if (typeof question !== "string" || question.trim() === "") {
      return reply({ ok: false, reason: "La question est obligatoire." });
    }

    if (!Array.isArray(choices) || choices.length < 2 || choices.length > 4) {
      return reply({ ok: false, reason: "Le sondage doit proposer de 2 à 4 choix." });
    }

    const cleanedChoices = choices.map((choice: unknown) => {
      return typeof choice === "string" ? choice.trim() : "";
    });
    if (cleanedChoices.includes("") || new Set(cleanedChoices).size !== cleanedChoices.length) {
      return reply({ ok: false, reason: "Les choix doivent être renseignés et différents." });
    }

    if (polls.get(room)?.poll.open) {
      return reply({ ok: false, reason: "Un sondage est déjà ouvert dans cette salle." });
    }

    const roomPoll: RoomPoll = {
      poll: { id: nextPollId++, room, question: question.trim(), choices: cleanedChoices, open: true },
      votes: new Map(),
    };

    polls.set(room, roomPoll);
    sendPollState(roomPoll);
    reply({ ok: true });
  });

  socket.on("poll:close", (room, reply) => {
    if (typeof reply !== "function") {
      return;
    }

    if (!isRoom(room)) {
      return reply({ ok: false, reason: "Cette salle n'existe pas." });
    }

    const roomPoll = polls.get(room);
    if (!roomPoll?.poll.open) {
      return reply({ ok: false, reason: "Aucun sondage ouvert dans cette salle." });
    }

    roomPoll.poll.open = false;
    sendPollState(roomPoll);
    reply({ ok: true });
  });
});

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`Serveur en écoute sur le port ${port}`);
});
