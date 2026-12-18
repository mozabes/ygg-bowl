# YggBowl

A phone-passing party game (Taboo/Charades hybrid, aka "Salad Bowl" / "Fishbowl").

Lives at `~/Yggdrasil/Projects/ygg-games/YggBowl` ([mozabes/ygg-bowl](https://github.com/mozabes/ygg-bowl)).
Hosted at `ygg-bowl.mikeobrien.io` by `~/Yggdrasil/Projects/ygg-platform` (nginx vhost +
`yggbowl-server` systemd unit, which hardcode this path). `yggdev` in `~/.bashrc` starts it in dev.

## Structure

npm workspaces monorepo:

- `packages/shared` — TypeScript types and the Socket.IO event contract shared by client and server.
- `packages/server` — Node + Socket.IO game server. Holds all lobby/game state in memory, one `Lobby` instance per game code.
- `packages/client` — Vite + React + TypeScript, CSS Modules (no Tailwind).

## Running locally

The client's UI comes from [`@mozabes/ygg-ui`](../../ygg-ui), linked as a sibling directory
(`packages/client` depends on `file:../../../../ygg-ui`). Clone it next to `ygg-games/` and
build it once (`yarn build` there) before installing here. All of the game's look lives in
`packages/client/src/theme.css`, which overrides ygg-ui's `--ygg-*` tokens.

```bash
npm install
npm run dev
```

This starts the server on `:8797` and the Vite dev server on `:8010`. Open `:8010` on multiple devices (or tabs) on the same network — set `VITE_SERVER_URL` if the client needs to reach the server at a non-localhost address (e.g. your LAN IP when testing on phones).

Note that `VITE_SERVER_URL` is a **build-time** define, not a runtime variable: it
is baked into the bundle by `vite build`, so it must be set for the build, not for
the server process. Behind the reverse proxy it is built empty (same-origin). See
`.env.example`.

The server binds `0.0.0.0` by default so phones on the LAN can reach it. Set
`HOST=127.0.0.1` in production, where nginx fronts it.

## Game flow

1. Host creates a lobby and gets a 4-letter code; others join with that code.
2. Everyone picks Team A or Team B (min 2 per team) and submits one Person, one Place, and one Thing.
3. Host starts the game. Turn order alternates A/B, cycling through each team's roster.
4. Each turn, the active player's phone shows a card; swipe right or tap "Got It!" to score and draw the next card. A per-turn timer counts down.
5. If the bowl empties before time runs out, the round ends early and the leftover seconds are banked as a bonus for that team's *next* round.
6. After `totalRounds` (default 3) rounds, the game ends and the final score is shown.

## Notes / next steps

- Game state is in-memory only — restarting the server drops all active lobbies.
- No "skip" action yet — only correct guesses advance the card, matching the original spec.
- `packages/server`'s `npm start` (compiled `dist/`) does **not** work: `dist/Lobby.js` imports `@ygg/shared`, which resolves to raw TypeScript source and plain Node can't load it. Production therefore runs the server with `tsx src/index.ts`. A build step in `packages/shared` emitting JS to `dist/` would fix `npm start`.
