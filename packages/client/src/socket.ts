import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@ygg/shared";

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? "http://localhost:8797";

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER_URL, {
  autoConnect: true,
});
