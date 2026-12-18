import { useMemo, useState } from "react";
import type { LobbyState, Player } from "@ygg/shared";
import { MIN_PLAYERS_PER_TEAM, MIN_WORDS_PER_PLAYER, ROUND_RULES } from "@ygg/shared";
import { Badge, Button, Card, Container, Eyebrow, Heading, Input, Row, RowList, Stack, Text } from "@mozabes/ygg-ui";
import { socket } from "../socket";
import styles from "./LobbyScreen.module.css";

interface Props {
  lobby: LobbyState;
  me: Player;
  onLeave: () => void;
}

const QUIPS = [
  "Give us your weirdest. We'll know if you didn't try.",
  "No cheating — Grandma isn't a \"thing.\"",
  "Dig deep. Or don't, and give us three bad ones.",
  "The bowl demands sacrifice. Word sacrifice.",
  "Legible handwriting not required, this isn't paper.",
  "Choose wisely — someone's about to yell these at their family.",
];

export function LobbyScreen({ lobby, me, onLeave }: Props) {
  return (
    <Container size="xSmall" className={styles.screen}>
      <Stack grow gap="large" padding="large" className={styles.fill}>
        <Stack direction="row" justify="between" align="baseline">
          <div>
            <Text size="small" tone="muted">Lobby code</Text>
            <Text size="xLarge" weight="heavy" tone="strong" className={styles.code}>{lobby.code}</Text>
          </div>
          <Button variant="neutral" size="small" onClick={onLeave}>Leave</Button>
        </Stack>

        {!me.wordsSubmitted ? <WordEntry /> : <WaitingRoom lobby={lobby} me={me} />}
      </Stack>
    </Container>
  );
}

function WordEntry() {
  const quip = useMemo(() => QUIPS[Math.floor(Math.random() * QUIPS.length)], []);
  const [words, setWords] = useState<string[]>(["", "", ""]);

  function updateWord(index: number, value: string) {
    setWords((prev) => prev.map((w, i) => (i === index ? value : w)));
  }

  function addWord() {
    setWords((prev) => [...prev, ""]);
  }

  function removeWord(index: number) {
    setWords((prev) => prev.filter((_, i) => i !== index));
  }

  function submitWords() {
    const cleaned = words.map((w) => w.trim()).filter(Boolean);
    if (cleaned.length < MIN_WORDS_PER_PLAYER) return;
    socket.emit("lobby:submitWords", { words: cleaned });
  }

  const validWordCount = words.map((w) => w.trim()).filter(Boolean).length;
  const canSubmit = validWordCount >= MIN_WORDS_PER_PLAYER;
  const placeholder = (i: number) =>
    i === 0 ? "A person..." : i === 1 ? "A place..." : i === 2 ? "A thing..." : "Anything else...";

  return (
    <Card>
      <form onSubmit={(e) => { e.preventDefault(); submitWords(); }}>
        <Stack gap="small">
          <Text tone="accent" weight="semibold">{quip}</Text>
          {words.map((word, i) => (
            <Stack key={i} direction="row" gap="xSmall" align="center">
              <Input
                className={styles.grow}
                size="large"
                aria-label={`Word ${i + 1}`}
                value={word}
                onChange={(e) => updateWord(i, e.target.value)}
                placeholder={placeholder(i)}
                maxLength={40}
              />
              {words.length > MIN_WORDS_PER_PLAYER && (
                <Button circle size="small" onClick={() => removeWord(i)} aria-label="Remove word">×</Button>
              )}
            </Stack>
          ))}
          <Button dashed block onClick={addWord}>+ Add another word</Button>
          <Button type="submit" variant="primary" size="large" block disabled={!canSubmit}>
            Drop {validWordCount || ""} in the bowl
          </Button>
        </Stack>
      </form>
    </Card>
  );
}

function WaitingRoom({ lobby, me }: { lobby: LobbyState; me: Player }) {
  const [startError, setStartError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  function startGame() {
    setStarting(true);
    setStartError(null);
    socket.emit("lobby:startGame", {}, (res) => {
      setStarting(false);
      if (!res.ok) setStartError(res.error);
    });
  }

  const readyCount = lobby.players.filter((p) => p.wordsSubmitted).length;
  const allSubmitted = lobby.players.length > 0 && readyCount === lobby.players.length;
  const canStart = allSubmitted && lobby.players.length >= MIN_PLAYERS_PER_TEAM * 2;

  return (
    <Stack grow gap="large">
      <Stack align="center" gap="2xSmall" className={styles.hero}>
        <span className={styles.check} aria-hidden="true">✓</span>
        <Heading level={2} size="xLarge">You're in the bowl!</Heading>
        <Text size="small" tone="muted">
          {readyCount} of {lobby.players.length} players ready
        </Text>
      </Stack>

      <Card>
        <RowList aria-label="Players">
          {lobby.players.map((p) => (
            <Row
              key={p.id}
              padded={false}
              end={
                <Stack direction="row" gap="small" align="center">
                  {p.isHost && <Badge variant="warning">HOST</Badge>}
                  <Badge variant={p.wordsSubmitted ? "success" : "neutral"}>{p.wordsSubmitted ? "Ready" : "Writing"}</Badge>
                </Stack>
              }
            >
              {p.name}
            </Row>
          ))}
        </RowList>
      </Card>

      <Card>
        <Stack gap="small">
          <Eyebrow marker={false}>What to do each round</Eyebrow>
          <Stack as="ol" gap="small" className={styles.list}>
            {ROUND_RULES.map((rule, i) => (
              <Stack as="li" key={rule.name} direction="row" gap="small" align="start">
                <Badge>{i + 1}</Badge>
                <div>
                  <Text size="small" weight="bold" tone="strong">{rule.name}</Text>
                  <Text size="xSmall" tone="muted">{rule.description}</Text>
                </div>
              </Stack>
            ))}
          </Stack>
        </Stack>
      </Card>

      <Stack gap="small" className={styles.footer}>
        {me.isHost ? (
          <>
            <Button variant="success" size="large" block disabled={!canStart} loading={starting} onClick={startGame}>
              Start Game
            </Button>
            <Text size="small" tone="muted" align="center">
              {startError ??
                (canStart
                  ? "Your phone becomes the game controller — pass it around from here on."
                  : `Need at least ${MIN_PLAYERS_PER_TEAM * 2} players, everyone's words in.`)}
            </Text>
          </>
        ) : (
          <Text size="small" tone="muted" align="center">
            Waiting for the host to start the game. Once it starts, the host's phone becomes the one
            shared controller — everyone else just watches here.
          </Text>
        )}
      </Stack>
    </Stack>
  );
}
