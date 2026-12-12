// Firefly Lantern Maze — shared constants: levels, palette, tuning.

export const LEVELS = [
  {
    name: "Little Garden",
    cols: 15, rows: 11,
    bats: 1, fireflies: 8, oils: 2,
    needsKey: false,
    lanternDrain: 0.5, // light units per second
    parTime: 75, // seconds for a 3-star finish
  },
  {
    name: "Bamboo Grove",
    cols: 21, rows: 15,
    bats: 2, fireflies: 12, oils: 3,
    needsKey: true,
    lanternDrain: 0.58,
    parTime: 130,
  },
  {
    name: "The Grand Labyrinth",
    cols: 27, rows: 19,
    bats: 3, fireflies: 16, oils: 4,
    needsKey: true,
    lanternDrain: 0.66,
    parTime: 200,
  },
];

export const TUNING = {
  walkSpeed: 4.6, // tiles per second
  sprintSpeed: 7.0,
  playerRadius: 0.3, // in tiles
  batSpeed: 2.5,
  batCatchDist: 0.62, // tiles
  batTimePenalty: 8, // seconds added to the clock
  batLightPenalty: 14,
  fireflyLight: 9,
  oilLight: 38,
  fireflyScore: 150,
  keyScore: 300,
  oilScore: 40,
  stepScoreCost: 1,
  winBaseScore: 1000,
  exploreRadius: 1, // cells revealed on the minimap around the player
};

export const COLORS = {
  nightTop: "#0b1026",
  nightBottom: "#14213d",
  panel: "#101a33",
  panelEdge: "#2a3a63",
  floorA: "#1d2b45",
  floorB: "#22334f",
  pathStone: "#2c4066",
  hedgeDark: "#14532d",
  hedgeMid: "#1d6b3a",
  hedgeLight: "#2f9e57",
  bamboo: "#c9a86a",
  bambooDark: "#9a7c46",
  gold: "#ffd166",
  goldBright: "#fff3b0",
  firefly: "#ffe98a",
  lantern: "#ffb703",
  ink: "#eef2ff",
  muted: "#9fb0d8",
  danger: "#ef476f",
  keyGold: "#ffcf4d",
  oil: "#7bdff2",
};
