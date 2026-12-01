export const DIRS = [
  { dr: -1, dc: 0, key: "up" },
  { dr: 1, dc: 0, key: "down" },
  { dr: 0, dc: -1, key: "left" },
  { dr: 0, dc: 1, key: "right" },
];

const KEY_TO_DIR = {
  ArrowUp: { dr: -1, dc: 0 },
  ArrowDown: { dr: 1, dc: 0 },
  ArrowLeft: { dr: 0, dc: -1 },
  ArrowRight: { dr: 0, dc: 1 },
  w: { dr: -1, dc: 0 },
  W: { dr: -1, dc: 0 },
  s: { dr: 1, dc: 0 },
  S: { dr: 1, dc: 0 },
  a: { dr: 0, dc: -1 },
  A: { dr: 0, dc: -1 },
  d: { dr: 0, dc: 1 },
  D: { dr: 0, dc: 1 },
};

export function dirFromKey(key) {
  return KEY_TO_DIR[key] || null;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function inBounds(rows, cols, r, c) {
  return r >= 0 && r < rows && c >= 0 && c < cols;
}

function key(r, c) {
  return `${r},${c}`;
}

function manhattan(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

// Generate an irregular playable mask inside a rows x cols rectangle.
function generateShape(rows, cols) {
  const mask = Array.from({ length: rows }, () => Array(cols).fill(false));
  const cx = (rows - 1) / 2;
  const cy = (cols - 1) / 2;
  // Base ellipse with noisy radius to create irregular shape.
  const angles = 12;
  const radii = [];
  for (let i = 0; i < angles; i++) radii.push(0.72 + Math.random() * 0.28);
  function radiusAt(angle) {
    const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pos = (a / (Math.PI * 2)) * angles;
    const i0 = Math.floor(pos) % angles;
    const i1 = (i0 + 1) % angles;
    const t = pos - Math.floor(pos);
    return radii[i0] * (1 - t) + radii[i1] * t;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nr = (r - cx) / (rows / 2);
      const nc = (c - cy) / (cols / 2);
      const dist = Math.sqrt(nr * nr + nc * nc);
      const ang = Math.atan2(nr, nc);
      const limit = radiusAt(ang);
      if (dist <= limit) mask[r][c] = true;
    }
  }
  // Smooth with cellular-automata passes to make edges organic but connected.
  for (let pass = 0; pass < 3; pass++) {
    const next = mask.map((row) => row.slice());
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            if (mask[r + dr][c + dc]) count++;
          }
        }
        if (mask[r][c]) next[r][c] = count >= 3;
        else next[r][c] = count >= 6;
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) mask[r][c] = next[r][c];
  }
  // Keep largest connected component.
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
  let best = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!mask[r][c] || seen[r][c]) continue;
      const comp = [];
      const q = [{ r, c }];
      seen[r][c] = true;
      for (let qi = 0; qi < q.length; qi++) {
        const cur = q[qi];
        comp.push(cur);
        for (const d of DIRS) {
          const nr = cur.r + d.dr;
          const nc = cur.c + d.dc;
          if (!inBounds(rows, cols, nr, nc) || seen[nr][nc] || !mask[nr][nc]) continue;
          seen[nr][nc] = true;
          q.push({ r: nr, c: nc });
        }
      }
      if (comp.length > best.length) best = comp;
    }
  }
  const out = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (const p of best) out[p.r][p.c] = true;
  return out;
}

function playableCells(mask) {
  const cells = [];
  for (let r = 0; r < mask.length; r++) {
    for (let c = 0; c < mask[0].length; c++) {
      if (mask[r][c]) cells.push({ r, c });
    }
  }
  return cells;
}

function boundaryCells(mask, side) {
  // side: 'left'|'right'|'top'|'bottom' - cells on playable boundary closest to that edge
  const rows = mask.length;
  const cols = mask[0].length;
  const cells = [];
  if (side === "left") {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (mask[r][c]) { cells.push({ r, c }); break; }
      }
    }
  } else if (side === "right") {
    for (let r = 0; r < rows; r++) {
      for (let c = cols - 1; c >= 0; c--) {
        if (mask[r][c]) { cells.push({ r, c }); break; }
      }
    }
  } else if (side === "top") {
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (mask[r][c]) { cells.push({ r, c }); break; }
      }
    }
  } else {
    for (let c = 0; c < cols; c++) {
      for (let r = rows - 1; r >= 0; r--) {
        if (mask[r][c]) { cells.push({ r, c }); break; }
      }
    }
  }
  return cells;
}

