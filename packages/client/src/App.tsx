import { useEffect, useRef, useState } from "react";
import type { LobbyState } from "@ygg/shared";
import { ToastProvider, useToast } from "@mozabes/ygg-ui";
import { socket } from "./socket";
import { clearSession, loadSession, saveSession } from "./session";
import { HomeScreen } from "./screens/HomeScreen";
import { LobbyScreen } from "./screens/LobbyScreen";
import { GameScreen } from "./screens/GameScreen";

export default function App() {
  return (
    <ToastProvider position="top">
      <Game />
    </ToastProvider>
  );
}

function Game() {
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const attemptedRejoin = useRef(false);
  const { toast } = useToast();

  useEffect(() => {
    const onState = (state: LobbyState) => setLobby(state);
    const onError = (payload: { message: string }) => toast({ variant: "danger", message: payload.message });
    socket.on("lobby:state", onState);
    socket.on("error", onError);

    if (!attemptedRejoin.current) {
      attemptedRejoin.current = true;
      const saved = loadSession();
      if (saved) {
        socket.emit("lobby:rejoin", saved, (res) => {
          if (res.ok) setPlayerId(saved.playerId);
          else clearSession();
        });
      }
    }

    return () => {
      socket.off("lobby:state", onState);
      socket.off("error", onError);
    };
  }, [toast]);

  function handleJoined(code: string, id: string) {
    saveSession({ code, playerId: id });
    setPlayerId(id);
  }

  function handleLeave() {
    clearSession();
    setLobby(null);
    setPlayerId(null);
  }

  const me = lobby?.players.find((p) => p.id === playerId) ?? null;

  if (!lobby || !me) return <HomeScreen onJoined={handleJoined} />;
  if (lobby.phase === "lobby" || lobby.phase === "submitting") {
    return <LobbyScreen lobby={lobby} me={me} onLeave={handleLeave} />;
  }
  return <GameScreen lobby={lobby} me={me} onLeave={handleLeave} />;
}
