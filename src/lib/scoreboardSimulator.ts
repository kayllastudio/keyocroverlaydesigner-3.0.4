import type { SportType } from "../types";
import { isRaceSport } from "./presets";

export interface SimulatorState {
  sport: SportType;
  running: boolean;
  homeScore: number;
  awayScore: number;
  clockSeconds: number;
  shotClock: number;
  period: number;
  homeFouls: number;
  awayFouls: number;
}

export function createDefaultSimulatorState(sport: SportType): SimulatorState {
  switch (sport) {
    case "futsal":
      return {
        sport: "futsal",
        running: true,
        homeScore: 3,
        awayScore: 2,
        clockSeconds: 875,
        shotClock: 20,
        period: 1,
        homeFouls: 4,
        awayFouls: 2,
      };
    case "volleyball":
      return {
        sport: "volleyball",
        running: true,
        homeScore: 21,
        awayScore: 18,
        clockSeconds: 942,
        shotClock: 8,
        period: 3,
        homeFouls: 2,
        awayFouls: 1,
      };
    case "badminton":
      return {
        sport: "badminton",
        running: true,
        homeScore: 17,
        awayScore: 14,
        clockSeconds: 618,
        shotClock: 12,
        period: 2,
        homeFouls: 1,
        awayFouls: 0,
      };
    case "race":
      return {
        sport: "race",
        running: true,
        homeScore: 12,
        awayScore: 25,
        clockSeconds: 83.45,
        shotClock: 7,
        period: 14,
        homeFouls: 23,
        awayFouls: 2,
      };
    case "run_race":
      return {
        sport: "run_race",
        running: true,
        homeScore: 3,
        awayScore: 400,
        clockSeconds: 48.62,
        shotClock: 42,
        period: 19,
        homeFouls: 7,
        awayFouls: 1,
      };
    case "swimming":
      return {
        sport: "swimming",
        running: true,
        homeScore: 4,
        awayScore: 200,
        clockSeconds: 112.35,
        shotClock: 4,
        period: 5,
        homeFouls: 3,
        awayFouls: 1,
      };
    case "cycling":
      return {
        sport: "cycling",
        running: true,
        homeScore: 8,
        awayScore: 18,
        clockSeconds: 245.18,
        shotClock: 11,
        period: 24,
        homeFouls: 5,
        awayFouls: 1,
      };
    case "rowing":
      return {
        sport: "rowing",
        running: true,
        homeScore: 2,
        awayScore: 2000,
        clockSeconds: 364.85,
        shotClock: 3,
        period: 6,
        homeFouls: 1,
        awayFouls: 1,
      };
    case "horse_racing":
      return {
        sport: "horse_racing",
        running: true,
        homeScore: 4,
        awayScore: 1600,
        clockSeconds: 72.4,
        shotClock: 5,
        period: 2,
        homeFouls: 9,
        awayFouls: 12,
      };
    case "baseball":
      return {
        sport: "baseball",
        running: true,
        homeScore: 5,
        awayScore: 3,
        clockSeconds: 18,
        shotClock: 1,
        period: 7,
        homeFouls: 2,
        awayFouls: 1,
      };
    case "cricket":
      return {
        sport: "cricket",
        running: true,
        homeScore: 184,
        awayScore: 172,
        clockSeconds: 2295,
        shotClock: 9,
        period: 2,
        homeFouls: 4,
        awayFouls: 32,
      };
    case "hockey":
      return {
        sport: "hockey",
        running: true,
        homeScore: 4,
        awayScore: 3,
        clockSeconds: 702,
        shotClock: 45,
        period: 2,
        homeFouls: 2,
        awayFouls: 1,
      };
    case "judo":
      return {
        sport: "judo",
        running: true,
        homeScore: 10,
        awayScore: 1,
        clockSeconds: 165,
        shotClock: 14,
        period: 1,
        homeFouls: 1,
        awayFouls: 2,
      };
    case "boxing":
      return {
        sport: "boxing",
        running: true,
        homeScore: 29,
        awayScore: 28,
        clockSeconds: 135,
        shotClock: 8,
        period: 5,
        homeFouls: 0,
        awayFouls: 1,
      };
    case "basketball":
    default:
      return {
        sport: "basketball",
        running: true,
        homeScore: 84,
        awayScore: 79,
        clockSeconds: 268,
        shotClock: 14,
        period: 4,
        homeFouls: 3,
        awayFouls: 2,
      };
  }
}