function bfsPath(mask, start, goal, blockedSet) {
  const rows = mask.length;
  const cols = mask[0].length;
  const prev = Array.from({ length: rows }, () => Array(cols).fill(null));
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
  const q = [start];
  seen[start.r][start.c] = true;
  prev[start.r][start.c] = { r: -1, c: -1 };
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi];
    if (cur.r === goal.r && cur.c === goal.c) break;
    for (const d of DIRS) {
      const nr = cur.r + d.dr;
      const nc = cur.c + d.dc;
      if (!inBounds(rows, cols, nr, nc) || seen[nr][nc] || !mask[nr][nc]) continue;
      if (blockedSet && blockedSet.has(key(nr, nc))) continue;
      seen[nr][nc] = true;
      prev[nr][nc] = { r: cur.r, c: cur.c };
      q.push({ r: nr, c: nc });
    }
  }
  if (!seen[goal.r][goal.c]) return null;
  const path = [];
  let cur = { r: goal.r, c: goal.c };
  while (!(cur.r === -1 && cur.c === -1)) {
    path.push({ r: cur.r, c: cur.c });
    cur = prev[cur.r][cur.c];
  }
  path.reverse();
  return path;
}

function isStraightPath(path) {
  if (!path || path.length < 2) return true;
  const dr = path[1].r - path[0].r;
  const dc = path[1].c - path[0].c;
  for (let i = 2; i < path.length; i++) {
    if (path[i].r - path[i - 1].r !== dr || path[i].c - path[i - 1].c !== dc) return false;
  }
  return true;
}

function pathTurnCount(path) {
  if (!path || path.length < 3) return 0;
  let turns = 0;
  for (let i = 2; i < path.length; i++) {
    const dr1 = path[i - 1].r - path[i - 2].r;
    const dc1 = path[i - 1].c - path[i - 2].c;
    const dr2 = path[i].r - path[i - 1].r;
    const dc2 = path[i].c - path[i - 1].c;
    if (dr1 !== dr2 || dc1 !== dc2) turns++;
  }
  return turns;
}

function countMines(mines, rows, cols, r, c) {
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(rows, cols, nr, nc) && mines[nr][nc]) n++;
    }
  }
  return n;
}

function pickStartDest(mask) {
  const horizontal = Math.random() < 0.5;
  let startSide, destSide;
  if (horizontal) {
    startSide = Math.random() < 0.5 ? "left" : "right";
    destSide = startSide === "left" ? "right" : "left";
  } else {
    startSide = Math.random() < 0.5 ? "top" : "bottom";
    destSide = startSide === "top" ? "bottom" : "top";
  }
  const starts = boundaryCells(mask, startSide);
  const dests = boundaryCells(mask, destSide);
  if (!starts.length || !dests.length) return null;
  return {
    start: starts[randInt(0, starts.length - 1)],
    destination: dests[randInt(0, dests.length - 1)],
    startSide,
    destSide,
  };
}

function placeMines(mask, forbidden, density) {
  const rows = mask.length;
  const cols = mask[0].length;
  const mines = Array.from({ length: rows }, () => Array(cols).fill(false));
  const candidates = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!mask[r][c]) continue;
      if (forbidden.has(key(r, c))) continue;
      candidates.push({ r, c });
    }
  }
  shuffle(candidates);
  const mineCount = Math.max(1, Math.floor(candidates.length * density));
  for (let i = 0; i < mineCount && i < candidates.length; i++) {
    mines[candidates[i].r][candidates[i].c] = true;
  }
  return { mines, mineCount };
}

function validatePath(path, minLen, minTurns) {
  if (!path) return false;
  if (path.length - 1 < minLen) return false;
  if (isStraightPath(path)) return false;
  if (pathTurnCount(path) < minTurns) return false;
  return true;
}

