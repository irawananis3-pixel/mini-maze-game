// Firefly Lantern Maze — game state, simulation and wiring.
//
// You are the lantern keeper of a night garden: walk the bamboo-hedge
// maze, gather fireflies and lamp oil to keep your light alive, dodge
// the guardian bats, fetch the golden key on deeper levels, and reach
// the EXIT gate. The minimap fills in only where you have explored.

import { LEVELS, TUNING } from "./config.js";
import { makeRng, shuffleInPlace } from "./rng.js";
import {
  generateMaze, findPath, farthestCell, deadEnds,
  tileSolid, cellToTile, tileToCell, cellIndex,
} from "./maze.js";
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";
import { renderGame, computeLayout, pxToTile, VIEW_W, VIEW_H } from "./render.js";
import { parseShotParams, setupShot } from "./shots.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext("2d");
const input = new Input(canvas);
const sound = new SoundBank();

const state = {
  screen: "title",
  levelIndex: 0,
  level: LEVELS[0],
  maze: null,
  seed: 7,
  startCell: { x: 0, y: 0 },
  exitCell: { x: 0, y: 0 },
  player: { x: 1.5, y: 1.5, dirX: 1, dirY: 0, moving: false, walkPhase: 0, invuln: 0 },
  bats: [],
  items: { fireflies: [], oils: [], key: null },
  explored: new Set(),
  autoPath: [],
  hoverCell: null,
  time: 0,
  steps: 0,
  score: 0,
  light: 100,
  collected: 0,
  hasKey: false,
  stars: 0,
  message: "",
  messageT: 0,
  particles: [],
  buttons: [],
  muted: false,
  shotMode: false,
  lastCell: null,
  safePos: { x: 1.5, y: 1.5 },
  safeTimer: 0,
  gateWarnT: 0,
  ambientT: 0,
};

let layout = null;
let rng = makeRng(7);

function showMessage(text) {
  state.message = text;
  state.messageT = 2.6;
}

function burst(tileX, tileY, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 2.2;
    state.particles.push({
      x: tileX, y: tileY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      life: 0.55 + Math.random() * 0.5,
      maxLife: 1.0,
      color,
    });
  }
}

// Pick spread-out treasure cells: far enough from the start, not on top
// of each other, preferring dead ends where the garden hides things.
function pickCells(candidates, count, dist, minDist, taken) {
  const picked = [];
  for (const cell of candidates) {
    if (picked.length >= count) break;
    if (dist[cellIndex(state.maze, cell.x, cell.y)] < minDist) continue;
    const key = `${cell.x},${cell.y}`;
    if (taken.has(key)) continue;
    if (picked.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 3)) continue;
    picked.push(cell);
    taken.add(key);
  }
  return picked;
}

function startRun(levelIndex, seed) {
  state.levelIndex = levelIndex;
  state.level = LEVELS[levelIndex];
  state.seed = seed;
  rng = makeRng(seed * 2654435761 + levelIndex * 97 + 11);
  const level = state.level;
  state.maze = generateMaze(level.cols, level.rows, rng);
  state.startCell = { x: 0, y: level.rows - 1 };
  const far = farthestCell(state.maze, state.startCell);
  state.exitCell = far.cell;
  const dist = far.dist;
  const maxDist = far.distance;

  const taken = new Set([
    `${state.startCell.x},${state.startCell.y}`,
    `${state.exitCell.x},${state.exitCell.y}`,
  ]);
  const ends = deadEnds(state.maze, rng);
  const allCells = [];
  for (let y = 0; y < level.rows; y++)
    for (let x = 0; x < level.cols; x++) allCells.push({ x, y });
  shuffleInPlace(rng, allCells);
  const candidates = [...ends, ...allCells];

  // The golden key hides in a far dead end, away from the gate.
  state.items.key = null;
  if (level.needsKey) {
    let keyCell = null;
    let bestScore = -1;
    for (const cell of ends) {
      const key = `${cell.x},${cell.y}`;
      if (taken.has(key)) continue;
      const dStart = dist[cellIndex(state.maze, cell.x, cell.y)];
      const dExit = Math.abs(cell.x - state.exitCell.x) + Math.abs(cell.y - state.exitCell.y);
      if (dStart < maxDist * 0.45) continue;
      const score = dStart + dExit * 1.5;
      if (score > bestScore) { bestScore = score; keyCell = cell; }
    }
    if (!keyCell) keyCell = pickCells(candidates, 1, dist, Math.floor(maxDist * 0.4), taken)[0];
    if (keyCell) {
      taken.add(`${keyCell.x},${keyCell.y}`);
      state.items.key = { cell: keyCell, taken: false };
    }
  }

  state.items.fireflies = pickCells(candidates, level.fireflies, dist, 4, taken)
    .map((cell, i) => ({ cell, taken: false, phase: i * 1.37 }));
  state.items.oils = pickCells(candidates, level.oils, dist, 6, taken)
    .map((cell) => ({ cell, taken: false }));

  // Guardian bats roost far from the entrance.
  const batCells = pickCells(allCells, level.bats, dist, Math.floor(maxDist * 0.55), new Set(taken));
  state.bats = batCells.map((cell, i) => {
    const pos = cellToTile(cell);
    return { x: pos.x, y: pos.y, path: [], flap: i * 2.1, cell };
  });

  const start = cellToTile(state.startCell);
  state.player = {
    x: start.x, y: start.y, dirX: 1, dirY: 0,
    moving: false, walkPhase: 0, invuln: 0,
  };
  state.safePos = { x: start.x, y: start.y };
  state.safeTimer = 0;
  state.explored = new Set();
  state.autoPath = [];
  state.time = 0;
  state.steps = 0;
  state.score = 0;
  state.light = 100;
  state.collected = 0;
  state.hasKey = false;
  state.stars = 0;
  state.message = "";
  state.messageT = 0;
  state.particles = [];
  state.lastCell = { ...state.startCell };
  state.gateWarnT = 0;
  state.screen = "playing";
  layout = computeLayout(state.maze);
  markExplored();
  refreshButtons();
}