const SEGMENTS: Record<string, boolean[]> = {
  "0": [true, true, true, true, true, true, false],
  "1": [false, true, true, false, false, false, false],
  "2": [true, true, false, true, true, false, true],
  "3": [true, true, true, true, false, false, true],
  "4": [false, true, true, false, false, true, true],
  "5": [true, false, true, true, false, true, true],
  "6": [true, false, true, true, true, true, true],
  "7": [true, true, true, false, false, false, false],
  "8": [true, true, true, true, true, true, true],
  "9": [true, true, true, true, false, true, true],
};

function drawSevenSegmentDigit(
  ctx: CanvasRenderingContext2D,
  digit: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  dimColor: string
) {
  const seg = SEGMENTS[digit] ?? [false, false, false, false, false, false, false];
  const t = Math.max(4, Math.min(w, h) * 0.16);
  const pad = t * 0.25;
  const halfH = h / 2;

  const drawH = (sx: number, sy: number, sw: number, on: boolean) => {
    ctx.fillStyle = on ? color : dimColor;
    ctx.beginPath();
    ctx.moveTo(sx + t / 2, sy);
    ctx.lineTo(sx + sw - t / 2, sy);
    ctx.lineTo(sx + sw, sy + t / 2);
    ctx.lineTo(sx + sw - t / 2, sy + t);
    ctx.lineTo(sx + t / 2, sy + t);
    ctx.lineTo(sx, sy + t / 2);
    ctx.closePath();
    ctx.fill();
  };

  const drawV = (sx: number, sy: number, sh: number, on: boolean) => {
    ctx.fillStyle = on ? color : dimColor;
    ctx.beginPath();
    ctx.moveTo(sx + t / 2, sy);
    ctx.lineTo(sx + t, sy + t / 2);
    ctx.lineTo(sx + t, sy + sh - t / 2);
    ctx.lineTo(sx + t / 2, sy + sh);
    ctx.lineTo(sx, sy + sh - t / 2);
    ctx.lineTo(sx, sy + t / 2);
    ctx.closePath();
    ctx.fill();
  };

  drawH(x + t * 0.65, y, w - t * 1.3, seg[0]);
  drawV(x + w - t, y + t * 0.6 + pad, halfH - t * 1.05 - pad, seg[1]);
  drawV(x + w - t, y + halfH + t * 0.45, halfH - t * 1.05 - pad, seg[2]);
  drawH(x + t * 0.65, y + h - t, w - t * 1.3, seg[3]);
  drawV(x, y + halfH + t * 0.45, halfH - t * 1.05 - pad, seg[4]);
  drawV(x, y + t * 0.6 + pad, halfH - t * 1.05 - pad, seg[5]);
  drawH(x + t * 0.65, y + halfH - t / 2, w - t * 1.3, seg[6]);
}

function drawDigitString(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  digitW: number,
  digitH: number,
  gap: number,
  color: string,
  dimColor: string
) {
  let cursorX = x;
  for (const ch of str) {
    if (ch === ":") {
      const dotR = Math.max(3, digitW * 0.13);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cursorX + dotR, y + digitH * 0.33, dotR, 0, Math.PI * 2);
      ctx.arc(cursorX + dotR, y + digitH * 0.67, dotR, 0, Math.PI * 2);
      ctx.fill();
      cursorX += dotR * 2 + gap;
    } else if (ch === ".") {
      const dotR = Math.max(3, digitW * 0.13);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cursorX + dotR, y + digitH - dotR, dotR, 0, Math.PI * 2);
      ctx.fill();
      cursorX += dotR * 2 + gap * 0.8;
    } else {
      drawSevenSegmentDigit(ctx, ch, cursorX, y, digitW, digitH, color, dimColor);
      cursorX += digitW + gap;
    }
  }
}

