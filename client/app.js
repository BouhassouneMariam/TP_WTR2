const connectionStatus = document.querySelector("#connection-status");
const socket = io({ transports: ["websocket"] });

socket.on("connect", () => {
  connectionStatus.textContent = "Connecté au serveur";
});

socket.on("disconnect", () => {
  connectionStatus.textContent = "Déconnecté du serveur";
});

socket.on("connect_error", () => {
  connectionStatus.textContent = "Connexion au serveur impossible";
});
