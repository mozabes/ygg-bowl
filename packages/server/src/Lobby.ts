import {
  Card,
  DEFAULT_TOTAL_ROUNDS,
  DEFAULT_TURN_LENGTH_SECONDS,
  LobbyState,
  MIN_PLAYERS_PER_TEAM,
  MIN_WORDS_PER_PLAYER,
  Player,
  Team,
  WordCategory,
} from "@ygg/shared";
import { generateId } from "./ids.js";

const WORD_LABELS: WordCategory[] = ["person", "place", "thing"];

interface InternalPlayer extends Player {
  socketId: string | null;
}

export class Lobby {
  readonly code: string;
  private players = new Map<string, InternalPlayer>();
  private hostId: string;
  private masterPlayerId: string | null = null;
  private cards = new Map<string, Card>(); // full master set, never mutated after submission
  private remainingCardIds = new Set<string>(); // this round's un-drawn cards

  private phase: LobbyState["phase"] = "lobby";
  private totalRounds = DEFAULT_TOTAL_ROUNDS;
  private currentRound = 0;
  private turnLengthSeconds = DEFAULT_TURN_LENGTH_SECONDS;
  private turnEndsAt: number | null = null;
  private bankedSeconds: Record<Team, number> = { A: 0, B: 0 };

  private teamRoster: Record<Team, string[]> = { A: [], B: [] };
  private teamPointer: Record<Team, number> = { A: 0, B: 0 };
  private turnOrder: Team[] = ["A", "B"];
  private turnIndex = 0;
  private currentTeam: Team | null = null;
  private currentPlayerId: string | null = null;
  private currentCard: Card | null = null;
  private lastCorrect: { text: string; team: Team } | null = null;

  private scores: Record<Team, number> = { A: 0, B: 0 };
  private roundScores: Record<Team, number> = { A: 0, B: 0 };

  private turnTimeout: NodeJS.Timeout | null = null;

  private onChange: () => void;

  constructor(code: string, onChange: () => void) {
    this.code = code;
    this.hostId = "";
    this.onChange = onChange;
  }

  // ---- membership ----

  addPlayer(name: string, socketId: string): InternalPlayer {
    const id = generateId();
    const countA = [...this.players.values()].filter((p) => p.team === "A").length;
    const countB = [...this.players.values()].filter((p) => p.team === "B").length;
    const player: InternalPlayer = {
      id,
      name: name.trim().slice(0, 24) || "Player",
      team: countA <= countB ? "A" : "B",
      connected: true,
      isHost: this.players.size === 0,
      wordsSubmitted: false,
      socketId,
    };
    if (player.isHost) this.hostId = id;
    this.players.set(id, player);
    this.emitChange();
    return player;
  }

  reconnect(playerId: string, socketId: string): boolean {
    const player = this.players.get(playerId);
    if (!player) return false;
    player.connected = true;
    player.socketId = socketId;
    this.emitChange();
    return true;
  }

  markDisconnected(socketId: string) {
    for (const player of this.players.values()) {
      if (player.socketId === socketId) {
        player.connected = false;
        player.socketId = null;
        this.emitChange();
        return;
      }
    }
  }

  hasPlayer(playerId: string): boolean {
    return this.players.has(playerId);
  }

  get isEmpty(): boolean {
    return ![...this.players.values()].some((p) => p.connected);
  }

  // ---- lobby phase ----

  submitWords(playerId: string, words: string[]) {
    if (this.phase !== "lobby" && this.phase !== "submitting") return;
    const player = this.players.get(playerId);
    if (!player) return;

    const trimmedWords = words.map((w) => w.trim()).filter(Boolean);
    if (trimmedWords.length < MIN_WORDS_PER_PLAYER) return;

    // remove any previously submitted words from this player (resubmission)
    for (const [cardId, card] of this.cards) {
      if (card.ownerId === playerId) this.cards.delete(cardId);
    }

    trimmedWords.forEach((text, i) => {
      const id = generateId();
      const category = WORD_LABELS[i] ?? "other";
      this.cards.set(id, { id, text, category, ownerId: playerId });
    });

    player.wordsSubmitted = true;
    if (this.phase === "lobby") this.phase = "submitting";
    this.emitChange();
  }

  startGame(): { ok: true } | { ok: false; error: string } {
    if (this.phase !== "submitting" && this.phase !== "lobby") {
      return { ok: false, error: "Game already started." };
    }
    const players = [...this.players.values()];
    if (players.some((p) => !p.wordsSubmitted)) {
      return { ok: false, error: "Everyone needs to submit their words." };
    }
    const teamA = players.filter((p) => p.team === "A");
    const teamB = players.filter((p) => p.team === "B");
    if (teamA.length < MIN_PLAYERS_PER_TEAM || teamB.length < MIN_PLAYERS_PER_TEAM) {
      return { ok: false, error: `Each team needs at least ${MIN_PLAYERS_PER_TEAM} players.` };
    }
    if (this.cards.size < 6) {
      return { ok: false, error: "Not enough words submitted yet." };
    }

    this.teamRoster = { A: teamA.map((p) => p.id), B: teamB.map((p) => p.id) };
    this.teamPointer = { A: 0, B: 0 };
    this.turnIndex = 0;
    this.currentRound = 1;
    this.scores = { A: 0, B: 0 };
    this.bankedSeconds = { A: 0, B: 0 };
    this.masterPlayerId = this.hostId;
    this.beginRound();
    return { ok: true };
  }

