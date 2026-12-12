// Deterministic screenshot mode: ?shot=cover|start|exit|win&seed=N
//
// Each shot is a real render of the game after the built-in solver has
// genuinely walked the maze (collecting fireflies, fetching the key,
// reaching the gate) with a fixed seed — nothing is composited or faked.
// Normal play never touches this module's plans.

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get("shot");
  const seed = Number.parseInt(params.get("seed") || "7", 10);
  const test = params.get("test") === "1";
  return {
    shot: ["cover", "start", "exit", "win"].includes(shot) ? shot : null,
    seed: Number.isFinite(seed) ? seed : 7,
    test,
  };
}

// Walk (by simulating fixed 30fps updates) until a condition holds.
function simulateUntil(game, condition, maxSteps = 30000) {
  let steps = 0;
  while (!condition() && steps < maxSteps) {
    game.update(1 / 30);
    steps++;
  }
  return steps;
}

function exploredFraction(state) {
  return state.explored.size / (state.maze.cols * state.maze.rows);
}

// Visit the nearest untaken fireflies first, like a real player would.
function gatherFireflies(game, state, wanted, exploredCap) {
  let guard = 0;
  while (state.collected < wanted && exploredFraction(state) < exploredCap && guard++ < 8) {
    const playerCell = game.playerCell();
    let nearest = null;
    let nearestDist = Infinity;
    for (const fly of state.items.fireflies) {
      if (fly.taken) continue;
      const path = game.pathTo(fly.cell);
      if (path && path.length < nearestDist) {
        nearestDist = path.length;
        nearest = fly;
      }
    }
    if (!nearest || nearestDist === 0) break;
    void playerCell;
    game.walkTo(nearest.cell);
    const before = state.collected;
    simulateUntil(game, () => state.collected > before || state.screen !== "playing", 4000);
    if (state.screen !== "playing") break;
  }
}

export function setupShot(shot, seed, game) {
  const state = game.state;
  state.shotMode = true;

  if (shot === "start") {
    game.startRun(0, seed);
    state.screen = "title";
    return;
  }

  if (shot === "cover") {
    // Mid-exploration: some fireflies gathered, map about half filled,
    // clock and step counter running, EXIT marked on the minimap.
    game.startRun(0, seed);
    gatherFireflies(game, state, 3, 0.5);
    game.walkTo(state.exitCell);
    simulateUntil(game, () => exploredFraction(state) >= 0.55 || state.screen !== "playing");
    if (state.screen === "win") {
      // Seed solved too fast — restart and stop earlier on the route.
      game.startRun(0, seed);
      game.walkTo(state.exitCell);
      simulateUntil(game, () => exploredFraction(state) >= 0.45);
    }
    state.message = "";
    state.messageT = 0;
    return;
  }

  if (shot === "exit") {
    // Level 2: fetch the golden key, then stop two cells from the gate
    // so the locked-then-opened EXIT and the key in hand are both clear.
    game.startRun(1, seed);
    gatherFireflies(game, state, 3, 0.95);
    if (state.items.key) {
      game.walkTo(state.items.key.cell);
      simulateUntil(game, () => state.hasKey || state.screen !== "playing");
    }
    game.walkTo(state.exitCell);
    simulateUntil(
      game,
      () => (state.autoPath && state.autoPath.length <= 2) || state.screen !== "playing"
    );
    state.message = state.hasKey ? "Golden key in hand — the gate is open!" : "";
    state.messageT = 3;
    return;
  }

  if (shot === "win") {
    // A complete genuine run: gather a few fireflies, then solve to the
    // gate so the win screen shows real time / steps / score.
    game.startRun(0, seed);
    gatherFireflies(game, state, 4, 0.8);
    game.walkTo(state.exitCell);
    simulateUntil(game, () => state.screen === "win" || state.screen !== "playing");
  }
}