function playerCell() {
  const cell = tileToCell(state.player.x, state.player.y);
  cell.x = Math.min(state.maze.cols - 1, cell.x);
  cell.y = Math.min(state.maze.rows - 1, cell.y);
  return cell;
}

function markExplored() {
  const cell = playerCell();
  const r = TUNING.exploreRadius;
  for (let y = cell.y - r; y <= cell.y + r; y++) {
    for (let x = cell.x - r; x <= cell.x + r; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      state.explored.add(cellIndex(state.maze, x, y));
    }
  }
}

function pathTo(cell) {
  return findPath(state.maze, playerCell(), cell);
}

function walkTo(cell) {
  const path = pathTo(cell);
  if (path) state.autoPath = path;
  return path;
}

// Circle-vs-hedge collision, resolved one axis at a time so the keeper
// slides along walls instead of sticking to them.
function collides(x, y) {
  const r = TUNING.playerRadius;
  const minTx = Math.floor(x - r);
  const maxTx = Math.floor(x + r);
  const minTy = Math.floor(y - r);
  const maxTy = Math.floor(y + r);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (!tileSolid(state.maze, tx, ty)) continue;
      const nearestX = Math.max(tx, Math.min(x, tx + 1));
      const nearestY = Math.max(ty, Math.min(y, ty + 1));
      const dx = x - nearestX;
      const dy = y - nearestY;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

function movePlayer(dt) {
  const p = state.player;
  if (p.bumpT > 0) p.bumpT -= dt; // wall-bump feedback cooldown
  let vx = 0;
  let vy = 0;
  let speed = TUNING.walkSpeed;
  const manual = state.shotMode ? { x: 0, y: 0 } : input.moveVector();

  if (manual.x !== 0 || manual.y !== 0) {
    state.autoPath = [];
    vx = manual.x;
    vy = manual.y;
    if (input.sprinting) {
      speed = TUNING.sprintSpeed;
      state.light -= dt * 1.6; // running burns oil faster
    }
  } else if (state.autoPath.length > 0) {
    const target = cellToTile(state.autoPath[0]);
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) {
      state.autoPath.shift();
    } else {
      vx = dx / dist;
      vy = dy / dist;
    }
  }

  p.moving = vx !== 0 || vy !== 0;
  if (!p.moving) return;
  p.dirX = vx;
  p.dirY = vy;
  p.walkPhase += dt * (speed > TUNING.walkSpeed ? 13 : 10);
  const beforeX = p.x;
  const beforeY = p.y;
  const nextX = p.x + vx * speed * dt;
  if (!collides(nextX, p.y)) p.x = nextX;
  const nextY = p.y + vy * speed * dt;
  if (!collides(p.x, nextY)) p.y = nextY;
  if (p.x === beforeX && p.y === beforeY && (manual.x !== 0 || manual.y !== 0)) {
    // Corner assist: turning a fraction early used to snag on the hedge
    // corner. Nudge toward the nearest corridor centre line (cell
    // centres sit at 1.5, 3.5, ...) and retry, so she slips round.
    const step = speed * dt * 0.9;
    if (vx !== 0 && vy === 0) {
      const targetY = Math.round((p.y - 1.5) / 2) * 2 + 1.5;
      const dy = Math.max(-step, Math.min(step, targetY - p.y));
      if (Math.abs(targetY - p.y) > 0.02 && !collides(p.x, p.y + dy)) {
        p.y += dy;
        if (!collides(nextX, p.y)) p.x = nextX;
      }
    } else if (vy !== 0 && vx === 0) {
      const targetX = Math.round((p.x - 1.5) / 2) * 2 + 1.5;
      const dx = Math.max(-step, Math.min(step, targetX - p.x));
      if (Math.abs(targetX - p.x) > 0.02 && !collides(p.x + dx, p.y)) {
        p.x += dx;
        if (!collides(p.x, nextY)) p.y = nextY;
      }
    }
  }
  if (p.x === beforeX && p.y === beforeY) {
    // Pressed flat against a hedge: no walk cycle, no footsteps — but
    // a small leaf burst (throttled) so the bump is felt, not silent.
    if ((manual.x !== 0 || manual.y !== 0) && !(p.bumpT > 0)) {
      burst(p.x + vx * 0.38, p.y + vy * 0.38, "#8fd694", 6);
      p.bumpT = 0.35;
    }
    p.moving = false;
    return;
  }
  sound.step(speed > TUNING.walkSpeed);

  const cell = playerCell();
  if (cell.x !== state.lastCell.x || cell.y !== state.lastCell.y) {
    state.lastCell = cell;
    state.steps += 1;
    state.score -= TUNING.stepScoreCost; // wrong turns are not free
    markExplored();
  }
}

