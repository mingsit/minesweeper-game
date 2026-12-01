import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createGame, dirFromKey, step, revealAllMines, toggleMark } from "../../lib/game.js";

function makeRng(values) {
  let i = 0;
  return () => {
    const v = values[i % values.length];
    i++;
    return v;
  };
}

function baseState(overrides = {}) {
  const rows = 5;
  const cols = 5;
  const mask = Array.from({ length: rows }, () => Array(cols).fill(true));
  const mines = Array.from({ length: rows }, () => Array(cols).fill(false));
  const numbers = Array.from({ length: rows }, () => Array(cols).fill(0));
  const revealed = Array.from({ length: rows }, () => Array(cols).fill(false));
  revealed[2][0] = true;
  const marks = Array.from({ length: rows }, () => Array(cols).fill(false));
  const crossed = Array.from({ length: rows }, () => Array(cols).fill(false));
  const mineCrossed = Array.from({ length: rows }, () => Array(cols).fill(false));
  const state = {
    rows, cols, mask, mines, numbers, revealed, marks, crossed, mineCrossed,
    player: { r: 2, c: 0 },
    start: { r: 2, c: 0 },
    destination: { r: 2, c: 4 },
    rescue: { r: 2, c: 2 },
    hasRescue: false,
    enemies: [],
    rounds: 0,
    status: "playing",
    message: "Mission in progress.",
    mineCount: 0,
    totalPlayable: 25,
  };
  return { ...state, ...overrides };
}

describe("dirFromKey", () => {
  it("maps arrow keys and WASD", () => {
    expect(dirFromKey("ArrowUp")).toEqual({ dr: -1, dc: 0 });
    expect(dirFromKey("ArrowDown")).toEqual({ dr: 1, dc: 0 });
    expect(dirFromKey("ArrowLeft")).toEqual({ dr: 0, dc: -1 });
    expect(dirFromKey("ArrowRight")).toEqual({ dr: 0, dc: 1 });
    expect(dirFromKey("w")).toEqual({ dr: -1, dc: 0 });
    expect(dirFromKey("A")).toEqual({ dr: 0, dc: -1 });
    expect(dirFromKey("s")).toEqual({ dr: 1, dc: 0 });
    expect(dirFromKey("D")).toEqual({ dr: 0, dc: 1 });
  });

  it("returns null for unknown keys", () => {
    expect(dirFromKey("Enter")).toBeNull();
    expect(dirFromKey("x")).toBeNull();
  });
});

describe("createGame", () => {
  it("creates a game meeting size/ratio and core invariants", () => {
    for (let i = 0; i < 10; i++) {
      const g = createGame();
      expect(g.rows).toBeGreaterThanOrEqual(30);
      expect(g.cols).toBeGreaterThanOrEqual(45);
      const ratio = g.cols / g.rows;
      expect(ratio).toBeGreaterThanOrEqual(1.45);
      expect(ratio).toBeLessThanOrEqual(1.65);
      expect(g.status).toBe("playing");
      expect(g.hasRescue).toBe(false);
      expect(g.enemies).toEqual([]);
      expect(g.rounds).toBe(0);
      expect(g.mask[g.start.r][g.start.c]).toBe(true);
      expect(g.mask[g.destination.r][g.destination.c]).toBe(true);
      expect(g.mask[g.rescue.r][g.rescue.c]).toBe(true);
      expect(g.revealed[g.player.r][g.player.c]).toBe(true);
      expect(g.message).not.toMatch(/Mines nearby:/);
      expect(g.message).toMatch(/Reach the target/);
      expect(g.totalPlayable).toBeGreaterThanOrEqual(g.rows * 45 * 0.55);
      expect(g.numbers[g.start.r][g.start.c]).toBe(0);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = g.start.r + dr;
          const nc = g.start.c + dc;
          if (nr >= 0 && nr < g.rows && nc >= 0 && nc < g.cols && g.mask[nr][nc]) {
            expect(g.mines[nr][nc]).toBe(false);
          }
        }
      }
    }
  });

  it("places start and destination on opposite boundaries", () => {
    for (let i = 0; i < 15; i++) {
      const g = createGame();
      const onLeft = (p) => p.c === 0 || !g.mask[p.r].slice(0, p.c).some(Boolean);
      const onRight = (p) => p.c === g.cols - 1 || !g.mask[p.r].slice(p.c + 1).some(Boolean);
      const onTop = (p) => p.r === 0 || !g.mask.slice(0, p.r).some((row) => row[p.c]);
      const onBottom = (p) => p.r === g.rows - 1 || !g.mask.slice(p.r + 1).some((row) => row[p.c]);
      const startEdge = [onLeft(g.start), onRight(g.start), onTop(g.start), onBottom(g.start)].filter(Boolean).length;
      const destEdge = [onLeft(g.destination), onRight(g.destination), onTop(g.destination), onBottom(g.destination)].filter(Boolean).length;
      expect(startEdge).toBeGreaterThan(0);
      expect(destEdge).toBeGreaterThan(0);
      // opposite side: not the same edge type
      const opposite = (onLeft(g.start) && onRight(g.destination)) || (onRight(g.start) && onLeft(g.destination)) ||
        (onTop(g.start) && onBottom(g.destination)) || (onBottom(g.start) && onTop(g.destination));
      expect(opposite).toBe(true);
    }
  });
});

