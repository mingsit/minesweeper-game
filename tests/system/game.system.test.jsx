import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";

function makeState(overrides = {}) {
  const rows = 5;
  const cols = 6;
  const mask = Array.from({ length: rows }, () => Array(cols).fill(true));
  const mines = Array.from({ length: rows }, () => Array(cols).fill(false));
  const numbers = Array.from({ length: rows }, () => Array(cols).fill(0));
  const revealed = Array.from({ length: rows }, () => Array(cols).fill(false));
  revealed[2][0] = true;
  const marks = Array.from({ length: rows }, () => Array(cols).fill(false));
  const crossed = Array.from({ length: rows }, () => Array(cols).fill(false));
  const mineCrossed = Array.from({ length: rows }, () => Array(cols).fill(false));
  return {
    rows, cols, mask, mines, numbers, revealed, marks, crossed, mineCrossed,
    player: { r: 2, c: 0 },
    start: { r: 2, c: 0 },
    destination: { r: 2, c: 5 },
    rescue: { r: 2, c: 3 },
    hasRescue: false,
    enemies: [],
    rounds: 0,
    status: "playing",
    message: "Reach the target, then bring them to the destination. Avoid mines and enemies.",
    mineCount: 0,
    totalPlayable: 30,
    ...overrides,
  };
}

let mockState;

vi.mock("../../lib/game.js", async () => {
  const actual = await vi.importActual("../../lib/game.js");
  return {
    ...actual,
    createGame: vi.fn(() => structuredClone(mockState)),
  };
});

import Game from "../../components/Game.jsx";
import { createGame } from "../../lib/game.js";

function startMission() {
  fireEvent.click(screen.getByText("Start Mission"));
}

