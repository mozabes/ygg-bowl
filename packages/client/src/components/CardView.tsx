import { useEffect, useRef, useState } from "react";
import type { Card } from "@ygg/shared";
import { Text } from "@mozabes/ygg-ui";
import styles from "./CardView.module.css";

const SWIPE_THRESHOLD = 110;

interface Props {
  card: Card;
  onCorrect: () => void;
}

export function CardView({ card, onCorrect }: Props) {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);
  const pointerId = useRef<number | null>(null);

  useEffect(() => {
    setDragX(0);
  }, [card.id]);

  function onPointerDown(e: React.PointerEvent) {
    pointerId.current = e.pointerId;
    startX.current = e.clientX;
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (pointerId.current !== e.pointerId) return;
    const dx = e.clientX - startX.current;
    setDragX(Math.max(dx, -40));
  }

  function onPointerUp(e: React.PointerEvent) {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    setDragging(false);
    if (dragX > SWIPE_THRESHOLD) {
      onCorrect();
    } else {
      setDragX(0);
    }
  }

  const rotation = dragX / 20;
  const revealOpacity = Math.min(Math.max(dragX / SWIPE_THRESHOLD, 0), 1);

  return (
    <div className={styles.stage}>
      <div
        className={styles.card}
        style={{
          transform: `translateX(${dragX}px) rotate(${rotation}deg)`,
          transition: dragging ? "none" : "transform 0.25s ease",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <Text as="span" size="xSmall" weight="bold" tone="accent" className={styles.category}>{card.category}</Text>
        <Text as="span" size="2xLarge" weight="heavy" tone="strong" align="center" className={styles.text}>{card.text}</Text>
        <Text as="span" size="xSmall" tone="muted" align="center" className={styles.hint}>Swipe right or tap Got It!</Text>
        <div className={styles.correctBadge} style={{ opacity: revealOpacity }}>
          GOT IT!
        </div>
      </div>
    </div>
  );
}