describe("step", () => {
  it("moves player, increments rounds, and reveals cell", () => {
    const s = baseState();
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.player).toEqual({ r: 2, c: 1 });
    expect(next.rounds).toBe(1);
    expect(next.revealed[2][1]).toBe(true);
    expect(next.message).not.toMatch(/Mines nearby:/);
    expect(next.message).toMatch(/Mission in progress/);
    expect(next.status).toBe("playing");
  });

  it("reveals the connected safe area when stepping on a zero square", () => {
    const s = baseState();
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) s.numbers[r][c] = 1;
    for (const [r, c] of [[1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1]]) {
      s.numbers[r][c] = 0;
    }

    const next = step(s, { dr: 0, dc: 1 });

    // The connected zero area is opened, along with its numbered border.
    expect(next.revealed[1][0]).toBe(true);
    expect(next.revealed[1][1]).toBe(true);
    expect(next.revealed[2][0]).toBe(true);
    expect(next.revealed[2][1]).toBe(true);
    expect(next.revealed[3][0]).toBe(true);
    expect(next.revealed[3][1]).toBe(true);
    expect(next.revealed[0][2]).toBe(true);
    expect(next.revealed[4][2]).toBe(true);

    // Numbered squares beyond the border are not opened.
    expect(next.revealed[0][3]).toBe(false);
    expect(next.revealed[4][3]).toBe(false);
    expect(next.revealed[4][4]).toBe(false);
  });

  it("does not move into void/out of bounds and does not consume round", () => {
    const s = baseState();
    s.mask[2][1] = false;
    const next = step(s, { dr: 0, dc: 1 });
    expect(next).toBe(s);
    const s2 = baseState({ player: { r: 0, c: 0 } });
    const next2 = step(s2, { dr: -1, dc: 0 });
    expect(next2).toBe(s2);
  });

  it("loses when stepping on a mine", () => {
    const s = baseState();
    s.mines[2][1] = true;
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.status).toBe("lost");
    expect(next.message).toMatch(/mine/i);
    expect(next.revealed[2][1]).toBe(true);
  });

  it("picks up rescue target and requires it before winning", () => {
    const s = baseState({ player: { r: 2, c: 1 } });
    s.revealed[2][1] = true;
    const toRescue = step(s, { dr: 0, dc: 1 }); // moves to 2,2 rescue
    expect(toRescue.hasRescue).toBe(true);
    expect(toRescue.status).toBe("playing");
    expect(toRescue.message).toMatch(/rescued/i);

    const s2 = baseState({ player: { r: 2, c: 3 }, hasRescue: false });
    s2.revealed[2][3] = true;
    const atDestNoRescue = step(s2, { dr: 0, dc: 1 }); // to 2,4 destination
    expect(atDestNoRescue.status).toBe("playing");
    expect(atDestNoRescue.message).toMatch(/not rescued/i);

    const s3 = baseState({ player: { r: 2, c: 3 }, hasRescue: true });
    s3.revealed[2][3] = true;
    const win = step(s3, { dr: 0, dc: 1 });
    expect(win.status).toBe("won");
    expect(win.message).toMatch(/Mission accomplished/i);
  });

  it("loses when walking into an enemy", () => {
    const s = baseState({ enemies: [{ r: 2, c: 1 }] });
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.status).toBe("lost");
    expect(next.message).toMatch(/enemy/i);
  });
});

