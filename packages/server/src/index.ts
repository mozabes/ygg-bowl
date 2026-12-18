import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents } from "@ygg/shared";
import { LobbyRegistry } from "./LobbyRegistry.js";
import type { Lobby } from "./Lobby.js";

const PORT = Number(process.env.PORT ?? 8797);
// Defaults wide: this is a phone-passing game, so LAN testing from real
// handsets is the normal dev loop. Production overrides HOST=127.0.0.1 via
// systemd so nginx is the only way in.
const HOST = process.env.HOST ?? "0.0.0.0";
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:8010";

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.get("/health", (_req, res) => res.json({ ok: true }));

const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

const registry = new LobbyRegistry();

function broadcast(lobby: Lobby) {
  io.to(lobby.code).emit("lobby:state", lobby.toState());
}

io.on("connection", (socket) => {
  let currentLobby: Lobby | null = null;
  let currentPlayerId: string | null = null;

  socket.on("lobby:create", ({ name }, ack) => {
    const lobby = registry.create(broadcast);
    const player = lobby.addPlayer(name, socket.id);
    currentLobby = lobby;
    currentPlayerId = player.id;
    socket.join(lobby.code);
    ack({ ok: true, code: lobby.code, playerId: player.id });
    broadcast(lobby);
  });

  socket.on("lobby:join", ({ code, name }, ack) => {
    const lobby = registry.get(code);
    if (!lobby) return ack({ ok: false, error: "Lobby not found." });
    const player = lobby.addPlayer(name, socket.id);
    currentLobby = lobby;
    currentPlayerId = player.id;
    socket.join(lobby.code);
    ack({ ok: true, playerId: player.id });
    broadcast(lobby);
  });

  socket.on("lobby:rejoin", ({ code, playerId }, ack) => {
    const lobby = registry.get(code);
    if (!lobby || !lobby.hasPlayer(playerId)) return ack({ ok: false, error: "Lobby not found." });
    lobby.reconnect(playerId, socket.id);
    currentLobby = lobby;
    currentPlayerId = playerId;
    socket.join(lobby.code);
    ack({ ok: true });
    broadcast(lobby);
  });

  socket.on("lobby:submitWords", ({ words }) => {
    if (!currentLobby || !currentPlayerId) return;
    currentLobby.submitWords(currentPlayerId, words);
  });

  socket.on("lobby:startGame", (_payload, ack) => {
    if (!currentLobby) return ack({ ok: false, error: "No lobby." });
    const result = currentLobby.startGame();
    ack(result);
    if (result.ok) broadcast(currentLobby);
  });

  socket.on("turn:start", (_payload, ack) => {
    if (!currentLobby || !currentPlayerId) return ack({ ok: false, error: "No lobby." });
    const result = currentLobby.startTurn(currentPlayerId);
    ack(result);
    if (result.ok) broadcast(currentLobby);
  });

  socket.on("turn:markCorrect", () => {
    if (!currentLobby || !currentPlayerId) return;
    currentLobby.markCorrect(currentPlayerId);
  });

  socket.on("round:continue", () => {
    if (!currentLobby || !currentPlayerId) return;
    currentLobby.continueAfterRound(currentPlayerId);
  });

  socket.on("disconnect", () => {
    if (!currentLobby) return;
    currentLobby.markDisconnected(socket.id);
    if (currentLobby.isEmpty) registry.remove(currentLobby.code);
  });
});

httpServer.listen(PORT, HOST, () => {
  console.log(`Salad Bowl server listening on ${HOST}:${PORT}`);
});