  private beginRound() {
    this.remainingCardIds = new Set(this.cards.keys());
    this.roundScores = { A: 0, B: 0 };
    this.currentCard = null;
    this.turnEndsAt = null;
    this.lastCorrect = null;
    this.setUpNextTurnPlayer();
    this.phase = "roundIntro";
    this.emitChange();
  }

  private setUpNextTurnPlayer() {
    const team = this.turnOrder[this.turnIndex % this.turnOrder.length];
    this.currentTeam = team;
    const roster = this.teamRoster[team];
    const pointer = this.teamPointer[team] % roster.length;
    this.currentPlayerId = roster[pointer];
  }

  private advanceTurnPointer() {
    const team = this.currentTeam!;
    this.teamPointer[team] = (this.teamPointer[team] + 1) % this.teamRoster[team].length;
    this.turnIndex += 1;
  }

  // ---- gameplay ----

  startTurn(playerId: string): { ok: true } | { ok: false; error: string } {
    if (this.phase !== "roundIntro") return { ok: false, error: "Not ready to start a turn." };
    if (playerId !== this.masterPlayerId) return { ok: false, error: "This isn't the master phone." };

    const team = this.currentTeam!;
    const totalSeconds = this.turnLengthSeconds + this.bankedSeconds[team];
    this.bankedSeconds[team] = 0;
    this.turnEndsAt = Date.now() + totalSeconds * 1000;
    this.phase = "turnActive";
    this.currentCard = this.drawRandomCard();
    this.armTimeout(totalSeconds * 1000);
    this.emitChange();
    return { ok: true };
  }

  private drawRandomCard(): Card | null {
    if (this.remainingCardIds.size === 0) return null;
    const ids = [...this.remainingCardIds];
    const pick = ids[Math.floor(Math.random() * ids.length)];
    return this.cards.get(pick) ?? null;
  }

  private armTimeout(ms: number) {
    this.clearTimeout_();
    this.turnTimeout = setTimeout(() => this.handleTurnTimeExpired(), Math.max(ms, 0));
  }

  private clearTimeout_() {
    if (this.turnTimeout) {
      clearTimeout(this.turnTimeout);
      this.turnTimeout = null;
    }
  }

  private handleTurnTimeExpired() {
    if (this.phase !== "turnActive") return;
    this.turnTimeout = null;
    this.turnEndsAt = null;
    this.currentCard = null;
    this.advanceTurnPointer();
    this.setUpNextTurnPlayer();
    this.phase = "roundIntro";
    this.emitChange();
  }

  markCorrect(playerId: string) {
    if (this.phase !== "turnActive") return;
    if (playerId !== this.masterPlayerId) return;
    if (!this.currentCard) return;

    const team = this.currentTeam!;
    this.remainingCardIds.delete(this.currentCard.id);
    this.scores[team] += 1;
    this.roundScores[team] += 1;
    this.lastCorrect = { text: this.currentCard.text, team };

    if (this.remainingCardIds.size === 0) {
      // bowl emptied early: bank the leftover time for this team's next turn
      const leftoverMs = Math.max((this.turnEndsAt ?? Date.now()) - Date.now(), 0);
      this.bankedSeconds[team] += Math.round(leftoverMs / 1000);
      this.clearTimeout_();
      this.turnEndsAt = null;
      this.currentCard = null;
      this.advanceTurnPointer();
      this.phase = "roundEnd";
      this.emitChange();
      return;
    }

    this.currentCard = this.drawRandomCard();
    this.emitChange();
  }

  continueAfterRound(playerId: string) {
    if (this.phase !== "roundEnd") return;
    if (playerId !== this.masterPlayerId) return;
    if (this.currentRound >= this.totalRounds) {
      this.phase = "gameOver";
      this.emitChange();
      return;
    }
    this.currentRound += 1;
    this.beginRound();
  }

  // ---- serialization ----

  emitChange() {
    this.onChange();
  }

  toState(): LobbyState {
    return {
      code: this.code,
      phase: this.phase,
      players: [...this.players.values()].map(({ socketId: _socketId, ...p }) => p),
      hostId: this.hostId,
      masterPlayerId: this.masterPlayerId,
      totalRounds: this.totalRounds,
      currentRound: this.currentRound,
      turnLengthSeconds: this.turnLengthSeconds,
      turnEndsAt: this.turnEndsAt,
      bankedSeconds: { ...this.bankedSeconds },
      turnOrder: this.turnOrder,
      turnIndex: this.turnIndex,
      currentTeam: this.currentTeam,
      currentPlayerId: this.currentPlayerId,
      cardsRemainingInBowl: this.remainingCardIds.size,
      totalCardsInBowl: this.cards.size,
      currentCard: this.currentCard,
      scores: { ...this.scores },
      roundScores: { ...this.roundScores },
      lastCorrect: this.lastCorrect,
    };
  }
}