export function formatClockSeconds(sec: number, withCentiseconds = false): string {
  const clamped = Math.max(0, sec);
  const whole = Math.floor(clamped);
  const m = Math.floor(whole / 60);
  const s = Math.floor(whole % 60);
  if (!withCentiseconds) {
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  const ff = Math.floor((clamped - whole) * 100 + 0.001) % 100;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ff).padStart(2, "0")}`;
}

export function renderSimulatedScoreboard(
  canvas: HTMLCanvasElement,
  sim: SimulatorState
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = "#10141d";
  ctx.fillRect(0, 0, W, H);

  const bx = 110;
  const by = 48;
  const bw = W - 220;
  const bh = H - 96;
  ctx.fillStyle = "#080a0f";
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = "#262d3d";
  ctx.lineWidth = 4;
  ctx.strokeRect(bx, by, bw, bh);

  const drawInset = (ix: number, iy: number, iw: number, ih: number) => {
    ctx.fillStyle = "#040507";
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = "#1a202c";
    ctx.lineWidth = 2;
    ctx.strokeRect(ix, iy, iw, ih);
  };

  if (isRaceSport(sim.sport)) {
    const raceBoardMeta: Record<
      "race" | "run_race" | "swimming" | "cycling" | "rowing" | "horse_racing",
      {
        leftTitle: string;
        rightTitle: string;
        clockTitle: string;
        clockColor: string;
        clockDim: string;
        rightFourDigits: boolean;
        rightColor: string;
        rightDim: string;
        pos1Title: string;
        pos2Title: string;
        pos3Title: string;
      }
    > = {
      race: {
        leftTitle: "LAP",
        rightTitle: "TOTAL LAPS",
        clockTitle: "RACE CLOCK",
        clockColor: "#ff3b30",
        clockDim: "rgba(255, 59, 48, 0.08)",
        rightFourDigits: false,
        rightColor: "#ffb020",
        rightDim: "rgba(255, 176, 32, 0.08)",
        pos1Title: "1ST CAR #",
        pos2Title: "2ND CAR #",
        pos3Title: "3RD CAR #",
      },
      run_race: {
        leftTitle: "HEAT",
        rightTitle: "DISTANCE (M)",
        clockTitle: "RUN CLOCK",
        clockColor: "#ff3b30",
        clockDim: "rgba(255, 59, 48, 0.08)",
        rightFourDigits: true,
        rightColor: "#ff3b30",
        rightDim: "rgba(255, 59, 48, 0.08)",
        pos1Title: "1ST BIB #",
        pos2Title: "2ND BIB #",
        pos3Title: "3RD BIB #",
      },
      swimming: {
        leftTitle: "HEAT",
        rightTitle: "DISTANCE (M)",
        clockTitle: "SWIM CLOCK",
        clockColor: "#34d399",
        clockDim: "rgba(52, 211, 153, 0.08)",
        rightFourDigits: true,
        rightColor: "#ff3b30",
        rightDim: "rgba(255, 59, 48, 0.08)",
        pos1Title: "1ST LANE",
        pos2Title: "2ND LANE",
        pos3Title: "3RD LANE",
      },
      cycling: {
        leftTitle: "LAP",
        rightTitle: "TOTAL LAPS",
        clockTitle: "RACE TIME",
        clockColor: "#ffb020",
        clockDim: "rgba(255, 176, 32, 0.08)",
        rightFourDigits: false,
        rightColor: "#ffb020",
        rightDim: "rgba(255, 176, 32, 0.08)",
        pos1Title: "1ST RIDER #",
        pos2Title: "2ND RIDER #",
        pos3Title: "3RD RIDER #",
      },
      rowing: {
        leftTitle: "HEAT",
        rightTitle: "DISTANCE (M)",
        clockTitle: "REGATTA TIME",
        clockColor: "#ff3b30",
        clockDim: "rgba(255, 59, 48, 0.08)",
        rightFourDigits: true,
        rightColor: "#ff3b30",
        rightDim: "rgba(255, 59, 48, 0.08)",
        pos1Title: "1ST LANE",
        pos2Title: "2ND LANE",
        pos3Title: "3RD LANE",
      },
      horse_racing: {
        leftTitle: "RACE #",
        rightTitle: "DISTANCE (M)",
        clockTitle: "OFFICIAL TIME",
        clockColor: "#ffb020",
        clockDim: "rgba(255, 176, 32, 0.08)",
        rightFourDigits: true,
        rightColor: "#ff3b30",
        rightDim: "rgba(255, 59, 48, 0.08)",
        pos1Title: "1ST HORSE",
        pos2Title: "2ND HORSE",
        pos3Title: "3RD HORSE",
      },
    };
    const meta = raceBoardMeta[sim.sport as keyof typeof raceBoardMeta];
    ctx.textAlign = "center";

    // Symmetric layout: Left (150..375), Center Clock (415..865), Right (905..1130)
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(meta.leftTitle, 262.5, by + 62);
    ctx.fillText(meta.rightTitle, 1017.5, by + 62);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(meta.clockTitle, W / 2, by + 54);

    drawInset(415, by + 72, 450, 146);
    const raceTimeStr = formatClockSeconds(sim.clockSeconds, true);
    drawDigitString(
      ctx,
      raceTimeStr,
      435,
      by + 92,
      52,
      106,
      12,
      meta.clockColor,
      meta.clockDim
    );

    drawInset(150, by + 84, 225, 174);
    drawDigitString(
      ctx,
      String(sim.homeScore).padStart(2, "0"),
      184,
      by + 107,
      68,
      128,
      20,
      "#34d399",
      "rgba(52, 211, 153, 0.08)"
    );

    drawInset(905, by + 84, 225, 174);
    if (meta.rightFourDigits) {
      drawDigitString(
        ctx,
        String(sim.awayScore).padStart(4, "0"),
        918,
        by + 116,
        42,
        110,
        10,
        meta.rightColor,
        meta.rightDim
      );
    } else {
      drawDigitString(
        ctx,
        String(sim.awayScore).padStart(2, "0"),
        939,
        by + 107,
        68,
        128,
        20,
        meta.rightColor,
        meta.rightDim
      );
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(meta.pos1Title, bx + 205, by + 350);
    ctx.fillText(meta.pos2Title, bx + bw / 2, by + 350);
    ctx.fillText(meta.pos3Title, bx + bw - 205, by + 350);

    drawInset(bx + 115, by + 368, 180, 136);
    drawDigitString(
      ctx,
      String(sim.shotClock).padStart(2, "0"),
      bx + 141,
      by + 388,
      56,
      96,
      16,
      "#ffb020",
      "rgba(255, 176, 32, 0.08)"
    );

    drawInset(bx + bw / 2 - 90, by + 368, 180, 136);
    drawDigitString(
      ctx,
      String(sim.period).padStart(2, "0"),
      bx + bw / 2 - 64,
      by + 388,
      56,
      96,
      16,
      "#38bdf8",
      "rgba(56, 189, 248, 0.08)"
    );

    drawInset(bx + bw - 295, by + 368, 180, 136);
    drawDigitString(
      ctx,
      String(sim.homeFouls).padStart(2, "0"),
      bx + bw - 269,
      by + 388,
      56,
      96,
      16,
      "#34d399",
      "rgba(52, 211, 153, 0.08)"
    );
    return;
  }

  const teamBoardMeta: Record<
    | "basketball"
    | "futsal"
    | "volleyball"
    | "badminton"
    | "baseball"
    | "cricket"
    | "hockey"
    | "judo"
    | "boxing",
    {
      leftTeam: string;
      rightTeam: string;
      clockTitle: string;
      periodTitle: string;
      leftSubTitle: string;
      rightSubTitle: string;
      bottomCenterTitle: string;
      threeDigitScores?: boolean;
    }
  > = {
    basketball: {
      leftTeam: "HOME",
      rightTeam: "GUEST",
      clockTitle: "GAME CLOCK",
      periodTitle: "PERIOD",
      leftSubTitle: "FOULS",
      rightSubTitle: "FOULS",
      bottomCenterTitle: "SHOT CLOCK",
    },
    futsal: {
      leftTeam: "HOME",
      rightTeam: "GUEST",
      clockTitle: "MATCH CLOCK",
      periodTitle: "HALF",
      leftSubTitle: "FOULS",
      rightSubTitle: "FOULS",
      bottomCenterTitle: "ADDED SEC",
    },
    volleyball: {
      leftTeam: "HOME",
      rightTeam: "GUEST",
      clockTitle: "SET TIMER",
      periodTitle: "SET",
      leftSubTitle: "SETS WON",
      rightSubTitle: "SETS WON",
      bottomCenterTitle: "TIMEOUT SEC",
    },
    badminton: {
      leftTeam: "PLAYER A",
      rightTeam: "PLAYER B",
      clockTitle: "MATCH TIME",
      periodTitle: "GAME",
      leftSubTitle: "GAMES WON",
      rightSubTitle: "GAMES WON",
      bottomCenterTitle: "TIMEOUT SEC",
    },
    baseball: {
      leftTeam: "HOME",
      rightTeam: "GUEST",
      clockTitle: "PITCH CLOCK",
      periodTitle: "INNING",
      leftSubTitle: "BALLS",
      rightSubTitle: "STRIKES",
      bottomCenterTitle: "OUTS",
    },
    cricket: {
      leftTeam: "RUNS",
      rightTeam: "TARGET",
      clockTitle: "MATCH CLOCK",
      periodTitle: "INNINGS",
      leftSubTitle: "WICKETS",
      rightSubTitle: "OVERS",
      bottomCenterTitle: "EXTRAS",
      threeDigitScores: true,
    },
    hockey: {
      leftTeam: "HOME",
      rightTeam: "GUEST",
      clockTitle: "PERIOD CLOCK",
      periodTitle: "PERIOD",
      leftSubTitle: "PENALTY",
      rightSubTitle: "PENALTY",
      bottomCenterTitle: "POWER PLAY",
    },
    judo: {
      leftTeam: "SHIRO (WHT)",
      rightTeam: "AO (BLU)",
      clockTitle: "MATCH TIME",
      periodTitle: "ROUND",
      leftSubTitle: "SHIDO",
      rightSubTitle: "SHIDO",
      bottomCenterTitle: "OSAEKOMI",
    },
    boxing: {
      leftTeam: "RED CORNER",
      rightTeam: "BLUE CORNER",
      clockTitle: "ROUND CLOCK",
      periodTitle: "ROUND",
      leftSubTitle: "KD / WARN",
      rightSubTitle: "KD / WARN",
      bottomCenterTitle: "COUNT / REST",
    },
  };

  const tMeta =
    teamBoardMeta[sim.sport as keyof typeof teamBoardMeta] ||
    teamBoardMeta.basketball;

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "700 30px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(tMeta.leftTeam, bx + 205, by + 64);
  ctx.fillText(tMeta.rightTeam, bx + bw - 205, by + 64);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(tMeta.clockTitle, bx + bw / 2, by + 54);

  drawInset(bx + bw / 2 - 195, by + 72, 390, 146);
  const clockStr = formatClockSeconds(sim.clockSeconds, false);
  drawDigitString(
    ctx,
    clockStr,
    bx + bw / 2 - 166,
    by + 88,
    66,
    114,
    16,
    "#ff3b30",
    "rgba(255, 59, 48, 0.08)"
  );

  drawInset(bx + 76, by + 84, 258, 174);
  if (tMeta.threeDigitScores || sim.homeScore >= 100) {
    const homeStr = String(sim.homeScore).padStart(3, "0");
    drawDigitString(
      ctx,
      homeStr,
      bx + 104,
      by + 110,
      58,
      124,
      14,
      "#ff3b30",
      "rgba(255, 59, 48, 0.08)"
    );
  } else {
    const homeStr = String(sim.homeScore).padStart(2, "0");
    drawDigitString(
      ctx,
      homeStr,
      bx + 114,
      by + 104,
      80,
      134,
      22,
      "#ff3b30",
      "rgba(255, 59, 48, 0.08)"
    );
  }

  drawInset(bx + bw - 334, by + 84, 258, 174);
  if (tMeta.threeDigitScores || sim.awayScore >= 100) {
    const awayStr = String(sim.awayScore).padStart(3, "0");
    drawDigitString(
      ctx,
      awayStr,
      bx + bw - 306,
      by + 110,
      58,
      124,
      14,
      "#ffb020",
      "rgba(255, 176, 32, 0.08)"
    );
  } else {
    const awayStr = String(sim.awayScore).padStart(2, "0");
    drawDigitString(
      ctx,
      awayStr,
      bx + bw - 296,
      by + 104,
      80,
      134,
      22,
      "#ffb020",
      "rgba(255, 176, 32, 0.08)"
    );
  }

  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(tMeta.periodTitle, bx + bw / 2, by + 266);
  drawInset(bx + bw / 2 - 64, by + 280, 128, 122);
  drawDigitString(
    ctx,
    String(sim.period),
    bx + bw / 2 - 32,
    by + 294,
    64,
    94,
    14,
    "#ffb020",
    "rgba(255, 176, 32, 0.08)"
  );

  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(tMeta.leftSubTitle, bx + 205, by + 350);
  drawInset(bx + 135, by + 368, 140, 118);
  drawDigitString(
    ctx,
    String(sim.homeFouls).padStart(2, "0"),
    bx + 152,
    by + 384,
    46,
    86,
    14,
    "#34d399",
    "rgba(52, 211, 153, 0.08)"
  );

  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(tMeta.rightSubTitle, bx + bw - 205, by + 350);
  drawInset(bx + bw - 275, by + 368, 140, 118);
  drawDigitString(
    ctx,
    String(sim.awayFouls).padStart(2, "0"),
    bx + bw - 258,
    by + 384,
    46,
    86,
    14,
    "#34d399",
    "rgba(52, 211, 153, 0.08)"
  );

  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(tMeta.bottomCenterTitle, bx + bw / 2, by + 444);
  drawInset(bx + bw / 2 - 92, by + 458, 184, 126);
  drawDigitString(
    ctx,
    String(sim.shotClock).padStart(2, "0"),
    bx + bw / 2 - 64,
    by + 474,
    56,
    94,
    16,
    "#ff3b30",
    "rgba(255, 59, 48, 0.08)"
  );
}
