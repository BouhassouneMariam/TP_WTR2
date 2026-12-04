const connectionForm = document.querySelector("#connection-form");
const connectButton = connectionForm.querySelector("button");
const pseudoInput = document.querySelector("#pseudo");
const connectionStatus = document.querySelector("#connection-status");
const roomsPanel = document.querySelector("#rooms-panel");
const roomForm = document.querySelector("#room-form");
const roomSelect = document.querySelector("#room");
const roomError = document.querySelector("#room-error");
const privateMessagesPanel = document.querySelector("#private-messages-panel");
const privateMessages = document.querySelector("#private-messages");
const presencePanel = document.querySelector("#presence-panel");
const presenceTitle = document.querySelector("#presence-title");
const participantsList = document.querySelector("#participants");
const pollPanel = document.querySelector("#poll-panel");
const voteForm = document.querySelector("#vote-form");
const voteChoices = document.querySelector("#vote-choices");
const voteButton = document.querySelector("#vote-submit");
const voteMessage = document.querySelector("#vote-message");
let currentPollId = null;

const socket = io({
  autoConnect: false,
  reconnection: false,
  transports: ["websocket"],
});

function showParticipantPoll(state) {
  renderPoll(pollPanel, state);
  voteForm.hidden = !state?.poll.open;

  const pollId = state?.poll.id ?? null;
  if (pollId === currentPollId) {
    return;
  }

  currentPollId = pollId;
  voteButton.disabled = false;
  voteMessage.textContent = "";

  const choices = state?.poll.choices ?? [];
  const options = choices.map((choice) => {
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "choice";
    radio.value = choice;
    radio.required = true;

    const label = document.createElement("label");
    label.append(radio, ` ${choice}`);

    const row = document.createElement("div");
    row.append(label);
    return row;
  });

  voteChoices.replaceChildren(...options);
}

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
  privateMessagesPanel.hidden = true;
  privateMessages.replaceChildren();
  presencePanel.hidden = true;
  showParticipantPoll(null);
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

socket.on("message:private", (message) => {
  const item = document.createElement("li");
  item.textContent = message;
  privateMessagesPanel.hidden = false;
  privateMessages.append(item);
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
  showParticipantPoll(withPollDeadline(state));
});

voteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const selectedChoice = voteChoices.querySelector("input:checked");
  if (!selectedChoice || currentPollId === null || voteForm.hidden || voteButton.disabled) {
    return;
  }

  const pollId = currentPollId;
  voteButton.disabled = true;
  voteMessage.textContent = "";

  socket.timeout(5000).emit("poll:vote", { pollId, choice: selectedChoice.value }, (error, result) => {
    if (currentPollId !== pollId) {
      return;
    }

    if (error) {
      voteMessage.textContent = "Le serveur n'a pas répondu.";
      voteButton.disabled = false;
    } else if (result.ok) {
      voteMessage.textContent = "Vote accepté.";
    } else {
      voteMessage.textContent = result.reason;
      voteButton.disabled = false;
    }
  });
});
