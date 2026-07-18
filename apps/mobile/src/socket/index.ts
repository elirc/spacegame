import { io, type Socket } from "socket.io-client";
import type { QueryClient } from "@tanstack/react-query";
import { API_URL } from "../api/client";
import { useSession } from "../stores/session";

let socket: Socket | null = null;

/**
 * Socket events → query invalidation (Doc 01 §7.2). The client sends nothing
 * gameplay-relevant over the socket; on reconnect we refetch everything
 * (never trust client time — Doc 01 §10.3).
 */
export function connectSocket(qc: QueryClient) {
  const { accessToken } = useSession.getState();
  if (!accessToken) return;
  if (socket) socket.disconnect();

  socket = io(API_URL, { auth: { token: accessToken }, transports: ["websocket"] });

  const invalidateGame = () => {
    void qc.invalidateQueries({ queryKey: ["village"] });
    void qc.invalidateQueries({ queryKey: ["villages"] });
    void qc.invalidateQueries({ queryKey: ["build-options"] });
  };

  socket.on("connect", () => {
    // reconcile after reconnect: refetch all server state
    void qc.invalidateQueries();
  });
  socket.on("build:completed", invalidateGame);
  socket.on("train:completed", invalidateGame);
  socket.on("resources:sync", invalidateGame);
  socket.on("command:incoming", () => {
    invalidateGame();
    void qc.invalidateQueries({ queryKey: ["war-room"] });
  });
  socket.on("command:resolved", () => {
    invalidateGame();
    void qc.invalidateQueries({ queryKey: ["reports"] });
  });
  socket.on("report:new", () => void qc.invalidateQueries({ queryKey: ["reports"] }));
  socket.on("village:attacked", invalidateGame);
  socket.on("village:lost", () => {
    invalidateGame();
    void qc.invalidateQueries({ queryKey: ["me"] });
  });
  socket.on("alliance:message", () => void qc.invalidateQueries({ queryKey: ["alliance-messages"] }));
  socket.on("world:message", () => void qc.invalidateQueries({ queryKey: ["world-chat"] }));
  socket.on("alliance:incoming-attack", () => void qc.invalidateQueries({ queryKey: ["war-room"] }));
  socket.on("alliance:member-joined", () => void qc.invalidateQueries({ queryKey: ["alliance"] }));
  socket.on("alliance:member-left", () => void qc.invalidateQueries({ queryKey: ["alliance"] }));

  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
