export type Team = "A" | "B";

export type WordCategory = "person" | "place" | "thing" | "other";

export interface Player {
  id: string;
  name: string;
  team: Team | null;
  connected: boolean;
  isHost: boolean;
  wordsSubmitted: boolean;
}

export interface Card {
  id: string;
  text: string;
  category: WordCategory;
  ownerId: string;
}

export type GamePhase =
  | "lobby" // players joining
  | "submitting" // players entering their words
  | "roundIntro" // showing "Round N of M" / who's up, waiting for active player to start turn
  | "turnActive" // card is live, timer running
  | "roundEnd" // bowl emptied, showing round summary
  | "gameOver";

export interface TeamScore {
  A: number;
  B: number;
}

export interface LobbyState {
  code: string;
  phase: GamePhase;
  players: Player[];
  hostId: string;
  masterPlayerId: string | null; // the one device driving gameplay once the game starts (the host's device)

  totalRounds: number;
  currentRound: number; // 1-indexed

  turnLengthSeconds: number;
  turnEndsAt: number | null; // epoch ms, authoritative, null when no turn active
  bankedSeconds: TeamScore; // leftover seconds owed to a team's next turn

  turnOrder: Team[]; // e.g. ["A", "B"] alternating pattern
  turnIndex: number; // index into an infinite rotation of turnOrder
  currentTeam: Team | null;
  currentPlayerId: string | null; // whose "turn" it nominally is, for display/rotation/scoring only

  cardsRemainingInBowl: number;
  totalCardsInBowl: number;
  currentCard: Card | null;

  scores: TeamScore; // cumulative across rounds
  roundScores: TeamScore; // this round only, reset each round

  lastCorrect: { text: string; team: Team } | null; // for a brief toast/flash on correct guess
}

// ---- Client -> Server events ----

export interface ClientToServerEvents {
  "lobby:create": (
    payload: { name: string },
    ack: (res: { ok: true; code: string; playerId: string } | { ok: false; error: string }) => void
  ) => void;
  "lobby:join": (
    payload: { code: string; name: string },
    ack: (res: { ok: true; playerId: string } | { ok: false; error: string }) => void
  ) => void;
  "lobby:rejoin": (
    payload: { code: string; playerId: string },
    ack: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  "lobby:submitWords": (payload: { words: string[] }) => void;
  "lobby:startGame": (payload: Record<string, never>, ack: (res: { ok: true } | { ok: false; error: string }) => void) => void;

  "turn:start": (payload: Record<string, never>, ack: (res: { ok: true } | { ok: false; error: string }) => void) => void;
  "turn:markCorrect": () => void;

  "round:continue": () => void;
}

// ---- Server -> Client events ----

export interface ServerToClientEvents {
  "lobby:state": (state: LobbyState) => void;
  "error": (payload: { message: string }) => void;
}

export const WORD_CATEGORIES: WordCategory[] = ["person", "place", "thing"];

export const DEFAULT_TURN_LENGTH_SECONDS = 60;
export const DEFAULT_TOTAL_ROUNDS = 3;
export const MIN_PLAYERS_PER_TEAM = 2;
export const MIN_WORDS_PER_PLAYER = 3;

export interface RoundRule {
  name: string;
  description: string;
}

// One entry per round. Same words are reused each round, but how you can clue them changes.
export const ROUND_RULES: RoundRule[] = [
  {
    name: "Say Anything",
    description: "Describe the word using as many words as you want. Just don't say the word itself.",
  },
  {
    name: "Charades",
    description: "Act it out. No talking, no sounds, no mouthing words.",
  },
  {
    name: "One Word",
    description: "You get exactly one word to get your team to guess it. Choose wisely.",
  },
];
