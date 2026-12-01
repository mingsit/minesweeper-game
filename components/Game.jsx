"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createGame, dirFromKey, revealAllMines, step, toggleMark } from "../lib/game";

function cellContent(state, r, c) {
  const { player, destination, rescue, hasRescue, enemies, revealed, mines, numbers, status, marks, crossed, mineCrossed } = state;
  const isPlayer = player.r === r && player.c === c;
  const isEnemy = enemies.some((e) => e.r === r && e.c === c);
  const isDest = destination.r === r && destination.c === c;
  const isRescue = !hasRescue && rescue.r === r && rescue.c === c;
  const isRevealed = revealed[r][c];
  const isMine = mines[r][c];
  const isMarked = marks?.[r]?.[c];
  const isCrossed = !!crossed?.[r]?.[c];
  const isMineCrossed = !!mineCrossed?.[r]?.[c];

  if (status !== "playing" && isMine && isEnemy) return "💥";
  if (status !== "playing" && isMine) return "💣";
  if (isPlayer) return numbers[r][c] > 0 ? String(numbers[r][c]) : "";
  if (isEnemy) return isRevealed && numbers[r][c] > 0 ? String(numbers[r][c]) : "";
  if (isRescue) return "🎯";
  if (isDest) return hasRescue ? "🏁" : "🔒";
  if (isRevealed) return numbers[r][c] > 0 ? String(numbers[r][c]) : "";
  if (isCrossed && !isMine) return "✕";
  if (isMarked) return "🚩";
  return "";
}

function cellClass(state, r, c) {
  const { mask, revealed, mines, player, destination, rescue, start, rounds, hasRescue, enemies, status, crossed, mineCrossed } = state;
  if (!mask[r][c]) return "cell void";
  const classes = ["cell"];
  const isPlayer = player.r === r && player.c === c;
  const isEnemy = enemies.some((e) => e.r === r && e.c === c);
  const isDest = destination.r === r && destination.c === c;
  const isRescue = !hasRescue && rescue.r === r && rescue.c === c;
  const isSpawn = rounds > 0 && start.r === r && start.c === c;
  const isRevealed = revealed[r][c];
  const isMine = mines[r][c];
  const isCrossed = !!crossed?.[r]?.[c];
  const isMineCrossed = !!mineCrossed?.[r]?.[c];

  if (status !== "playing" && isMine) classes.push("mine");
  else if (isPlayer) classes.push(hasRescue ? "player-carrying" : "player");
  else if (isEnemy) classes.push("enemy");
  else if (isRescue) classes.push("rescue");
  else if (isDest) classes.push("dest");
  else if (isSpawn) classes.push("spawn");
  else if (isRevealed) classes.push("revealed");
  else if (isCrossed) classes.push(isMineCrossed ? "crossed crossed-mine" : "crossed");
  else if (state.marks?.[r]?.[c]) classes.push("marked");
  else classes.push("hidden");

  if (!isMine && (isRevealed || isPlayer)) {
    const n = state.numbers[r][c];
    if (n > 0) classes.push(`n${n}`);
  }
  return classes.join(" ");
}

function IntroOverlay({ state, onStart }) {
  const { rows, cols, mask, start, rescue, destination } = state;
  const pad = 8;
  const cw = Math.max(4, Math.floor(720 / cols));
  const ch = Math.max(4, Math.floor(480 / rows));
  const w = cols * cw + pad * 2;
  const h = rows * ch + pad * 2;
  const toX = (c) => pad + c * cw;
  const toY = (r) => pad + r * ch;
  const center = (p) => ({ x: toX(p.c) + cw / 2, y: toY(p.r) + ch / 2 });
  const startPt = center(start);
  const rescuePt = center(rescue);
  const destPt = center(destination);

  return (
    <div className="intro-overlay" role="dialog" aria-label="Mission briefing">
      <div className="intro-card">
        <h2>Mission Briefing</h2>
        <p className="intro-sub">Memorize the key locations, then start moving.</p>
        <svg viewBox={`0 0 ${w} ${h}`} className="intro-svg" aria-label="Map showing start, rescue target, destination, and mission arrows">
          <defs>
            <marker id="arrow-start-rescue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffffff" />
            </marker>
            <marker id="arrow-rescue-dest" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffffff" />
            </marker>
          </defs>
          <rect x="0" y="0" width={w} height={h} fill="#0b1016" rx="8" />
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) =>
              mask[r][c] ? <rect key={`${r}-${c}`} x={toX(c)} y={toY(r)} width={cw} height={ch} fill="#223041" /> : null
            )
          )}
          <rect x={toX(start.c)} y={toY(start.r)} width={cw} height={ch} fill="#2f9e44" />
          <rect x={toX(rescue.c)} y={toY(rescue.r)} width={cw} height={ch} fill="#facc15" />
          <rect x={toX(destination.c)} y={toY(destination.r)} width={cw} height={ch} fill="#4dabf7" />
          <line x1={startPt.x} y1={startPt.y} x2={rescuePt.x} y2={rescuePt.y} stroke="#ffffff" strokeWidth="3" markerEnd="url(#arrow-start-rescue)" />
          <line x1={rescuePt.x} y1={rescuePt.y} x2={destPt.x} y2={destPt.y} stroke="#ffffff" strokeWidth="3" markerEnd="url(#arrow-rescue-dest)" />
          <circle cx={startPt.x} cy={startPt.y} r={Math.max(cw, ch) * 1.8} fill="none" stroke="#2f9e44" strokeWidth="2" />
          <circle cx={rescuePt.x} cy={rescuePt.y} r={Math.max(cw, ch) * 1.8} fill="none" stroke="#facc15" strokeWidth="2" />
          <circle cx={destPt.x} cy={destPt.y} r={Math.max(cw, ch) * 1.8} fill="none" stroke="#4dabf7" strokeWidth="2" />
        </svg>
        <div className="intro-legend">
          <span><i className="dot start" /> Start</span>
          <span><i className="dot rescue" /> Rescue target</span>
          <span><i className="dot dest" /> Destination</span>
        </div>
        <div className="game-over-actions">
          <button onClick={onStart}>Start Mission</button>
        </div>
      </div>
    </div>
  );
}