export function createGame() {
  for (let attempt = 0; attempt < 200; attempt++) {
    const height = randInt(30, 36);
    const ratio = 1.5 + Math.random() * 0.1;
    const width = Math.max(45, Math.round(height * ratio));
    const mask = generateShape(height, width);
    const cells = playableCells(mask);
    if (cells.length < height * 45 * 0.55) continue;

    const sd = pickStartDest(mask);
    if (!sd) continue;
    const { start, destination } = sd;
    if (manhattan(start, destination) < Math.floor((width + height) * 0.45)) continue;

    // Pick rescue point: reachable from start and to destination, not too close, not straight paths.
    const rescueCandidates = shuffle(cells.filter((p) => {
      if (p.r === start.r && p.c === start.c) return false;
      if (p.r === destination.r && p.c === destination.c) return false;
      const ds = manhattan(p, start);
      const dd = manhattan(p, destination);
      const total = manhattan(start, destination);
      return ds >= Math.floor(total * 0.25) && dd >= Math.floor(total * 0.25);
    }));

    let chosen = null;
    let chosenPath1 = null;
    let chosenPath2 = null;
    const minLeg = Math.max(12, Math.floor(Math.min(width, height) * 0.45));
    for (let i = 0; i < Math.min(rescueCandidates.length, 250); i++) {
      const rescue = rescueCandidates[i];
      const p1 = bfsPath(mask, start, rescue, null);
      const p2 = bfsPath(mask, rescue, destination, null);
      if (validatePath(p1, minLeg, 2) && validatePath(p2, minLeg, 2)) {
        chosen = rescue;
        chosenPath1 = p1;
        chosenPath2 = p2;
        break;
      }
    }
    if (!chosen) continue;

    // Place mines, but guarantee a safe path start->rescue->destination.
    const safe = new Set();
    for (const p of chosenPath1) safe.add(key(p.r, p.c));
    for (const p of chosenPath2) safe.add(key(p.r, p.c));
    // Requirement: the start position must not have any surrounding mines.
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = start.r + dr;
        const nc = start.c + dc;
        if (inBounds(height, width, nr, nc) && mask[nr][nc]) safe.add(key(nr, nc));
      }
    }

    const density = 0.16 + Math.random() * 0.04; // 16-20%
    const { mines, mineCount } = placeMines(mask, safe, density);

    // Verify paths still exist avoiding mines (they should because of safe set).
    const mineSet = new Set();
    for (let r = 0; r < height; r++) for (let c = 0; c < width; c++) if (mines[r][c]) mineSet.add(key(r, c));
    const p1m = bfsPath(mask, start, chosen, mineSet);
    const p2m = bfsPath(mask, chosen, destination, mineSet);
    if (!p1m || !p2m) continue;

    const revealed = Array.from({ length: height }, () => Array(width).fill(false));
    const numbers = Array.from({ length: height }, () => Array(width).fill(0));
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        if (mask[r][c] && !mines[r][c]) numbers[r][c] = countMines(mines, height, width, r, c);
      }
    }
    // Defensive check: never accept a map where the start has adjacent mines.
    if (numbers[start.r][start.c] !== 0) continue;

    revealed[start.r][start.c] = true;
    const marks = Array.from({ length: height }, () => Array(width).fill(false));
    const crossed = Array.from({ length: height }, () => Array(width).fill(false));
    const mineCrossed = Array.from({ length: height }, () => Array(width).fill(false));

    return {
      rows: height,
      cols: width,
      mask,
      mines,
      numbers,
      revealed,
      marks,
      crossed,
      mineCrossed,
      player: { r: start.r, c: start.c },
      start: { ...start },
      destination: { ...destination },
      rescue: { ...chosen },
      hasRescue: false,
      enemies: [],
      rounds: 0,
      status: "playing", // playing | won | lost
      message: "Reach the target, then bring them to the destination. Avoid mines and enemies.",
      mineCount,
      totalPlayable: cells.length,
    };
  }
  throw new Error("Failed to generate a valid map. Please try again.");
}

function cloneState(state) {
  return {
    ...state,
    mask: state.mask,
    mines: state.mines.map((row) => row.slice()),
    numbers: state.numbers.map((row) => row.slice()),
    revealed: state.revealed.map((row) => row.slice()),
    marks: (state.marks || Array.from({ length: state.rows }, () => Array(state.cols).fill(false))).map((row) => row.slice()),
    crossed: (state.crossed || Array.from({ length: state.rows }, () => Array(state.cols).fill(false))).map((row) => row.slice()),
    mineCrossed: (state.mineCrossed || Array.from({ length: state.rows }, () => Array(state.cols).fill(false))).map((row) => row.slice()),
    player: { ...state.player },
    start: { ...state.start },
    destination: { ...state.destination },
    rescue: { ...state.rescue },
    enemies: state.enemies.map((e) => ({ ...e })),
  };
}

