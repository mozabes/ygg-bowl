import type { LobbyState, Player } from "@ygg/shared";
import { ROUND_RULES } from "@ygg/shared";
import { Badge, Button, Card, Container, Heading, Stack, Text } from "@mozabes/ygg-ui";
import { socket } from "../socket";
import { useCountdown } from "../hooks/useCountdown";
import { CardView } from "../components/CardView";
import { TeamScore, TeamScores } from "../components/TeamScore";
import styles from "./GameScreen.module.css";

interface Props {
  lobby: LobbyState;
  me: Player;
  onLeave: () => void;
}

function RuleReminder({ name, description }: { name: string; description: string }) {
  return (
    <div className={styles.rule}>
      <Text as="span" size="small" weight="heavy" tone="accent">{name}</Text>
      <Text size="small" tone="muted" align="center">{description}</Text>
    </div>
  );
}

export function GameScreen({ lobby, me, onLeave }: Props) {
  const remainingMs = useCountdown(lobby.turnEndsAt);
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const isMaster = lobby.masterPlayerId === me.id;
  const currentPlayer = lobby.players.find((p) => p.id === lobby.currentPlayerId) ?? null;
  const currentRule = ROUND_RULES[lobby.currentRound - 1] ?? ROUND_RULES[0];
  const nextRule = ROUND_RULES[lobby.currentRound] ?? null;

  function startTurn() {
    socket.emit("turn:start", {}, () => {});
  }

  function markCorrect() {
    socket.emit("turn:markCorrect");
  }

  function continueRound() {
    socket.emit("round:continue");
  }

  return (
    <Container size="xSmall" className={styles.screen}>
      <Stack grow gap="medium" padding="medium" className={styles.fill}>
        <Card>
          <div className={styles.scoreboard}>
            <TeamScore team="A" value={lobby.scores.A} />
            <Stack align="center" gap="2xSmall">
              <Text size="xSmall" tone="muted">Round {lobby.currentRound}/{lobby.totalRounds}</Text>
              <Badge className={styles.roundBadge}>{currentRule.name}</Badge>
            </Stack>
            <TeamScore team="B" value={lobby.scores.B} />
          </div>
        </Card>

        {lobby.phase === "roundIntro" && currentPlayer && (
          <Stack grow align="center" justify="center" gap="large">
            <span className={`${styles.turnBanner} ${lobby.currentTeam === "A" ? styles.teamA : styles.teamB}`}>
              Team {lobby.currentTeam}'s turn
            </span>
            <Heading level={2} size="xLarge">{currentPlayer.name} is up</Heading>
            <RuleReminder name={currentRule.name} description={currentRule.description} />
            {lobby.currentTeam && lobby.bankedSeconds[lobby.currentTeam] > 0 && (
              <Text size="small" tone="accent">
                +{lobby.bankedSeconds[lobby.currentTeam]}s bonus carried over
              </Text>
            )}
            {isMaster ? (
              <Button variant="primary" size="large" className={styles.bigButton} onClick={startTurn}>
                Start {currentPlayer.id === me.id ? "My" : `${currentPlayer.name}'s`} Turn
              </Button>
            ) : (
              <Text tone="muted" align="center">
                The phone is with {currentPlayer.name} — watch here while you wait.
              </Text>
            )}
            <Text size="small" tone="muted">{lobby.cardsRemainingInBowl} cards left in the bowl</Text>
          </Stack>
        )}

        {lobby.phase === "turnActive" && (
          <Stack grow align="center" justify="center" gap="medium">
            <Text as="div" size="4xLarge" weight="black" numeric tone="strong" className={remainingSeconds <= 10 ? styles.timerLow : undefined}>
              0:{String(remainingSeconds).padStart(2, "0")}
            </Text>
            <Stack direction="row" justify="between" className={styles.fill}>
              <Text size="small" tone="muted" as="span">Team {lobby.currentTeam}</Text>
              <Text size="small" tone="muted" as="span">{lobby.cardsRemainingInBowl} cards left</Text>
            </Stack>

            {isMaster && lobby.currentCard ? (
              <>
                <CardView card={lobby.currentCard} onCorrect={markCorrect} />
                <Button variant="success" size="large" block className={styles.bigButton} onClick={markCorrect}>
                  Got It! ✓
                </Button>
              </>
            ) : (
              <div className={styles.spectatorCard}>
                <Text size="large" tone="muted" align="center">
                  {currentPlayer?.name ?? "Someone"} is guessing for Team {lobby.currentTeam}...
                </Text>
              </div>
            )}
            <Text size="small" tone="muted" className={styles.lastCorrect}>
              {lobby.lastCorrect ? `✓ ${lobby.lastCorrect.text}` : ""}
            </Text>
          </Stack>
        )}

        {lobby.phase === "roundEnd" && (
          <Stack grow justify="center">
            <Card>
              <Stack gap="medium" align="center">
                <Heading level={2} size="xLarge">Round {lobby.currentRound} complete!</Heading>
                <TeamScores a={`+${lobby.roundScores.A}`} b={`+${lobby.roundScores.B}`} />
                {nextRule && <RuleReminder name={`Next up: ${nextRule.name}`} description={nextRule.description} />}
                {isMaster ? (
                  <Button variant="primary" size="large" block className={styles.bigButton} onClick={continueRound}>
                    {lobby.currentRound >= lobby.totalRounds ? "See Final Score" : "Start Next Round"}
                  </Button>
                ) : (
                  <Text tone="muted" align="center">Waiting for the master phone to continue...</Text>
                )}
              </Stack>
            </Card>
          </Stack>
        )}

        {lobby.phase === "gameOver" && (
          <Stack grow align="center" justify="center" gap="large">
            <Heading level={2} size="xLarge" align="center" className={styles.finalTitle}>
              {lobby.scores.A === lobby.scores.B ? (
                "It's a tie!"
              ) : (
                <span className={styles.winner}>Team {lobby.scores.A > lobby.scores.B ? "A" : "B"} wins!</span>
              )}
            </Heading>
            <TeamScores a={lobby.scores.A} b={lobby.scores.B} size="large" />
            <Button variant="primary" size="large" className={styles.bigButton} onClick={onLeave}>
              Back to Home
            </Button>
          </Stack>
        )}
      </Stack>
    </Container>
  );
}
