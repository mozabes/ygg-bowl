import type { Team } from "@ygg/shared";
import { Text } from "@mozabes/ygg-ui";
import styles from "./TeamScore.module.css";

/** A team's number in its team colour, with the team name under it. */
export function TeamScore({ team, value, size = "medium" }: { team: Team; value: string | number; size?: "medium" | "large" }) {
  return (
    <div className={`${styles.score} ${team === "A" ? styles.a : styles.b}`}>
      <Text as="span" size={size === "large" ? "3xLarge" : "2xLarge"} weight="black" tone="inherit" numeric className={styles.value}>{value}</Text>
      <Text as="span" size="xSmall" tone="muted" className={styles.label}>Team {team}</Text>
    </div>
  );
}

/** Both teams side by side, spread across the available width. */
export function TeamScores({ a, b, size }: { a: string | number; b: string | number; size?: "medium" | "large" }) {
  return (
    <div className={styles.pair}>
      <TeamScore team="A" value={a} size={size} />
      <TeamScore team="B" value={b} size={size} />
    </div>
  );
}