function pickEnemyMove(state, enemy, occupied) {
  const absH = Math.abs(state.player.c - enemy.c);
  const absV = Math.abs(state.player.r - enemy.r);
  let best = null;
  let bestScore = -Infinity;

  for (const d of DIRS) {
    const nr = enemy.r + d.dr;
    const nc = enemy.c + d.dc;
    if (!inBounds(state.rows, state.cols, nr, nc) || !state.mask[nr][nc]) continue;
    if (occupied.has(key(nr, nc))) continue;

    const isHoriz = d.dc !== 0;
    const towardH = state.player.c !== enemy.c && Math.sign(d.dc) === Math.sign(state.player.c - enemy.c);
    const towardV = state.player.r !== enemy.r && Math.sign(d.dr) === Math.sign(state.player.r - enemy.r);
    const toward = isHoriz ? towardH : towardV;
    const known = !!state.revealed[nr][nc] || !!state.crossed?.[nr]?.[nc];

    let score;
    if (absH > absV) {
      const axisScore = isHoriz && towardH ? 2 : 0;
      score = axisScore * 100 + (toward ? 10 : 0) + (known ? 1 : 0);
    } else if (absV > absH) {
      const axisScore = !isHoriz && towardV ? 2 : 0;
      score = axisScore * 100 + (toward ? 10 : 0) + (known ? 1 : 0);
    } else {
      const preferred = (isHoriz && towardH) || (!isHoriz && towardV);
      const axisScore = preferred ? 2 : 0;
      score = axisScore * 100 + (known ? 10 : 0) + (isHoriz ? 1 : 0);
    }

    if (score > bestScore) {
      bestScore = score;
      best = { r: nr, c: nc };
    }
  }
  return best;
}

function spawnEnemy(state) {
  const { rows, cols, mask, player, start } = state;
  const occupied = new Set(state.enemies.map((e) => key(e.r, e.c)));
  occupied.add(key(player.r, player.c));

  // Always spawn at starting point to catch the player; fallback to nearest playable cell.
  const candidates = [{ r: start.r, c: start.c }];
  for (let dist = 1; dist <= Math.max(rows, cols); dist++) {
    for (let dr = -dist; dr <= dist; dr++) {
      for (let dc = -dist; dc <= dist; dc++) {
        if (Math.abs(dr) + Math.abs(dc) !== dist) continue;
        const nr = start.r + dr;
        const nc = start.c + dc;
        if (inBounds(rows, cols, nr, nc) && mask[nr][nc]) candidates.push({ r: nr, c: nc });
      }
    }
    const available = candidates.filter((c) => !occupied.has(key(c.r, c.c)));
    if (available.length) return available[0];
  }
  return null;
}

function recomputeNumbersAround(state, r, c) {
  const { rows, cols, mask, mines, numbers } = state;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(rows, cols, nr, nc) || !mask[nr][nc]) continue;
      if (mines[nr][nc]) {
        numbers[nr][nc] = 0;
      } else {
        numbers[nr][nc] = countMines(mines, rows, cols, nr, nc);
      }
    }
  }
}

// Classic minesweeper flood fill: open the stepped square, and if it has no
// adjacent mines, keep opening connected safe squares and their numbered border.
function revealSafeArea(state, r, c) {
  const queue = [{ r, c }];
  const seen = new Set();

  while (queue.length) {
    const cur = queue.pop();
    if (!inBounds(state.rows, state.cols, cur.r, cur.c)) continue;
    if (!state.mask[cur.r][cur.c] || state.mines[cur.r][cur.c]) continue;
    const k = key(cur.r, cur.c);
    if (seen.has(k)) continue;
    seen.add(k);

    state.revealed[cur.r][cur.c] = true;
    if (state.marks) state.marks[cur.r][cur.c] = false;
    if (state.numbers[cur.r][cur.c] !== 0) continue;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = cur.r + dr;
        const nc = cur.c + dc;
        if (!inBounds(state.rows, state.cols, nr, nc) || !state.mask[nr][nc]) continue;
        if (!seen.has(key(nr, nc))) queue.push({ r: nr, c: nc });
      }
    }
  }
}