function checkPickups() {
  const p = state.player;
  const near = (cell) => {
    const c = cellToTile(cell);
    return Math.hypot(p.x - c.x, p.y - c.y) < 0.85;
  };
  for (const fly of state.items.fireflies) {
    if (fly.taken || !near(fly.cell)) continue;
    fly.taken = true;
    state.collected += 1;
    state.light = Math.min(100, state.light + TUNING.fireflyLight);
    state.score += TUNING.fireflyScore;
    const c = cellToTile(fly.cell);
    burst(c.x, c.y, "#ffe98a", 16);
    sound.firefly();
    showMessage(`Firefly gathered! ${state.collected} / ${state.items.fireflies.length}`);
  }
  for (const oil of state.items.oils) {
    if (oil.taken || !near(oil.cell)) continue;
    oil.taken = true;
    state.light = Math.min(100, state.light + TUNING.oilLight);
    state.score += TUNING.oilScore;
    const c = cellToTile(oil.cell);
    burst(c.x, c.y, "#7bdff2", 12);
    sound.oil();
    showMessage("Lamp oil! Your lantern burns brighter.");
  }
  const key = state.items.key;
  if (key && !key.taken && near(key.cell)) {
    key.taken = true;
    state.hasKey = true;
    state.score += TUNING.keyScore;
    const c = cellToTile(key.cell);
    burst(c.x, c.y, "#ffcf4d", 22);
    sound.key();
    showMessage("Golden key found — the EXIT gate is open!");
  }
}

function checkExit() {
  const gate = cellToTile(state.exitCell);
  const dist = Math.hypot(state.player.x - gate.x, state.player.y - gate.y);
  if (dist > 0.8) return;
  if (state.level.needsKey && !state.hasKey) {
    if (state.gateWarnT <= 0) {
      showMessage("Locked! Find the golden key first.");
      sound.gateLocked();
      state.gateWarnT = 2.2;
    }
    return;
  }
  const timeBonus = Math.max(0, Math.round((state.level.parTime * 1.6 - state.time) * 5));
  state.score += TUNING.winBaseScore + timeBonus + Math.round(state.light * 4);
  state.stars = state.time <= state.level.parTime ? 3
    : state.time <= state.level.parTime * 1.7 ? 2 : 1;
  state.screen = "win";
  burst(gate.x, gate.y, "#ffd166", 42);
  sound.win();
  refreshButtons();
}

