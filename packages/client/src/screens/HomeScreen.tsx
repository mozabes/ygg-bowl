import { useState } from "react";
import { Button, Card, Container, Heading, Input, Stack, Tabs, Text } from "@mozabes/ygg-ui";
import { socket } from "../socket";
import styles from "./HomeScreen.module.css";

interface Props {
  onJoined: (code: string, playerId: string) => void;
}

export function HomeScreen({ onJoined }: Props) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function submit() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Enter your name.");
      return;
    }
    setFormError(null);
    setBusy(true);

    if (mode === "create") {
      socket.emit("lobby:create", { name: trimmedName }, (res) => {
        setBusy(false);
        if (res.ok) onJoined(res.code, res.playerId);
        else setFormError(res.error);
      });
    } else {
      const trimmedCode = code.trim().toUpperCase();
      if (!trimmedCode) {
        setBusy(false);
        setFormError("Enter the lobby code.");
        return;
      }
      socket.emit("lobby:join", { code: trimmedCode, name: trimmedName }, (res) => {
        setBusy(false);
        if (res.ok) onJoined(trimmedCode, res.playerId);
        else setFormError(res.error);
      });
    }
  }

  return (
    <Stack grow align="center" justify="center" gap="large" padding="large">
      <Heading level={1} size="4xLarge" align="center" className={styles.title}>Salad Bowl</Heading>
      <Text tone="muted" align="center">Team charades. Team A vs Team B. One phone.</Text>
      <Container size="xSmall" className={styles.column}>
        <Card>
          <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <Stack gap="medium">
              <Tabs
                variant="pill"
                fill
                tabs={[
                  { value: "create", label: "New Game" },
                  { value: "join", label: "Join Game" },
                ]}
                value={mode}
                onChange={(v) => setMode(v as "create" | "join")}
              />
              <Input
                size="large"
                aria-label="Your name"
                placeholder="Your name"
                value={name}
                maxLength={24}
                onChange={(e) => setName(e.target.value)}
              />
              {mode === "join" && (
                <Input
                  size="large"
                  className={styles.code}
                  aria-label="Lobby code"
                  placeholder="CODE"
                  value={code}
                  maxLength={4}
                  autoCapitalize="characters"
                  onChange={(e) => setCode(e.target.value)}
                />
              )}
              {formError && <Text size="small" tone="danger">{formError}</Text>}
              <Button type="submit" variant="primary" size="large" block loading={busy}>
                {mode === "create" ? "Create Lobby" : "Join Lobby"}
              </Button>
            </Stack>
          </form>
        </Card>
      </Container>
    </Stack>
  );
}
