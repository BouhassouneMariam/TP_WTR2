import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";

const app = express();
const httpServer = createServer(app);
const port = 3001;

new Server(httpServer, { transports: ["websocket"] });

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`Serveur en écoute sur le port ${port}`);
});
