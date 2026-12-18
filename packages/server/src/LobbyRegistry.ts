import { Lobby } from "./Lobby.js";
import { generateLobbyCode } from "./ids.js";

export class LobbyRegistry {
  private lobbies = new Map<string, Lobby>();

  create(onChange: (lobby: Lobby) => void): Lobby {
    let code = generateLobbyCode();
    while (this.lobbies.has(code)) code = generateLobbyCode();
    const lobby = new Lobby(code, () => onChange(lobby));
    this.lobbies.set(code, lobby);
    return lobby;
  }

  get(code: string): Lobby | undefined {
    return this.lobbies.get(code.toUpperCase());
  }

  remove(code: string) {
    this.lobbies.delete(code);
  }
}
