const connectionForm = document.querySelector("#connection-form");
const connectButton = connectionForm.querySelector("button");
const pseudoInput = document.querySelector("#pseudo");
const connectionStatus = document.querySelector("#connection-status");
const roomsPanel = document.querySelector("#rooms-panel");
const roomForm = document.querySelector("#room-form");
const roomSelect = document.querySelector("#room");
const roomError = document.querySelector("#room-error");
const presencePanel = document.querySelector("#presence-panel");
const presenceTitle = document.querySelector("#presence-title");
const participantsList = document.querySelector("#participants");
const pollPanel = document.querySelector("#poll-panel");

const socket = io({
  autoConnect: false,
  reconnection: false,
  transports: ["websocket"],
});

connectionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  connectButton.disabled = true;
  connectionStatus.textContent = "Connexion en cours…";
  socket.auth = { pseudo: pseudoInput.value };
  socket.connect();
});

socket.on("connect", () => {
  connectionForm.hidden = true;
  roomsPanel.hidden = false;
  connectionStatus.textContent = `Connecté avec le pseudo ${socket.auth.pseudo.trim()}.`;
});

socket.on("disconnect", () => {
  connectionForm.hidden = false;
  connectButton.disabled = false;
  roomsPanel.hidden = true;
  roomError.hidden = true;
  presencePanel.hidden = true;
  renderPoll(pollPanel, null);
  connectionStatus.textContent = "Déconnecté du serveur.";
});

socket.on("connect_error", (error) => {
  connectButton.disabled = false;
  connectionStatus.textContent = error.message;
});

socket.on("rooms:list", (rooms) => {
  const options = rooms.map((room) => {
    const option = document.createElement("option");
    option.value = room;
    option.textContent = room;
    return option;
  });

  roomSelect.replaceChildren(...options);
});

roomForm.addEventListener("submit", (event) => {
  event.preventDefault();
  roomError.hidden = true;
  socket.emit("room:join", roomSelect.value);
});

socket.on("room:error", (reason) => {
  roomError.textContent = reason;
  roomError.hidden = false;
});

socket.on("room:participants", (room, pseudos) => {
  const items = pseudos.map((pseudo) => {
    const item = document.createElement("li");
    item.textContent = pseudo;
    return item;
  });

  presenceTitle.textContent = `Présents dans ${room.toLowerCase()}`;
  participantsList.replaceChildren(...items);
  presencePanel.hidden = false;
});

socket.on("poll:state", (_room, state) => {
  renderPoll(pollPanel, state);
});