function GameOverOverlay({ state, onRestart, onInspect }) {
  const won = state.status === "won";
  return (
    <div className="intro-overlay" role="dialog" aria-label="Game over">
      <div className="intro-card game-over-card">
        <h2>{won ? "Mission Complete" : "Mission Failed"}</h2>
        <p className="intro-sub">{state.message}</p>
        <div className="game-over-actions">
          <button onClick={onInspect}>View Board</button>
          <button onClick={onRestart}>Restart</button>
        </div>
      </div>
    </div>
  );
}

export default function Game() {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [showIntro, setShowIntro] = useState(false);
  const [inspectingBoard, setInspectingBoard] = useState(false);

  const newGame = useCallback(() => {
    try {
      setError("");
      setState(createGame());
      setShowIntro(true);
      setInspectingBoard(false);
    } catch (e) {
      setError(e.message || "Failed to create game");
    }
  }, []);

  useEffect(() => {
    newGame();
  }, [newGame]);

  const onKey = useCallback((e) => {
    if (showIntro) return;
    const dir = dirFromKey(e.key);
    if (!dir) return;
    e.preventDefault();
    setState((prev) => {
      if (!prev || prev.status !== "playing") return prev;
      const next = step(prev, dir);
      if (next.status === "lost") return revealAllMines(next);
      return next;
    });
  }, [showIntro]);

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  const legend = useMemo(() => {
    const player = state?.hasRescue
      ? ["player-carrying", "Player"]
      : ["player", "Player"];
    const dest = state?.hasRescue ? ["🏁", "Destination (ready)"] : ["🔒", "Destination (locked)"];
    const items = [player];
    if (!state?.hasRescue) items.push(["🎯", "Rescue target"]);
    items.push(["enemy", "Enemy"], dest);
    return items;
  }, [state?.hasRescue]);

  if (error) {
    return (
      <main className="page">
        <div className="panel">
          <h1>Minesweeper Mission</h1>
          <p className="error">{error}</p>
          <button onClick={newGame}>Retry</button>
        </div>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="page">
        <div className="panel"><p>Generating map...</p></div>
      </main>
    );
  }

  const { rows, cols, status, message, rounds, hasRescue, enemies, mineCount } = state;
  const minesNearby = state.numbers[state.player.r][state.player.c];
  const nextEnemyIn = rounds < 30 ? 30 - rounds : (10 - (rounds % 10) || 10);

  return (
    <main className="page">
      {showIntro && <IntroOverlay state={state} onStart={() => setShowIntro(false)} />}
      {state.status !== "playing" && !inspectingBoard && (
        <GameOverOverlay
          state={state}
          onRestart={newGame}
          onInspect={() => setInspectingBoard(true)}
        />
      )}
      <div className="panel">
        <div className="header">
          <div className="brand">
            <h1>Minesweeper to the Rescue</h1>
            <p className="sub">Rescue the target, avoid mines and enemies, reach extraction.</p>
          </div>
          <button onClick={newGame}>New Game</button>
        </div>

        <div className={`message ${status}`}>
          <span className="message-label">Mission Objective:</span> {message}
        </div>

        <div className="top-bar">
          <div className="stats">
            <div className="stat"><span className="label">Mines nearby</span><span className="value">{minesNearby}</span></div>
            <div className="stat"><span className="label">Round</span><span className="value">{rounds}</span></div>
            <div className="stat"><span className="label">Target</span><span className="value">{hasRescue ? "RESCUED" : "PENDING"}</span></div>
            <div className="stat">
              <span className="label">Enemies</span>
              <span className="value">{enemies.length}</span>
              <span className="hint">Next in {nextEnemyIn}</span>
            </div>
            <div className="stat"><span className="label">Mines</span><span className="value">{mineCount}</span></div>
          </div>
        </div>

        {state.status !== "playing" && inspectingBoard && (
          <div className="review-bar">
            <span>Review the revealed mines, then restart when ready.</span>
            <button onClick={newGame}>Restart</button>
          </div>
        )}

        <div className="board-wrap">
          <div
            className="board"
            style={{ gridTemplateColumns: `repeat(${cols}, var(--cell))`, gridTemplateRows: `repeat(${rows}, var(--cell))` }}
            role="grid"
            aria-label="Minesweeper action map"
          >
            {Array.from({ length: rows }).map((_, r) =>
              Array.from({ length: cols }).map((__, c) => (
                <div
                  key={`${r}-${c}`}
                  className={cellClass(state, r, c)}
                  title={`r${r} c${c}`}
                  onClick={() => setState((prev) => (prev ? toggleMark(prev, r, c) : prev))}
                >
                  <span className="cell-text">{cellContent(state, r, c)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="legend">
          {legend.map(([icon, text]) => (
            <span key={text} className="legend-item">
              {["player", "player-carrying", "enemy"].includes(icon)
                ? <span className={`legend-swatch ${icon}`} aria-hidden="true" />
                : <span className="legend-icon" aria-hidden="true">{icon}</span>}
              {text}
            </span>
          ))}
        </div>
        <p className="controls">Controls: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrow keys to move. Click a hidden square to mark/unmark a mine. Enemies move after you. Every 10 rounds, a new enemy spawns at start.</p>
      </div>
    </main>
  );
}