function updateBats(dt) {
  const p = state.player;
  for (const bat of state.bats) {
    if (!bat.path || bat.path.length === 0) {
      // Patrol: pick a random cell a few corridors away and glide there.
      const from = tileToCell(bat.x, bat.y);
      for (let attempt = 0; attempt < 12; attempt++) {
        const target = {
          x: Math.floor(rng() * state.maze.cols),
          y: Math.floor(rng() * state.maze.rows),
        };
        const path = findPath(state.maze, from, target);
        if (path && path.length >= 4 && path.length <= 14) {
          bat.path = path;
          break;
        }
      }
      if (!bat.path || bat.path.length === 0) continue;
    }
    const target = cellToTile(bat.path[0]);
    const dx = target.x - bat.x;
    const dy = target.y - bat.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.1) {
      bat.path.shift();
    } else {
      bat.x += (dx / dist) * TUNING.batSpeed * dt;
      bat.y += (dy / dist) * TUNING.batSpeed * dt;
    }

    const playerDist = Math.hypot(p.x - bat.x, p.y - bat.y);
    if (playerDist < 4.2 && !state.shotMode) sound.batNear();
    if (playerDist < TUNING.batCatchDist && p.invuln <= 0 && !state.shotMode) {
      // Caught! The bat blows at your lantern and chases you back to
      // the last safe corner — time and light are the price.
      state.time += TUNING.batTimePenalty;
      state.light -= TUNING.batLightPenalty;
      p.x = state.safePos.x;
      p.y = state.safePos.y;
      p.invuln = 2.5;
      state.autoPath = [];
      state.lastCell = playerCell();
      markExplored();
      burst(p.x, p.y, "#ef476f", 20);
      sound.batCatch();
      showMessage(`A guardian bat caught you! +${TUNING.batTimePenalty}s, lantern dimmed.`);
    }
  }
}

function update(dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy -= dt * 1.4;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
  if (state.messageT > 0) state.messageT -= dt;
  if (state.screen !== "playing") return;

  state.time += dt;
  state.light -= state.level.lanternDrain * dt;
  if (state.player.invuln > 0) state.player.invuln -= dt;
  if (state.gateWarnT > 0) state.gateWarnT -= dt;

  movePlayer(dt);
  checkPickups();
  updateBats(dt);
  checkExit();
  if (state.screen !== "playing") return;

  // Remember a safe corner every few seconds, away from bats.
  state.safeTimer += dt;
  if (state.safeTimer > 3.5) {
    state.safeTimer = 0;
    const batNear = state.bats.some(
      (bat) => Math.hypot(bat.x - state.player.x, bat.y - state.player.y) < 5
    );
    if (!batNear) state.safePos = { x: state.player.x, y: state.player.y };
  }

  // Ambient fireflies drift around the lantern light.
  state.ambientT -= dt;
  if (state.ambientT <= 0) {
    state.ambientT = 0.4;
    state.particles.push({
      x: state.player.x + (Math.random() - 0.5) * 7,
      y: state.player.y + (Math.random() - 0.5) * 7,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -0.25 - Math.random() * 0.3,
      life: 1.6, maxLife: 1.6, color: "#ffe98a",
    });
  }

  if (state.light <= 0) {
    state.light = 0;
    state.screen = "lose";
    sound.lose();
    refreshButtons();
  }
}

function refreshButtons() {
  const buttons = [];
  if (state.screen === "title") {
    LEVELS.forEach((level, i) => {
      buttons.push({
        id: `level-${i}`,
        x: 464 - 260, y: 312 + i * 76, w: 520, h: 62,
        label: `Level ${i + 1} — ${level.name}`,
        sub: `${level.cols}×${level.rows} garden · ${level.bats} bat${level.bats > 1 ? "s" : ""}` +
          (level.needsKey ? " · locked gate, find the key" : " · open gate"),
        primary: i === 0,
      });
    });
  } else if (state.screen === "paused") {
    const labels = [["resume", "Resume"], ["restart", "Restart level"], ["title", "Title screen"]];
    labels.forEach(([id, label], i) => {
      buttons.push({ id, x: 464 - 170, y: 356 + i * 68, w: 340, h: 56, label, primary: i === 0 });
    });
  } else if (state.screen === "win") {
    const next = (state.levelIndex + 1) % LEVELS.length;
    const labels = [
      ["next", "Next garden", LEVELS[next].name],
      ["restart", "Play again", null],
      ["title", "Title", null],
    ];
    labels.forEach(([id, label, sub], i) => {
      buttons.push({ id, x: 194 + i * 184, y: 562, w: 172, h: 56, label, sub, primary: i === 0 });
    });
  } else if (state.screen === "lose") {
    const labels = [["restart", "Try again"], ["title", "Title screen"]];
    labels.forEach(([id, label], i) => {
      buttons.push({ id, x: 464 - 232 + i * 240, y: 472, w: 224, h: 58, label, primary: i === 0 });
    });
  }
  state.buttons = buttons;
}