describe("enemies", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("spawns first enemy at round 30, then every 10 rounds", () => {
    const early = baseState({ rounds: 19, player: { r: 2, c: 1 }, start: { r: 2, c: 0 } });
    early.revealed[2][1] = true;
    const earlyNext = step(early, { dr: 0, dc: 1 });
    expect(earlyNext.rounds).toBe(20);
    expect(earlyNext.enemies).toHaveLength(0);

    const s = baseState({ rounds: 29, player: { r: 2, c: 1 }, start: { r: 2, c: 0 } });
    s.revealed[2][1] = true;
    // move right to 2,2 -> round becomes 30, triggers first spawn at start
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.rounds).toBe(30);
    expect(next.enemies.some((e) => e.r === 2 && e.c === 0)).toBe(true);
    expect(next.message).toMatch(/spawned at start/i);
    expect(next.message).toMatch(/Hint: bait enemy to a mine/i);

    const s2 = baseState({ rounds: 39, player: { r: 2, c: 1 }, start: { r: 2, c: 0 } });
    s2.revealed[2][1] = true;
    const next2 = step(s2, { dr: 0, dc: 1 });
    expect(next2.rounds).toBe(40);
    expect(next2.enemies.some((e) => e.r === 2 && e.c === 0)).toBe(true);
  });

  it("moves enemies toward player after player move", () => {
    // Enemy at (0,2), player at (2,2) moves to (2,3) -> enemy should move down toward player
    const s = baseState({
      player: { r: 2, c: 2 },
      enemies: [{ r: 0, c: 2 }],
      rescue: { r: 1, c: 1 },
    });
    s.revealed[2][2] = true;
    const next = step(s, { dr: 0, dc: 1 }); // player to 2,3
    expect(next.enemies).toHaveLength(1);
    // Enemy should be closer to player (2,3) than before
    const e = next.enemies[0];
    const distBefore = Math.abs(0 - 2) + Math.abs(2 - 3); // 3
    const distAfter = Math.abs(e.r - 2) + Math.abs(e.c - 3);
    expect(distAfter).toBeLessThan(distBefore);
  });

  it("enemy triggers mine: enemy and mine destroyed, numbers updated", () => {
    // Enemy at (1,1) will move toward player at (2,1). Mine at (2,1)? No, player moves there.
    // Setup: player at (2,0), enemy at (0,1), mine at (1,1). Player moves to (2,1).
    // Enemy at (0,1) moves toward (2,1) - best step is (1,1) which has a mine.
    const s = baseState({
      player: { r: 2, c: 0 },
      enemies: [{ r: 0, c: 1 }],
      mineCount: 1,
    });
    s.revealed[2][0] = true;
    s.mines[1][1] = true;
    s.marks[1][1] = true; // player marked this mine before the enemy triggered it
    // recompute numbers for clarity
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      if (!s.mines[r][c]) {
        let n = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5 && s.mines[nr][nc]) n++;
        }
        s.numbers[r][c] = n;
      }
    }
    expect(s.numbers[2][1]).toBe(1); // adjacent to mine at 1,1

    const next = step(s, { dr: 0, dc: 1 }); // player moves to 2,1
    expect(next.status).toBe("playing");
    expect(next.mines[1][1]).toBe(false);
    expect(next.marks[1][1]).toBe(false);
    expect(next.crossed[1][1]).toBe(true);
    expect(next.mineCrossed[1][1]).toBe(true);
    expect(next.mineCount).toBe(0);
    expect(next.enemies).toHaveLength(0); // enemy destroyed
    expect(next.numbers[2][1]).toBe(0); // number updated
    expect(next.message).toMatch(/triggered a mine/i);
  });

  it("enemy catches player after moving", () => {
    const s = baseState({
      player: { r: 2, c: 1 },
      enemies: [{ r: 2, c: 3 }],
      rescue: { r: 0, c: 0 },
    });
    s.revealed[2][1] = true;
    // Player moves to (2,2), enemy at (2,3) moves toward (2,2) -> catches
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.status).toBe("lost");
    expect(next.message).toMatch(/Caught/i);
  });

  it("crosses an unknown square after enemy steps on it", () => {
    const s = baseState({
      player: { r: 2, c: 0 },
      enemies: [{ r: 0, c: 1 }],
      rescue: { r: 2, c: 3 },
    });
    s.revealed[2][0] = true;
    s.revealed[1][1] = false;
    s.numbers[2][1] = 1; // keep the stepped square numbered so the area does not flood open
    const next = step(s, { dr: 0, dc: 1 }); // player to 2,1, enemy moves to 1,1
    expect(next.enemies[0]).toEqual({ r: 1, c: 1 });
    expect(next.crossed[1][1]).toBe(true);
  });

  it("prefers horizontal move when horizontal distance is larger", () => {
    const s = baseState({
      player: { r: 2, c: 0 },
      enemies: [{ r: 1, c: 3 }],
      rescue: { r: 0, c: 0 },
      destination: { r: 4, c: 4 },
    });
    s.revealed[2][0] = true;
    // Player moves to (2,1). Enemy at (1,3) to player (2,1): absH=2, absV=1 -> horizontal
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.enemies[0]).toEqual({ r: 1, c: 2 });
  });

  it("prefers vertical move when vertical distance is larger", () => {
    const s = baseState({
      player: { r: 4, c: 2 },
      enemies: [{ r: 1, c: 1 }],
      rescue: { r: 0, c: 0 },
      destination: { r: 4, c: 4 },
    });
    s.revealed[4][2] = true;
    // Player moves to (4,3). Enemy at (1,1) to player (4,3): absH=2, absV=3 -> vertical
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.enemies[0]).toEqual({ r: 2, c: 1 });
  });

  it("on equal distances prefers horizontal when both unknown or both known", () => {
    const s = baseState({
      player: { r: 3, c: 2 },
      enemies: [{ r: 1, c: 1 }],
      rescue: { r: 0, c: 4 },
      destination: { r: 4, c: 4 },
    });
    s.revealed = Array.from({ length: 5 }, () => Array(5).fill(false));
    s.revealed[3][2] = true;
    s.numbers[3][3] = 1; // keep the stepped square numbered so the area does not flood open
    // Player moves to (3,3). Enemy (1,1) to (3,3): absH=2 absV=2 equal, both unknown -> horizontal
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.enemies[0]).toEqual({ r: 1, c: 2 });
  });
});