describe("Game system tests", () => {
  beforeEach(() => {
    mockState = makeState();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders core UI, stats, legend, and controls", () => {
    render(<Game />);
    expect(screen.getByText("Minesweeper to the Rescue")).toBeInTheDocument();
    expect(screen.getByText("Mission Objective:")).toBeInTheDocument();
    expect(screen.getByText("Mines nearby")).toBeInTheDocument();
    expect(screen.queryByText("Status")).not.toBeInTheDocument();
    expect(screen.queryByText("Map")).not.toBeInTheDocument();
    expect(screen.getByText("Round")).toBeInTheDocument();
    expect(screen.getByText("Target")).toBeInTheDocument();
    expect(screen.getByText("PENDING")).toBeInTheDocument();
    expect(screen.getByText("Enemies")).toBeInTheDocument();
    expect(screen.getByText("Next in 30")).toBeInTheDocument();
    expect(screen.getByText("Mines")).toBeInTheDocument();
    expect(screen.getByText("New Game")).toBeInTheDocument();
    expect(screen.queryByText(/Mines nearby:/)).not.toBeInTheDocument();
    expect(screen.getByText(/arrow keys to move/i)).toBeInTheDocument();
    const panel = document.querySelector(".panel");
    expect(panel.children[0]).toHaveClass("header");
    expect(panel.children[1]).toHaveClass("message");
    expect(panel.children[2]).toHaveClass("top-bar");
    // legend should show one player state plus rescue, enemy, destination
    const legend = document.querySelector(".legend");
    expect(within(legend).getByText("Player")).toBeInTheDocument();
    expect(within(legend).queryByText("Player carrying target")).not.toBeInTheDocument();
    expect(within(legend).getByText("Rescue target")).toBeInTheDocument();
    expect(within(legend).getByText("Enemy")).toBeInTheDocument();
    expect(within(legend).getByText("Destination (locked)")).toBeInTheDocument();
    expect(within(legend).queryByText("Destination (ready)")).not.toBeInTheDocument();
    expect(legend.children).toHaveLength(4);
    expect(legend.querySelector(".legend-swatch.player")).toBeInTheDocument();
    expect(legend.querySelector(".legend-swatch.player-carrying")).toBeNull();
    expect(legend.querySelector(".legend-swatch.enemy")).toBeInTheDocument();
    expect(legend.textContent).not.toContain("🧍");
    expect(legend.textContent).not.toContain("🧑‍🤝‍🧑");
    expect(legend.textContent).not.toContain("🪖");
  });

  it("waits for the Start Mission button instead of auto-dismissing", () => {
    render(<Game />);
    expect(screen.getByText("Mission Briefing")).toBeInTheDocument();
    expect(screen.getByText("Start Mission")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Mission Briefing")).toBeInTheDocument();
    startMission();
    expect(screen.queryByText("Mission Briefing")).not.toBeInTheDocument();
  });

  it("shows solid pointing arrows from start to rescue and rescue to destination", () => {
    render(<Game />);
    const svg = screen.getByLabelText(/mission arrows/i);
    const lines = svg.querySelectorAll("line");
    expect(lines).toHaveLength(2);
    expect(lines[0].getAttribute("marker-end")).toBe("url(#arrow-start-rescue)");
    expect(lines[1].getAttribute("marker-end")).toBe("url(#arrow-rescue-dest)");
    expect(lines[0].getAttribute("stroke-dasharray")).toBeNull();
    expect(lines[1].getAttribute("stroke-dasharray")).toBeNull();
    expect(lines[0].getAttribute("stroke")).toBe("#ffffff");
    expect(lines[1].getAttribute("stroke")).toBe("#ffffff");
    expect(svg.querySelectorAll("marker path[fill='#ffffff']")).toHaveLength(2);
  });

  it("allows movement only after starting the mission", () => {
    render(<Game />);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Mission Briefing")).toBeInTheDocument();
    startMission();
    expect(screen.getByTitle("r2 c0")).toHaveClass("player");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.queryByText(/Mines nearby:/)).not.toBeInTheDocument();
    expect(screen.getByText(/Mission in progress/)).toBeInTheDocument();
    expect(screen.getByText("Next in 29")).toBeInTheDocument();
    const startCell = screen.getByTitle("r2 c0");
    expect(startCell).toHaveClass("spawn");
    expect(startCell).not.toHaveClass("player");
  });

  it("new game resets by calling createGame again", () => {
    render(<Game />);
    startMission();
    const callsBefore = createGame.mock.calls.length;
    fireEvent.click(screen.getByText("New Game"));
    expect(createGame.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(screen.getByText("Mission Briefing")).toBeInTheDocument();
  });

  it("shows player state and removes rescue from legend after rescue", () => {
    mockState = makeState({ hasRescue: true, player: { r: 2, c: 3 }, rescue: { r: 2, c: 3 } });
    mockState.revealed[2][3] = true;
    render(<Game />);
    startMission();
    const legend = document.querySelector(".legend");
    expect(within(legend).getByText("Player")).toBeInTheDocument();
    expect(within(legend).queryByText("Player carrying target")).not.toBeInTheDocument();
    expect(within(legend).queryByText("Rescue target")).not.toBeInTheDocument();
    expect(screen.getByText("RESCUED")).toBeInTheDocument();
    expect(within(legend).getByText("Destination (ready)")).toBeInTheDocument();
    expect(legend.children).toHaveLength(3);
    expect(legend.querySelector(".legend-swatch.player-carrying")).toBeInTheDocument();
    expect(legend.querySelector(".legend-swatch.player")).toBeNull();
    expect(legend.querySelector(".legend-swatch.enemy")).toBeInTheDocument();
  });

  it("clicks a hidden square to mark and unmark a mine", () => {
    render(<Game />);
    startMission();
    const cell = screen.getByTitle("r0 c0");
    expect(cell).toHaveClass("hidden");
    fireEvent.click(cell);
    expect(cell).toHaveClass("marked");
    expect(cell).toHaveTextContent("🚩");
    fireEvent.click(cell);
    expect(cell).toHaveClass("hidden");
    expect(cell).not.toHaveTextContent("🚩");
  });

  it("does not auto-restart and waits for the Restart button", () => {
    mockState = makeState({ status: "won", message: "Target delivered to destination. Mission accomplished!" });
    render(<Game />);
    expect(screen.getByText("Mission Complete")).toBeInTheDocument();
    const restartButton = screen.getByText("Restart");
    expect(restartButton).toBeInTheDocument();

    const callsBefore = createGame.mock.calls.length;
    expect(createGame.mock.calls.length).toBe(callsBefore);

    // Pressing Restart is the only way to start the next game.
    createGame.mockImplementationOnce(() => makeState());
    fireEvent.click(restartButton);

    expect(createGame.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(screen.queryByText("Mission Complete")).not.toBeInTheDocument();
    expect(screen.getByText("Mission Briefing")).toBeInTheDocument();
  });

  it("shows the mine number on the player cell instead of an icon", () => {
    mockState = makeState();
    mockState.numbers[2][0] = 3;
    render(<Game />);
    startMission();
    const cell = screen.getByTitle("r2 c0");
    expect(cell).toHaveClass("player");
    expect(cell).not.toHaveClass("player-carrying");
    expect(cell).toHaveTextContent("3");
    expect(cell).not.toHaveTextContent("🧍");
  });

  it("uses pale yellow for the player carrying target", () => {
    mockState = makeState({ hasRescue: true, player: { r: 2, c: 3 }, rescue: { r: 2, c: 3 } });
    mockState.numbers[2][3] = 2;
    mockState.revealed[2][3] = true;
    render(<Game />);
    startMission();
    const cell = screen.getByTitle("r2 c3");
    expect(cell).toHaveClass("player-carrying");
    expect(cell).not.toHaveClass("player");
    expect(cell).toHaveTextContent("2");
    expect(cell).not.toHaveTextContent("🧑‍🤝‍🧑");
  });

  it("lets the player inspect revealed mines after failure", () => {
    mockState = makeState({ status: "lost", message: "You stepped on a mine. Mission failed." });
    mockState.mines[1][1] = true;
    mockState.revealed[1][1] = true;
    render(<Game />);
    startMission();
    expect(screen.getByText("Mission Failed")).toBeInTheDocument();
    fireEvent.click(screen.getByText("View Board"));
    expect(screen.queryByText("Mission Failed")).not.toBeInTheDocument();
    expect(screen.getByText(/Review the revealed mines/i)).toBeInTheDocument();
    const mineCell = screen.getByTitle("r1 c1");
    expect(mineCell).toHaveClass("mine");
    expect(mineCell).toHaveTextContent("💣");
    const callsBefore = createGame.mock.calls.length;
    fireEvent.click(screen.getByText("Restart"));
    expect(createGame.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(screen.getByText("Mission Briefing")).toBeInTheDocument();
  });

  it("shows enemy mine number only on known squares", () => {
    mockState = makeState({ enemies: [{ r: 1, c: 1 }, { r: 1, c: 2 }] });
    mockState.numbers[1][1] = 4;
    mockState.numbers[1][2] = 2;
    mockState.revealed[1][2] = true;
    render(<Game />);
    startMission();
    const unknownEnemy = screen.getByTitle("r1 c1");
    expect(unknownEnemy).toHaveClass("enemy");
    expect(unknownEnemy).not.toHaveClass("n4");
    expect(unknownEnemy.textContent).toBe("");

    const knownEnemy = screen.getByTitle("r1 c2");
    expect(knownEnemy).toHaveClass("enemy");
    expect(knownEnemy).toHaveClass("n2");
    expect(knownEnemy.textContent).toBe("2");
  });

  it("reveals the connected safe area after moving onto a zero square", () => {
    render(<Game />);
    startMission();
    expect(screen.getByTitle("r0 c0")).toHaveClass("hidden");

    fireEvent.keyDown(window, { key: "ArrowRight" });

    expect(screen.getByTitle("r0 c0")).toHaveClass("revealed");
  });

  it("shows crossed squares as no-mine indicators", () => {
    mockState = makeState();
    mockState.crossed[0][0] = true;
    render(<Game />);
    startMission();
    const cell = screen.getByTitle("r0 c0");
    expect(cell).toHaveClass("crossed");
    expect(cell).toHaveTextContent("✕");
  });
});