function freshSeed() {
  return Math.floor(Math.random() * 1_000_000) + 1;
}

function activateButton(id) {
  sound.ensureStarted();
  sound.click();
  if (id.startsWith("level-")) {
    startRun(Number(id.slice(6)), freshSeed());
  } else if (id === "resume") {
    state.screen = "playing";
    refreshButtons();
  } else if (id === "restart") {
    startRun(state.levelIndex, freshSeed());
  } else if (id === "next") {
    startRun((state.levelIndex + 1) % LEVELS.length, freshSeed());
  } else if (id === "title") {
    startRun(state.levelIndex, state.seed);
    state.screen = "title";
    refreshButtons();
  }
}

function handleInput() {
  if (input.anyInteraction) sound.ensureStarted();

  if (input.wasPressed("m")) {
    state.muted = sound.toggleMute();
    showMessage(state.muted ? "Sound off" : "Sound on");
  }
  if (state.screen === "playing" && input.wasPressed("p", "escape")) {
    state.screen = "paused";
    refreshButtons();
  } else if (state.screen === "paused" && input.wasPressed("p", "escape")) {
    state.screen = "playing";
    refreshButtons();
  }
  if (input.wasPressed("r") && state.screen !== "title") {
    startRun(state.levelIndex, freshSeed());
  }
  if (state.screen === "title") {
    if (input.wasPressed("1")) startRun(0, freshSeed());
    if (input.wasPressed("2")) startRun(1, freshSeed());
    if (input.wasPressed("3")) startRun(2, freshSeed());
    if (input.wasPressed("enter", " ")) startRun(0, freshSeed());
  } else if (state.screen === "win" && input.wasPressed("enter", " ")) {
    activateButton("next");
  } else if (state.screen === "lose" && input.wasPressed("enter", " ")) {
    activateButton("restart");
  }

  // Hover highlight over the board.
  state.hoverCell = null;
  if (input.pointer.inside && layout) {
    const tile = pxToTile(layout, input.pointer.x, input.pointer.y);
    const cell = tileToCell(tile.x, tile.y);
    if (cell.x >= 0 && cell.y >= 0 && cell.x < state.maze.cols && cell.y < state.maze.rows &&
        tile.x >= 0 && tile.y >= 0) {
      state.hoverCell = cell;
    }
  }

  for (const click of input.clicks) {
    const button = state.buttons.find(
      (b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h
    );
    if (button) {
      activateButton(button.id);
      continue;
    }
    if (state.screen === "playing" && layout) {
      const tile = pxToTile(layout, click.x, click.y);
      const cell = tileToCell(tile.x, tile.y);
      if (cell.x >= 0 && cell.y >= 0 && cell.x < state.maze.cols && cell.y < state.maze.rows) {
        walkTo(cell); // click-to-walk along the shortest path
      }
    }
  }
}

// Boot: a seeded garden behind the title screen.
startRun(0, 7);
state.screen = "title";
refreshButtons();

const params = parseShotParams(window.location.search);
if (params.shot) {
  setupShot(params.shot, params.seed, { state, startRun, walkTo, pathTo, playerCell, update });
  refreshButtons();
  document.body.dataset.shotResult = JSON.stringify({
    shot: params.shot, seed: params.seed, screen: state.screen,
    time: Math.round(state.time), steps: state.steps,
    collected: state.collected, hasKey: state.hasKey,
    exploredPct: Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100),
  });
}

// Headless self-test (?test=1): the solver plays level 1 and level 2
// (key first) to a genuine win and reports into the DOM for the harness.
if (params.test) {
  const results = [];
  for (const levelIndex of [0, 1, 2]) {
    state.shotMode = true;
    startRun(levelIndex, 7);
    if (state.items.key) {
      walkTo(state.items.key.cell);
      let guard = 0;
      while (!state.hasKey && state.screen === "playing" && guard++ < 30000) update(1 / 30);
    }
    walkTo(state.exitCell);
    let guard = 0;
    while (state.screen === "playing" && guard++ < 30000) update(1 / 30);
    results.push({
      level: levelIndex + 1,
      screen: state.screen,
      time: Math.round(state.time * 10) / 10,
      steps: state.steps,
      score: Math.floor(state.score),
      explored: state.explored.size,
      cells: state.maze.cols * state.maze.rows,
    });
  }
  state.shotMode = false;
  document.body.dataset.testResult = JSON.stringify(results);
  document.title = "TEST " + JSON.stringify(results);
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  handleInput();
  update(dt);
  renderGame(ctx, state, layout, input.pointer, timestamp / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
