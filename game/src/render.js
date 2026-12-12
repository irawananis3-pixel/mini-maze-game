// All drawing: the night garden, bamboo hedges, lantern glow, the
// fog-of-war minimap, HUD panel and the title / pause / win / lose screens.

import { COLORS } from "./config.js";
import { tileSolid, cellIndex } from "./maze.js";
import { cellHash } from "./rng.js";

export const VIEW_W = 1280;
export const VIEW_H = 800;
const PANEL_X = 928;

export function computeLayout(maze) {
  const tileCols = maze.cols * 2 + 1;
  const tileRows = maze.rows * 2 + 1;
  const tile = Math.min(872 / tileCols, 736 / tileRows);
  const boardW = tile * tileCols;
  const boardH = tile * tileRows;
  return {
    tile,
    boardX: (PANEL_X - boardW) / 2,
    boardY: (VIEW_H - boardH) / 2 + 8,
    boardW,
    boardH,
    panelX: PANEL_X,
  };
}

export function tileToPx(layout, tx, ty) {
  return { x: layout.boardX + tx * layout.tile, y: layout.boardY + ty * layout.tile };
}

export function pxToTile(layout, px, py) {
  return {
    x: (px - layout.boardX) / layout.tile,
    y: (py - layout.boardY) / layout.tile,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function drawNightSky(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.nightTop);
  grad.addColorStop(1, COLORS.nightBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars, fixed positions from a hash so they never shimmer randomly.
  ctx.fillStyle = "rgba(220,232,255,0.8)";
  for (let i = 0; i < 90; i++) {
    const x = cellHash(i, 7, 1) * VIEW_W;
    const y = cellHash(i, 13, 2) * 300;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.7 + i * 1.7));
    ctx.globalAlpha = tw * 0.75;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Crescent moon over the panel.
  ctx.fillStyle = "#f4f1de";
  ctx.beginPath();
  ctx.arc(1218, 58, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.nightTop;
  ctx.beginPath();
  ctx.arc(1204, 48, 22, 0, Math.PI * 2);
  ctx.fill();
}

function drawFloorAndHedges(ctx, state, layout) {
  const { maze } = state;
  const tile = layout.tile;
  // Garden bed under the whole board.
  ctx.fillStyle = "#0e1a30";
  roundRect(ctx, layout.boardX - 14, layout.boardY - 14, layout.boardW + 28, layout.boardH + 28, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.bambooDark;
  ctx.lineWidth = 3;
  ctx.stroke();

  const tileCols = maze.cols * 2 + 1;
  const tileRows = maze.rows * 2 + 1;
  for (let ty = 0; ty < tileRows; ty++) {
    for (let tx = 0; tx < tileCols; tx++) {
      const px = layout.boardX + tx * tile;
      const py = layout.boardY + ty * tile;
      if (!tileSolid(maze, tx, ty)) {
        const checker = (tx + ty) % 2 === 0;
        // Corridor floor lifted well clear of the hedge greens so the
        // walkable route reads at a glance, even in a small thumbnail.
        ctx.fillStyle = checker ? "#2b4066" : "#334a73";
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        // Stepping stones scattered on the path.
        const h = cellHash(tx, ty, 5);
        if (h > 0.62) {
          ctx.fillStyle = "#4a6396";
          ctx.beginPath();
          ctx.ellipse(
            px + tile * (0.3 + h * 0.4),
            py + tile * (0.35 + cellHash(ty, tx, 6) * 0.3),
            tile * 0.2, tile * 0.13, h * 3, 0, Math.PI * 2
          );
          ctx.fill();
        }
      }
    }
  }
  // Hedges drawn second so their leafy edges overlap the path a little.
  for (let ty = 0; ty < tileRows; ty++) {
    for (let tx = 0; tx < tileCols; tx++) {
      if (!tileSolid(maze, tx, ty)) continue;
      const px = layout.boardX + tx * tile;
      const py = layout.boardY + ty * tile;
      const h = cellHash(tx, ty, 9);
      ctx.fillStyle = h > 0.66 ? COLORS.hedgeMid : COLORS.hedgeDark;
      roundRect(ctx, px - 0.5, py - 0.5, tile + 1, tile + 1, Math.min(7, tile * 0.3));
      ctx.fill();
      // Pale leaf-rim on every hedge tile: outlines each wall block so
      // maze structure stays crisp against the brighter corridor floor.
      ctx.strokeStyle = "rgba(140,230,165,0.38)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = COLORS.hedgeLight;
      ctx.globalAlpha = 0.5 + h * 0.4;
      for (let leaf = 0; leaf < 3; leaf++) {
        const lx = px + tile * (0.22 + cellHash(tx * 3 + leaf, ty, 11) * 0.56);
        const ly = py + tile * (0.22 + cellHash(tx, ty * 3 + leaf, 12) * 0.56);
        ctx.beginPath();
        ctx.arc(lx, ly, Math.max(1.6, tile * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Bamboo post at every hedge corner.
      if (tx % 2 === 0 && ty % 2 === 0) {
        ctx.fillStyle = COLORS.bamboo;
        ctx.beginPath();
        ctx.arc(px + tile / 2, py + tile / 2, Math.max(2, tile * 0.13), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COLORS.bambooDark;
        ctx.beginPath();
        ctx.arc(px + tile / 2, py + tile / 2, Math.max(1, tile * 0.055), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawExitGate(ctx, state, layout, now) {
  const tile = layout.tile;
  const cx = layout.boardX + (state.exitCell.x * 2 + 1.5) * tile;
  const cy = layout.boardY + (state.exitCell.y * 2 + 1.5) * tile;
  const pulse = 0.75 + 0.25 * Math.sin(now * 2.6);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, tile * 2.4);
  glow.addColorStop(0, `rgba(255,209,102,${0.55 * pulse})`);
  glow.addColorStop(1, "rgba(255,209,102,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - tile * 2.4, cy - tile * 2.4, tile * 4.8, tile * 4.8);

  const w = tile * 1.7;
  const h = tile * 2.0;
  // Two bamboo pillars and a golden lintel.
  ctx.fillStyle = COLORS.bamboo;
  ctx.fillRect(cx - w / 2, cy - h / 2, tile * 0.22, h);
  ctx.fillRect(cx + w / 2 - tile * 0.22, cy - h / 2, tile * 0.22, h);
  ctx.fillStyle = COLORS.gold;
  roundRect(ctx, cx - w / 2 - tile * 0.14, cy - h / 2 - tile * 0.16, w + tile * 0.28, tile * 0.34, 5);
  ctx.fill();
  // Warm doorway.
  const door = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
  door.addColorStop(0, "#fff3b0");
  door.addColorStop(1, "#f59e0b");
  ctx.fillStyle = door;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(cx - w / 2 + tile * 0.22, cy - h / 2 + tile * 0.2, w - tile * 0.44, h - tile * 0.2);
  ctx.globalAlpha = 1;
  if (state.level.needsKey && !state.hasKey) {
    // Padlock on the gate until the golden key is found.
    ctx.strokeStyle = "#7c4a03";
    ctx.lineWidth = Math.max(2, tile * 0.09);
    ctx.beginPath();
    ctx.arc(cx, cy - tile * 0.08, tile * 0.2, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#b45309";
    roundRect(ctx, cx - tile * 0.26, cy - tile * 0.08, tile * 0.52, tile * 0.44, 4);
    ctx.fill();
    ctx.fillStyle = "#451a03";
    ctx.beginPath();
    ctx.arc(cx, cy + tile * 0.12, tile * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  // EXIT sign — readable at every level size.
  ctx.font = `700 ${Math.max(11, tile * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = "EXIT";
  const labelW = ctx.measureText(label).width + 14;
  ctx.fillStyle = "rgba(69,26,3,0.88)";
  roundRect(ctx, cx - labelW / 2, cy - h / 2 - tile * 0.78, labelW, Math.max(17, tile * 0.72), 6);
  ctx.fill();
  ctx.fillStyle = COLORS.goldBright;
  ctx.fillText(label, cx, cy - h / 2 - tile * 0.42);
}

function drawItems(ctx, state, layout, now) {
  const tile = layout.tile;
  const centre = (cell) => ({
    x: layout.boardX + (cell.x * 2 + 1.5) * tile,
    y: layout.boardY + (cell.y * 2 + 1.5) * tile,
  });

  // Start marker: a woven mat where the lantern keeper entered.
  const start = centre(state.startCell);
  ctx.strokeStyle = "rgba(155,176,216,0.75)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(start.x, start.y, tile * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const fly of state.items.fireflies) {
    if (fly.taken) continue;
    const p = centre(fly.cell);
    const bobX = Math.sin(now * 2.1 + fly.phase) * tile * 0.22;
    const bobY = Math.cos(now * 2.7 + fly.phase * 1.3) * tile * 0.18;
    // Higher blink floor + bigger core/glow: an uncollected firefly
    // never fades to invisible, yet stays dimmer than the EXIT gate.
    const blink = 0.78 + 0.22 * Math.sin(now * 3.4 + fly.phase * 2);
    const glow = ctx.createRadialGradient(p.x + bobX, p.y + bobY, 1, p.x + bobX, p.y + bobY, tile * 1.05);
    glow.addColorStop(0, `rgba(255,233,138,${0.8 * blink})`);
    glow.addColorStop(1, "rgba(255,233,138,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(p.x + bobX - tile * 1.1, p.y + bobY - tile * 1.1, tile * 2.2, tile * 2.2);
    ctx.fillStyle = COLORS.firefly;
    ctx.beginPath();
    ctx.arc(p.x + bobX, p.y + bobY, Math.max(3.4, tile * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fffbe8";
    ctx.beginPath();
    ctx.arc(p.x + bobX, p.y + bobY, Math.max(1.6, tile * 0.07), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(p.x + bobX - tile * 0.12, p.y + bobY - tile * 0.1, tile * 0.13, tile * 0.06, -0.6, 0, Math.PI * 2);
    ctx.ellipse(p.x + bobX + tile * 0.12, p.y + bobY - tile * 0.1, tile * 0.13, tile * 0.06, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const oil of state.items.oils) {
    if (oil.taken) continue;
    const p = centre(oil.cell);
    ctx.fillStyle = "rgba(123,223,242,0.25)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, tile * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.oil;
    roundRect(ctx, p.x - tile * 0.17, p.y - tile * 0.1, tile * 0.34, tile * 0.42, 4);
    ctx.fill();
    ctx.fillStyle = "#e0f7ff";
    ctx.fillRect(p.x - tile * 0.07, p.y - tile * 0.26, tile * 0.14, tile * 0.17);
    ctx.fillStyle = "#0b3b4d";
    ctx.font = `700 ${Math.max(8, tile * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("oil", p.x, p.y + tile * 0.12);
  }

  const key = state.items.key;
  if (key && !key.taken) {
    const p = centre(key.cell);
    const bob = Math.sin(now * 2.4) * tile * 0.08;
    const glow = ctx.createRadialGradient(p.x, p.y + bob, 1, p.x, p.y + bob, tile * 1.15);
    glow.addColorStop(0, "rgba(255,207,77,0.8)");
    glow.addColorStop(1, "rgba(255,207,77,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - tile * 1.2, p.y + bob - tile * 1.2, tile * 2.4, tile * 2.4);
    ctx.strokeStyle = COLORS.keyGold;
    ctx.lineWidth = Math.max(2.5, tile * 0.13);
    ctx.beginPath();
    ctx.arc(p.x - tile * 0.2, p.y + bob, tile * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - tile * 0.02, p.y + bob);
    ctx.lineTo(p.x + tile * 0.42, p.y + bob);
    ctx.moveTo(p.x + tile * 0.3, p.y + bob);
    ctx.lineTo(p.x + tile * 0.3, p.y + bob + tile * 0.2);
    ctx.moveTo(p.x + tile * 0.44, p.y + bob);
    ctx.lineTo(p.x + tile * 0.44, p.y + bob + tile * 0.26);
    ctx.stroke();
  }
}

function drawBat(ctx, bat, layout, now) {
  const tile = layout.tile;
  const x = layout.boardX + bat.x * tile;
  const y = layout.boardY + bat.y * tile + Math.sin(now * 5 + bat.flap) * tile * 0.06;
  const wing = Math.sin(now * 13 + bat.flap) * tile * 0.34;
  ctx.fillStyle = "rgba(20,16,48,0.92)";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + side * tile * 0.55, y - tile * 0.34 - wing, x + side * tile * 0.95, y - wing * 0.4);
    ctx.quadraticCurveTo(x + side * tile * 0.62, y + tile * 0.14, x + side * tile * 0.4, y + tile * 0.05);
    ctx.quadraticCurveTo(x + side * tile * 0.2, y + tile * 0.26, x, y + tile * 0.16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(x, y, tile * 0.24, tile * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ears and eyes.
  ctx.beginPath();
  ctx.moveTo(x - tile * 0.18, y - tile * 0.22);
  ctx.lineTo(x - tile * 0.24, y - tile * 0.48);
  ctx.lineTo(x - tile * 0.02, y - tile * 0.3);
  ctx.moveTo(x + tile * 0.18, y - tile * 0.22);
  ctx.lineTo(x + tile * 0.24, y - tile * 0.48);
  ctx.lineTo(x + tile * 0.02, y - tile * 0.3);
  ctx.fill();
  ctx.fillStyle = COLORS.danger;
  ctx.beginPath();
  ctx.arc(x - tile * 0.09, y - tile * 0.05, Math.max(1.5, tile * 0.045), 0, Math.PI * 2);
  ctx.arc(x + tile * 0.09, y - tile * 0.05, Math.max(1.5, tile * 0.045), 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, state, layout, now) {
  const tile = layout.tile;
  const p = state.player;
  const x = layout.boardX + p.x * tile;
  const y = layout.boardY + p.y * tile;
  const blinkOff = p.invuln > 0 && Math.floor(now * 9) % 2 === 0;
  ctx.globalAlpha = blinkOff ? 0.35 : 1;

  // Warm halo + gold ring so the keeper is findable at thumbnail size,
  // without outshining the EXIT gate (redrawn above the darkness too).
  const halo = ctx.createRadialGradient(x, y, 2, x, y, tile * 1.2);
  halo.addColorStop(0, "rgba(255,183,3,0.42)");
  halo.addColorStop(1, "rgba(255,183,3,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - tile * 1.2, y - tile * 1.2, tile * 2.4, tile * 2.4);
  ctx.strokeStyle = "rgba(255,209,102,0.9)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, tile * 0.54, 0, Math.PI * 2);
  ctx.stroke();

  // Soft shadow.
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(x, y + tile * 0.42, tile * 0.34, tile * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * tile * 0.07 : 0;
  const bodyY = y - bob;
  // Sarong robe.
  ctx.fillStyle = "#0f766e";
  ctx.beginPath();
  ctx.moveTo(x - tile * 0.3, bodyY + tile * 0.44);
  ctx.quadraticCurveTo(x - tile * 0.36, bodyY - tile * 0.12, x - tile * 0.17, bodyY - tile * 0.24);
  ctx.lineTo(x + tile * 0.17, bodyY - tile * 0.24);
  ctx.quadraticCurveTo(x + tile * 0.36, bodyY - tile * 0.12, x + tile * 0.3, bodyY + tile * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(x - tile * 0.24, bodyY + tile * 0.08, tile * 0.48, tile * 0.09);
  // Head and woven hat.
  ctx.fillStyle = "#e8b98a";
  ctx.beginPath();
  ctx.arc(x, bodyY - tile * 0.42, tile * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d9a441";
  ctx.beginPath();
  ctx.ellipse(x, bodyY - tile * 0.56, tile * 0.42, tile * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, bodyY - tile * 0.62, tile * 0.2, tile * 0.11, 0, Math.PI, 0);
  ctx.fill();
  // Eyes look toward travel direction.
  ctx.fillStyle = "#1f2937";
  const lookX = p.dirX * tile * 0.06;
  const lookY = p.dirY * tile * 0.04;
  ctx.beginPath();
  ctx.arc(x - tile * 0.08 + lookX, bodyY - tile * 0.42 + lookY, Math.max(1.4, tile * 0.035), 0, Math.PI * 2);
  ctx.arc(x + tile * 0.08 + lookX, bodyY - tile * 0.42 + lookY, Math.max(1.4, tile * 0.035), 0, Math.PI * 2);
  ctx.fill();

  // The lantern, held out to one side, swinging as she walks.
  const swing = p.moving ? Math.sin(p.walkPhase) * tile * 0.1 : Math.sin(now * 1.6) * tile * 0.03;
  const side = p.dirX < -0.2 ? -1 : 1;
  const lx = x + side * tile * 0.52 + swing;
  const ly = bodyY + tile * 0.05 + Math.abs(swing) * 0.4;
  ctx.strokeStyle = "#e8b98a";
  ctx.lineWidth = Math.max(2, tile * 0.09);
  ctx.beginPath();
  ctx.moveTo(x + side * tile * 0.18, bodyY - tile * 0.1);
  ctx.lineTo(lx, ly - tile * 0.3);
  ctx.stroke();
  const flame = 0.8 + 0.2 * Math.sin(now * 11) * Math.sin(now * 5.3);
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, tile * 1.5);
  glow.addColorStop(0, `rgba(255,183,3,${0.65 * flame})`);
  glow.addColorStop(1, "rgba(255,183,3,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lx - tile * 1.5, ly - tile * 1.5, tile * 3, tile * 3);
  ctx.fillStyle = "#78350f";
  roundRect(ctx, lx - tile * 0.16, ly - tile * 0.3, tile * 0.32, tile * 0.1, 3);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  roundRect(ctx, lx - tile * 0.14, ly - tile * 0.2, tile * 0.28, tile * 0.42, tile * 0.1);
  ctx.fill();
  ctx.fillStyle = "#fff7d6";
  ctx.beginPath();
  ctx.ellipse(lx, ly + tile * 0.02, tile * 0.07 * flame, tile * 0.13 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#78350f";
  roundRect(ctx, lx - tile * 0.16, ly + tile * 0.22, tile * 0.32, tile * 0.09, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDarkness(ctx, state, layout) {
  // Night presses in outside the lantern's reach. The maze stays faintly
  // readable, but detail lives inside the light — and the light shrinks
  // as the oil runs down.
  const tile = layout.tile;
  const x = layout.boardX + state.player.x * tile;
  const y = layout.boardY + state.player.y * tile;
  const lightFrac = Math.max(0, Math.min(1, state.light / 100));
  const radius = tile * (3.2 + 6.4 * lightFrac);
  const grad = ctx.createRadialGradient(x, y, radius * 0.25, x, y, radius);
  grad.addColorStop(0, "rgba(4,6,20,0)");
  // Eased off (was 0.18 / 0.66): distant corridors and hedges stay
  // readable in a small cover shot; the lantern pool still leads.
  grad.addColorStop(0.62, "rgba(4,6,20,0.10)");
  grad.addColorStop(1, "rgba(4,6,20,0.50)");
  ctx.fillStyle = grad;
  ctx.fillRect(layout.boardX - 14, layout.boardY - 14, layout.boardW + 28, layout.boardH + 28);
}

function drawParticles(ctx, state, layout) {
  const tile = layout.tile;
  for (const particle of state.particles) {
    const x = layout.boardX + particle.x * tile;
    const y = layout.boardY + particle.y * tile;
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.5, tile * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPathAndHover(ctx, state, layout) {
  const tile = layout.tile;
  if (state.autoPath && state.autoPath.length > 0) {
    ctx.fillStyle = "rgba(255,209,102,0.85)";
    for (const cell of state.autoPath) {
      const x = layout.boardX + (cell.x * 2 + 1.5) * tile;
      const y = layout.boardY + (cell.y * 2 + 1.5) * tile;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, tile * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.hoverCell && state.screen === "playing") {
    const x = layout.boardX + (state.hoverCell.x * 2 + 1) * tile;
    const y = layout.boardY + (state.hoverCell.y * 2 + 1) * tile;
    ctx.strokeStyle = "rgba(255,243,176,0.9)";
    ctx.lineWidth = 2;
    roundRect(ctx, x + 2, y + 2, tile * 2 - 4, tile * 2 - 4, 8);
    ctx.stroke();
  }
}

function statRow(ctx, x, y, label, value, valueColor = COLORS.ink) {
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(label, x, y);
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillStyle = valueColor;
  ctx.fillText(value, x + 304, y);
}

function drawMinimap(ctx, state, x, y, w, h) {
  const { maze } = state;
  ctx.fillStyle = "#0a1128";
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const cellW = w / maze.cols;
  const cellH = h / maze.rows;
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const px = x + cx * cellW;
      const py = y + cy * cellH;
      const explored = state.explored.has(cellIndex(maze, cx, cy));
      if (!explored) {
        // Fog of war: unknown garden is dark, with a faint hint of grid.
        ctx.fillStyle = "#131c38";
        ctx.fillRect(px, py, cellW, cellH);
        ctx.fillStyle = "rgba(120,140,200,0.16)";
        ctx.beginPath();
        ctx.arc(px + cellW / 2, py + cellH / 2, 1.4, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.fillStyle = "#2b4470";
      ctx.fillRect(px, py, cellW, cellH);
      // Walls of explored cells, drawn as hedge lines.
      const mask = maze.walls[cellIndex(maze, cx, cy)];
      ctx.strokeStyle = "#3fae62";
      ctx.lineWidth = Math.max(2, Math.min(cellW, cellH) * 0.24);
      ctx.beginPath();
      if (mask & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cellW, py); }
      if (mask & 2) { ctx.moveTo(px + cellW, py); ctx.lineTo(px + cellW, py + cellH); }
      if (mask & 4) { ctx.moveTo(px, py + cellH); ctx.lineTo(px + cellW, py + cellH); }
      if (mask & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellH); }
      ctx.stroke();
    }
  }

  const dot = (cell, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + (cell.x + 0.5) * cellW, y + (cell.y + 0.5) * cellH, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const isExplored = (cell) => state.explored.has(cellIndex(maze, cell.x, cell.y));

  for (const fly of state.items.fireflies) {
    if (!fly.taken && isExplored(fly.cell)) dot(fly.cell, COLORS.firefly, 3);
  }
  for (const oil of state.items.oils) {
    if (!oil.taken && isExplored(oil.cell)) dot(oil.cell, COLORS.oil, 3.4);
  }
  if (state.items.key && !state.items.key.taken && isExplored(state.items.key.cell)) {
    dot(state.items.key.cell, COLORS.keyGold, 5);
    ctx.strokeStyle = "#7c4a03";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + (state.items.key.cell.x + 0.5) * cellW, y + (state.items.key.cell.y + 0.5) * cellH, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const bat of state.bats) {
    const cell = { x: Math.floor(bat.x / 2), y: Math.floor(bat.y / 2) };
    if (cell.x >= 0 && cell.y >= 0 && cell.x < maze.cols && cell.y < maze.rows && isExplored(cell)) {
      dot(cell, COLORS.danger, 4);
    }
  }

  // The exit gate is always marked — it is the goal worth finding —
  // but the route to it only appears as you explore.
  const exitPx = x + (state.exitCell.x + 0.5) * cellW;
  const exitPy = y + (state.exitCell.y + 0.5) * cellH;
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  const r = Math.max(6, Math.min(cellW, cellH) * 0.42);
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const sx = exitPx + Math.cos(angle) * rr;
    const sy = exitPy + Math.sin(angle) * rr;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.font = "800 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.goldBright;
  const labelY = state.exitCell.y < maze.rows / 2 ? exitPy + r + 9 : exitPy - r - 9;
  ctx.fillText("EXIT", exitPx, labelY);

  // Player marker with a white ring so it never gets lost.
  const playerCellX = state.player.x / 2;
  const playerCellY = state.player.y / 2;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x + playerCellX * cellW, y + playerCellY * cellH, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.lantern;
  ctx.beginPath();
  ctx.arc(x + playerCellX * cellW, y + playerCellY * cellH, 4.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPanel(ctx, state) {
  const x = PANEL_X;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, 0, VIEW_W - x, VIEW_H);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 1, 0);
  ctx.lineTo(x + 1, VIEW_H);
  ctx.stroke();

  const innerX = x + 24;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "800 25px Georgia, serif";
  ctx.fillText("Firefly Lantern", innerX, 36);
  ctx.fillText("Maze", innerX, 66);
  ctx.fillStyle = COLORS.muted;
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillText(`Level ${state.levelIndex + 1} · ${state.level.name}`, innerX, 96);

  let y = 128;
  statRow(ctx, innerX, y, "TIME", formatTime(state.time)); y += 34;
  statRow(ctx, innerX, y, "STEPS", String(state.steps)); y += 34;
  statRow(ctx, innerX, y, "FIREFLIES", `${state.collected} / ${state.items.fireflies.length}`, COLORS.firefly); y += 34;
  const keyText = !state.level.needsKey ? "open gate" : state.hasKey ? "KEY ✓" : "find the key";
  statRow(ctx, innerX, y, "GATE", keyText, state.hasKey || !state.level.needsKey ? COLORS.gold : COLORS.danger); y += 34;
  statRow(ctx, innerX, y, "SCORE", String(Math.max(0, Math.floor(state.score))), COLORS.goldBright); y += 42;

  // Lantern oil bar.
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText("LANTERN OIL", innerX, y);
  const barY = y + 16;
  ctx.fillStyle = "#1b2947";
  roundRect(ctx, innerX, barY, 304, 16, 8);
  ctx.fill();
  const frac = Math.max(0, Math.min(1, state.light / 100));
  const barGrad = ctx.createLinearGradient(innerX, 0, innerX + 304, 0);
  barGrad.addColorStop(0, frac < 0.25 ? COLORS.danger : "#f59e0b");
  barGrad.addColorStop(1, COLORS.gold);
  ctx.fillStyle = barGrad;
  if (frac > 0.01) {
    roundRect(ctx, innerX, barY, 304 * frac, 16, 8);
    ctx.fill();
  }
  ctx.strokeStyle = COLORS.panelEdge;
  roundRect(ctx, innerX, barY, 304, 16, 8);
  ctx.stroke();

  // Minimap: the map that fills in as you walk.
  const mapY = barY + 44;
  ctx.fillStyle = COLORS.muted;
  ctx.font = "600 15px system-ui, sans-serif";
  const exploredPct = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  ctx.fillText(`GARDEN MAP · ${exploredPct}% EXPLORED`, innerX, mapY);
  const mapH = Math.min(228, (304 * state.maze.rows) / state.maze.cols);
  drawMinimap(ctx, state, innerX, mapY + 16, 304, mapH);

  const legendY = mapY + 16 + mapH + 30;
  ctx.font = "600 13.5px system-ui, sans-serif";
  const legend = [
    [COLORS.lantern, "you"],
    [COLORS.gold, "EXIT gate"],
    [COLORS.firefly, "firefly"],
    [COLORS.keyGold, "key"],
    [COLORS.danger, "bat"],
  ];
  let lx = innerX;
  for (const [color, label] of legend) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx + 5, legendY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = "left";
    ctx.fillText(label, lx + 15, legendY);
    lx += 15 + ctx.measureText(label).width + 14;
  }

  ctx.fillStyle = COLORS.muted;
  ctx.font = "500 13.5px system-ui, sans-serif";
  const hints = [
    "WASD / arrows — walk · Shift — run",
    "Click a path — walk there automatically",
    "P pause · M sound " + (state.muted ? "off" : "on") + " · R restart",
  ];
  hints.forEach((hint, i) => ctx.fillText(hint, innerX, VIEW_H - 66 + i * 22));
}

function drawButtons(ctx, state, pointer) {
  for (const button of state.buttons) {
    const hovered = pointer.inside &&
      pointer.x >= button.x && pointer.x <= button.x + button.w &&
      pointer.y >= button.y && pointer.y <= button.y + button.h;
    ctx.fillStyle = button.primary ? (hovered ? "#fbbf24" : COLORS.gold) : hovered ? "#24365e" : "#1b2947";
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.strokeStyle = button.primary ? "#b45309" : COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = button.primary ? "#451a03" : COLORS.ink;
    ctx.font = "800 19px system-ui, sans-serif";
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 - (button.sub ? 11 : 0));
    if (button.sub) {
      ctx.font = "600 13.5px system-ui, sans-serif";
      ctx.fillStyle = button.primary ? "#78350f" : COLORS.muted;
      ctx.fillText(button.sub, button.x + button.w / 2, button.y + button.h / 2 + 15);
    }
  }
}

function overlayCard(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(5,8,24,0.62)";
  ctx.fillRect(0, 0, PANEL_X, VIEW_H);
  ctx.fillStyle = "rgba(16,26,51,0.96)";
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawTitle(ctx, state, pointer) {
  overlayCard(ctx, 74, 62, 780, 676);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "800 58px Georgia, serif";
  ctx.fillText("Firefly Lantern Maze", PANEL_X / 2, 138);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText("A night garden of bamboo hedges. Carry your lantern,", PANEL_X / 2, 188);
  ctx.fillText("gather the fireflies, dodge the guardian bats,", PANEL_X / 2, 214);
  ctx.fillText("and find the golden EXIT gate before your oil runs out.", PANEL_X / 2, 240);

  ctx.fillStyle = COLORS.muted;
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillText("CHOOSE YOUR GARDEN", PANEL_X / 2, 288);
  drawButtons(ctx, state, pointer);

  ctx.fillStyle = COLORS.ink;
  ctx.font = "600 16.5px system-ui, sans-serif";
  const lines = [
    "WASD / arrow keys walk · Shift runs (burns oil faster)",
    "Click any path and she will walk there by herself",
    "Fireflies + oil refill your lantern · bats steal time & light",
    "From level 2 the gate is locked — find the golden key first",
    "Your map fills in as you explore. Wrong turns cost score!",
  ];
  lines.forEach((line, i) => ctx.fillText(line, PANEL_X / 2, 588 + i * 27));
}

function drawPause(ctx, state, pointer) {
  overlayCard(ctx, 244, 210, 440, 380);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "800 44px Georgia, serif";
  ctx.fillText("Paused", PANEL_X / 2, 282);
  ctx.fillStyle = COLORS.muted;
  ctx.font = "600 17px system-ui, sans-serif";
  ctx.fillText("The fireflies wait for you.", PANEL_X / 2, 328);
  drawButtons(ctx, state, pointer);
}

function drawStars(ctx, cx, cy, stars) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 74;
    const r = 27;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const angle = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 === 0 ? r : r * 0.46;
      const sx = x + Math.cos(angle) * rr;
      const sy = cy + Math.sin(angle) * rr;
      if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = i < stars ? COLORS.gold : "#33415e";
    ctx.fill();
    ctx.strokeStyle = i < stars ? "#b45309" : COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawWin(ctx, state, pointer) {
  overlayCard(ctx, 184, 96, 560, 608);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "800 50px Georgia, serif";
  ctx.fillText("You found the gate!", PANEL_X / 2, 168);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.fillText(`${state.level.name} complete — the village lights are home.`, PANEL_X / 2, 212);
  drawStars(ctx, PANEL_X / 2, 272, state.stars);

  const stats = [
    ["Time", formatTime(state.time)],
    ["Steps", String(state.steps)],
    ["Fireflies", `${state.collected} / ${state.items.fireflies.length}`],
    ["Lantern left", `${Math.max(0, Math.round(state.light))}%`],
    ["Final score", String(Math.max(0, Math.floor(state.score)))],
  ];
  stats.forEach(([label, value], i) => {
    const y = 336 + i * 42;
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(label, PANEL_X / 2 - 180, y);
    ctx.font = "800 22px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillStyle = label === "Final score" ? COLORS.goldBright : COLORS.ink;
    ctx.fillText(value, PANEL_X / 2 + 180, y);
  });
  drawButtons(ctx, state, pointer);
}

function drawLose(ctx, state, pointer) {
  overlayCard(ctx, 204, 170, 520, 460);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.danger;
  ctx.font = "800 46px Georgia, serif";
  ctx.fillText("The lantern went out", PANEL_X / 2, 248);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.fillText("Darkness wins this round. Gather more fireflies,", PANEL_X / 2, 302);
  ctx.fillText("grab oil flasks, and keep away from the bats.", PANEL_X / 2, 330);
  ctx.fillStyle = COLORS.muted;
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText(`Survived ${formatTime(state.time)} · ${state.steps} steps · ${state.collected} fireflies`, PANEL_X / 2, 378);
  drawButtons(ctx, state, pointer);
}

export function renderGame(ctx, state, layout, pointer, now) {
  drawNightSky(ctx, now);
  drawFloorAndHedges(ctx, state, layout);
  drawPathAndHover(ctx, state, layout);
  drawExitGate(ctx, state, layout, now);
  drawItems(ctx, state, layout, now);
  for (const bat of state.bats) drawBat(ctx, bat, layout, now);
  drawPlayer(ctx, state, layout, now);
  if (state.screen === "playing" || state.screen === "paused") {
    drawDarkness(ctx, state, layout);
    // Exit glow and lantern stay bright above the darkness.
    drawExitGate(ctx, state, layout, now);
    drawPlayer(ctx, state, layout, now);
  }
  drawParticles(ctx, state, layout);

  // Floating message banner (key found, bat attack, locked gate...).
  if (state.message && state.messageT > 0 && state.screen === "playing") {
    ctx.font = "800 22px system-ui, sans-serif";
    const w = ctx.measureText(state.message).width + 44;
    ctx.globalAlpha = Math.min(1, state.messageT);
    ctx.fillStyle = "rgba(10,17,40,0.9)";
    roundRect(ctx, PANEL_X / 2 - w / 2, 26, w, 46, 23);
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLORS.goldBright;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state.message, PANEL_X / 2, 50);
    ctx.globalAlpha = 1;
  }

  drawPanel(ctx, state);
  if (state.screen === "title") drawTitle(ctx, state, pointer);
  else if (state.screen === "paused") drawPause(ctx, state, pointer);
  else if (state.screen === "win") drawWin(ctx, state, pointer);
  else if (state.screen === "lose") drawLose(ctx, state, pointer);
}
