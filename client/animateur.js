const tokenForm = document.querySelector("#token-form");
const tokenInput = document.querySelector("#token");
const connectButton = tokenForm.querySelector("button");
const connectionStatus = document.querySelector("#connection-status");
const animateurPanel = document.querySelector("#animateur-panel");
const roomStats = document.querySelector("#room-stats");
const roomSelect = document.querySelector("#room");
const pollForm = document.querySelector("#poll-form");
const questionInput = document.querySelector("#question");
const choiceInputs = pollForm.querySelectorAll(".choice");
const closeButton = document.querySelector("#close-poll");
const pollPanel = document.querySelector("#poll-panel");
const pollMessage = document.querySelector("#poll-message");
const polls = new Map();
const statsCells = new Map();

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
  showRoomPoll();
  pollMessage.textContent = "";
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
  showRoomPoll();
});

socket.on("room:stats", ({ room, present, voted }) => {
  const cells = statsCells.get(room);
  if (cells) {
    cells.present.textContent = String(present);
    cells.voted.textContent = String(voted);
  }
});

roomSelect.addEventListener("change", () => {
  pollMessage.textContent = "";
  showRoomPoll();
});

socket.on("poll:state", (room, state) => {
  polls.set(room, state);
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
  }, "Sondage ouvert.");
});

closeButton.addEventListener("click", () => {
  sendPollAction("poll:close", roomSelect.value, "Sondage clôturé.");
});