describe("revealAllMines", () => {
  it("reveals all mine cells", () => {
    const s = baseState();
    s.mines[0][0] = true;
    s.mines[4][4] = true;
    const next = revealAllMines(s);
    expect(next.revealed[0][0]).toBe(true);
    expect(next.revealed[4][4]).toBe(true);
    expect(next.revealed[1][1]).toBe(false);
  });
});

describe("toggleMark", () => {
  it("toggles mark on hidden playable cell and ignores revealed/void cells", () => {
    const s = baseState();
    s.marks = Array.from({ length: 5 }, () => Array(5).fill(false));
    const marked = toggleMark(s, 0, 0);
    expect(marked.marks[0][0]).toBe(true);
    const unmarked = toggleMark(marked, 0, 0);
    expect(unmarked.marks[0][0]).toBe(false);

    // revealed cell cannot be marked
    const revealedTry = toggleMark(s, 2, 0);
    expect(revealedTry).toBe(s);

    // void cell cannot be marked
    s.mask[0][1] = false;
    const voidTry = toggleMark(s, 0, 1);
    expect(voidTry).toBe(s);
  });
});

describe("enemy prioritization", () => {
  it("prioritizes known/revealed square when both directions are equally good for catching player", () => {
    const s = baseState({
      player: { r: 3, c: 2 },
      enemies: [{ r: 1, c: 1 }],
      rescue: { r: 0, c: 4 },
      destination: { r: 4, c: 4 },
    });
    s.revealed = Array.from({ length: 5 }, () => Array(5).fill(false));
    s.revealed[3][2] = true; // player position
    s.revealed[2][1] = true; // known square, tied with (1,2)
    s.numbers[3][3] = 1; // keep the stepped square numbered so the area does not flood open
    // Player moves to (3,3). Enemy at (1,1) has two equally good moves:
    // (2,1) distance 3 and (1,2) distance 3. The known/revealed square wins.
    const next = step(s, { dr: 0, dc: 1 });
    expect(next.enemies[0]).toEqual({ r: 2, c: 1 });
  });
});