function moveEnemies(state) {
  if (!state.enemies.length) return { enemies: state.enemies, caught: false, minesTriggered: 0 };
  const occupied = new Set(state.enemies.map((e) => key(e.r, e.c)));
  const enemies = state.enemies.map((e) => ({ ...e }));
  const survivors = [];
  let caught = false;
  let minesTriggered = 0;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    occupied.delete(key(e.r, e.c));
    const best = pickEnemyMove(state, e, occupied);
    if (best) {
      e.r = best.r;
      e.c = best.c;
    }

    // Enemy triggers mine: destroy both enemy and mine, clear any player mark, update numbers.
    if (state.mines[e.r][e.c]) {
      state.mines[e.r][e.c] = false;
      if (state.marks) state.marks[e.r][e.c] = false;
      if (state.crossed) state.crossed[e.r][e.c] = true;
      if (state.mineCrossed) state.mineCrossed[e.r][e.c] = true;
      state.mineCount = Math.max(0, state.mineCount - 1);
      recomputeNumbersAround(state, e.r, e.c);
      minesTriggered++;
      // enemy destroyed - do not add to survivors, do not occupy
      continue;
    }

    // Enemy stepped on an unknown square: cross it to indicate no mine.
    if (!state.revealed[e.r][e.c] && state.crossed) {
      state.crossed[e.r][e.c] = true;
      if (state.marks) state.marks[e.r][e.c] = false;
    }

    occupied.add(key(e.r, e.c));
    survivors.push(e);
    if (e.r === state.player.r && e.c === state.player.c) caught = true;
  }

  return { enemies: survivors, caught, minesTriggered };
}

export function step(state, dir) {
  if (state.status !== "playing") return state;
  const nr = state.player.r + dir.dr;
  const nc = state.player.c + dir.dc;
  if (!inBounds(state.rows, state.cols, nr, nc) || !state.mask[nr][nc]) return state;

  const next = cloneState(state);
  next.rounds = state.rounds + 1;
  next.player = { r: nr, c: nc };

  // Mine check
  if (next.mines[nr][nc]) {
    next.revealed[nr][nc] = true;
    next.status = "lost";
    next.message = "You stepped on a mine. Mission failed.";
    return next;
  }

  // Enemy collision check (player walked into enemy)
  if (next.enemies.some((e) => e.r === nr && e.c === nc)) {
    next.revealed[nr][nc] = true;
    next.status = "lost";
    next.message = "You ran into an enemy. Mission failed.";
    return next;
  }

  next.revealed[nr][nc] = true;
  revealSafeArea(next, nr, nc);
  next.message = "Mission in progress. Stay clear of mines and enemies.";

  // Rescue pickup
  if (!next.hasRescue && nr === next.rescue.r && nc === next.rescue.c) {
    next.hasRescue = true;
    next.message = "Target rescued! Head to the destination.";
  }

  // Destination check
  if (nr === next.destination.r && nc === next.destination.c) {
    if (next.hasRescue) {
      next.status = "won";
      next.message = "Target delivered to destination. Mission accomplished!";
      return next;
    } else {
      next.message = "Destination reached, but target not rescued yet.";
    }
  }

  // Enemy movement after player move
  const moved = moveEnemies(next);
  next.enemies = moved.enemies;
  if (moved.minesTriggered > 0) {
    const triggerMsg = moved.minesTriggered === 1
      ? "An enemy triggered a mine and was destroyed."
      : `${moved.minesTriggered} enemies triggered mines and were destroyed.`;
    next.message = triggerMsg;
    if (!next.hasRescue && nr === next.rescue.r && nc === next.rescue.c) {
      next.message = `Target rescued! ${triggerMsg} Head to the destination.`;
    }
    if (nr === next.destination.r && nc === next.destination.c && !next.hasRescue) {
      next.message = `Destination reached, but target not rescued yet. ${triggerMsg}`;
    }
  }
  if (moved.caught) {
    next.status = "lost";
    next.message = "Caught by an enemy. Mission failed.";
    return next;
  }

  // First enemy spawns at round 30, then every 10 rounds.
  if (next.rounds >= 30 && next.rounds % 10 === 0) {
    const spawned = spawnEnemy(next);
    if (spawned) {
      next.enemies.push(spawned);
      next.message += " Enemy reinforcement spawned at start! Hint: bait enemy to a mine.";
      if (spawned.r === next.player.r && spawned.c === next.player.c) {
        next.status = "lost";
        next.message = "An enemy spawned on your position. Mission failed.";
      }
    }
  }

  return next;
}

export function revealAllMines(state) {
  const next = cloneState(state);
  for (let r = 0; r < next.rows; r++) {
    for (let c = 0; c < next.cols; c++) {
      if (next.mines[r][c]) next.revealed[r][c] = true;
    }
  }
  return next;
}


export function toggleMark(state, r, c) {
  if (state.status !== "playing") return state;
  if (!inBounds(state.rows, state.cols, r, c) || !state.mask[r][c]) return state;
  if (state.revealed[r][c]) return state;
  if (state.crossed?.[r]?.[c]) return state;
  const next = cloneState(state);
  next.marks[r][c] = !next.marks[r][c];
  return next;
}