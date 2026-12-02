# Minesweeper to the Rescue

A browser-playable Next.js action-minesweeper game.

Play online: https://mingsit.github.io/minesweeper-game/

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Build

```bash
npm run build
npm start
```

Pushes to `main` deploy the static game to GitHub Pages through `.github/workflows/deploy-pages.yml`.

## Rules

- A random irregular map is generated each game (minimum 30x45 bounding area, width/height ratio 1:1.5-1.6).
- You start on a map boundary with **no mines in any surrounding square**. Move with **WASD** or **arrow keys**. Click a hidden square to mark/unmark a suspected mine (`🚩`).
- Each step reveals your current square. If it has no adjacent mines, the connected safe area opens automatically, including the numbered border, just like classic Minesweeper.
- The message block is labeled **Mission Objective:**. The player is a pale green square (pale yellow when carrying the target), enemies are pale red squares, and the legend shows one **Player** state (called **Player** in both states), **Enemy**, and **Destination**. **Rescue target** is shown in the legend until it is picked up.
- The mission briefing shows solid pointing arrows from **Start → Rescue target → Destination** and waits for **Start Mission**.
- After your first move, the starting square turns pale purple to show where enemies will spawn.
- Rescue the target (`🎯`) before reaching the destination.
- The destination (`🔒` / `🏁`) is on the opposite side of the map. Paths from start to rescue and rescue to destination are generated to be non-straight with a minimum path threshold.
- The first enemy spawns at round 30; after that, one extra enemy (pale red square) spawns at the starting point every 10 rounds. The Enemies stat shows a countdown to the next spawn. Enemies move one step toward you after each player move, cannot overlap, and follow the horizontal/vertical distance rule, preferring squares you have already stepped on when distances are equal.
- Enemies can trigger mines: the enemy and mine are destroyed, any player mark on that mine is cleared, mine numbers are recalculated, and the mine counter decreases. Enemy-stepped unknown squares are crossed (`✕`) to indicate they are safe; crosses from triggered mines are red. Enemy squares show mine numbers only when the player has already stepped on that square.
- **Lose:** step on a mine or get caught by an enemy.
- **Win:** rescue the target and bring them to the destination.
- After a loss, all mines are revealed; choose **View Board** to inspect them before pressing **Restart**. After a win, the result overlay waits until **Restart** is pressed.