const tokenForm = document.querySelector("#token-form");
const tokenInput = document.querySelector("#token");
const connectButton = tokenForm.querySelector("button");
const connectionStatus = document.querySelector("#connection-status");
const animateurPanel = document.querySelector("#animateur-panel");
const roomStats = document.querySelector("#room-stats");
const roomSelect = document.querySelector("#room");
const messageForm = document.querySelector("#message-form");
const recipientSelect = document.querySelector("#message-recipient");
const messageInput = document.querySelector("#message-text");
const messageButton = messageForm.querySelector("button");
const messageStatus = document.querySelector("#message-status");
const pollForm = document.querySelector("#poll-form");
const questionInput = document.querySelector("#question");
const durationInput = document.querySelector("#duration");
const choiceInputs = pollForm.querySelectorAll(".choice");
const closeButton = document.querySelector("#close-poll");
const pollPanel = document.querySelector("#poll-panel");
const pollMessage = document.querySelector("#poll-message");
const polls = new Map();
const statsCells = new Map();
const roomParticipants = new Map();

const socket = io("/animateur", {
  autoConnect: false,
  reconnection: false,
  transports: ["websocket"],
});

function showRoomPoll() {
  const state = polls.get(roomSelect.value) ?? null;
  renderPoll(pollPanel, state);
  closeButton.disabled = !state?.poll.open;
}

function showMessageRecipients() {
  const pseudos = roomParticipants.get(roomSelect.value) ?? [];
  const selected = recipientSelect.value;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = pseudos.length ? "Choisir un destinataire" : "Aucun participant présent";
  placeholder.disabled = true;

  const options = pseudos.map((pseudo) => {
    const option = document.createElement("option");
    option.value = pseudo;
    option.textContent = pseudo;
    return option;
  });

  recipientSelect.replaceChildren(placeholder, ...options);
  recipientSelect.value = pseudos.includes(selected) ? selected : "";
  recipientSelect.disabled = pseudos.length === 0;
  messageButton.disabled = recipientSelect.value === "";
}

function sendPollAction(event, data, confirmation) {
  socket.timeout(5000).emit(event, data, (error, result) => {
    if (error) {
      pollMessage.textContent = "Le serveur n'a pas répondu.";
    } else {
      pollMessage.textContent = result.ok ? confirmation : result.reason;
    }
  });
}

tokenForm.addEventListener("submit", (event) => {
  event.preventDefault();
  connectButton.disabled = true;
  connectionStatus.textContent = "Connexion en cours…";
  socket.auth = { token: tokenInput.value };
  socket.connect();
});

socket.on("connect", () => {
  tokenForm.hidden = true;
  tokenInput.value = "";
  animateurPanel.hidden = false;
  connectionStatus.textContent = "Connecté en tant qu'animateur.";
});

socket.on("connect_error", (error) => {
  connectButton.disabled = false;
  connectionStatus.textContent = error.message;
});

socket.on("disconnect", () => {
  polls.clear();
  statsCells.clear();
  roomParticipants.clear();
  showMessageRecipients();
  showRoomPoll();
  pollMessage.textContent = "";
  messageInput.value = "";
  messageStatus.textContent = "";
  tokenForm.hidden = false;
  connectButton.disabled = false;
  animateurPanel.hidden = true;
  connectionStatus.textContent = "Déconnecté du serveur.";
});

socket.on("rooms:list", (rooms) => {
  const options = rooms.map((room) => {
    const option = document.createElement("option");
    option.value = room;
    option.textContent = room;
    return option;
  });

  roomSelect.replaceChildren(...options);

  const rows = rooms.map((room) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    const present = document.createElement("td");
    const voted = document.createElement("td");
    name.scope = "row";
    name.textContent = room;
    row.append(name, present, voted);
    statsCells.set(room, { present, voted });
    return row;
  });

  roomStats.replaceChildren(...rows);
  showMessageRecipients();
  showRoomPoll();
});

socket.on("room:stats", ({ room, present, voted }) => {
  const cells = statsCells.get(room);
  if (cells) {
    cells.present.textContent = String(present);
    cells.voted.textContent = String(voted);
  }
});

socket.on("room:participants", (room, pseudos) => {
  roomParticipants.set(room, pseudos);
  if (room === roomSelect.value) {
    showMessageRecipients();
  }
});

roomSelect.addEventListener("change", () => {
  pollMessage.textContent = "";
  messageStatus.textContent = "";
  recipientSelect.value = "";
  showMessageRecipients();
  showRoomPoll();
});

recipientSelect.addEventListener("change", () => {
  messageButton.disabled = recipientSelect.value === "";
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const room = roomSelect.value;
  const pseudo = recipientSelect.value;
  const message = messageInput.value;

  socket.timeout(5000).emit("message:send", { room, pseudo, message }, (error, result) => {
    if (!socket.connected || room !== roomSelect.value) {
      return;
    }

    if (error) {
      messageStatus.textContent = "Le serveur n'a pas répondu.";
    } else if (result.ok) {
      messageStatus.textContent = `Message envoyé à ${pseudo}.`;
      if (messageInput.value === message) {
        messageInput.value = "";
      }
    } else {
      messageStatus.textContent = result.reason;
    }
  });
});

socket.on("poll:state", (room, state) => {
  polls.set(room, withPollDeadline(state));
  if (room === roomSelect.value) {
    showRoomPoll();
  }
});

pollForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const choices = Array.from(choiceInputs, (input) => input.value).filter((choice, index) => {
    return index < 2 || choice.trim() !== "";
  });

  sendPollAction("poll:open", {
    room: roomSelect.value,
    question: questionInput.value,
    choices,
    durationSeconds: durationInput.value === "" ? undefined : durationInput.valueAsNumber,
  }, "Sondage ouvert.");
});

closeButton.addEventListener("click", () => {
  sendPollAction("poll:close", roomSelect.value, "Sondage clôturé.");
});
