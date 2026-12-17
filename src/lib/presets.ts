import type { RoiBox, SportType, VenueProfile } from "../types";

export const ROI_PALETTE = [
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#38bdf8",
  "#a855f7",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#84cc16",
  "#6366f1",
];

export function isRaceSport(sport: SportType): boolean {
  return (
    sport === "race" ||
    sport === "run_race" ||
    sport === "swimming" ||
    sport === "cycling" ||
    sport === "rowing" ||
    sport === "horse_racing"
  );
}

interface RaceRoiDescriptor {
  clockLabel: string;
  clockLabelId: string;
  clockChannel: "red" | "amber" | "green";
  clockColor: string;
  leftLabel: string;
  leftLabelId: string;
  rightLabel: string;
  rightLabelId: string;
  rightIsFourDigits: boolean;
  rightChannel: "red" | "amber";
  pos1Label: string;
  pos1LabelId: string;
  pos2Label: string;
  pos2LabelId: string;
  pos3Label: string;
  pos3LabelId: string;
}

const RACE_ROI_CONFIG: Record<
  "race" | "run_race" | "swimming" | "cycling" | "rowing" | "horse_racing",
  RaceRoiDescriptor
> = {
  race: {
    clockLabel: "Race Clock",
    clockLabelId: "Waktu Balap",
    clockChannel: "red",
    clockColor: "#10b981",
    leftLabel: "Lap",
    leftLabelId: "Lap",
    rightLabel: "Total Laps",
    rightLabelId: "Total Lap",
    rightIsFourDigits: false,
    rightChannel: "amber",
    pos1Label: "1st Car #",
    pos1LabelId: "Posisi 1",
    pos2Label: "2nd Car #",
    pos2LabelId: "Posisi 2",
    pos3Label: "3rd Car #",
    pos3LabelId: "Posisi 3",
  },
  run_race: {
    clockLabel: "Run Clock",
    clockLabelId: "Waktu Lari",
    clockChannel: "red",
    clockColor: "#10b981",
    leftLabel: "Heat",
    leftLabelId: "Seri / Heat",
    rightLabel: "Distance (m)",
    rightLabelId: "Jarak (m)",
    rightIsFourDigits: true,
    rightChannel: "red",
    pos1Label: "1st Bib #",
    pos1LabelId: "Juara 1",
    pos2Label: "2nd Bib #",
    pos2LabelId: "Juara 2",
    pos3Label: "3rd Bib #",
    pos3LabelId: "Juara 3",
  },
  swimming: {
    clockLabel: "Swim Clock",
    clockLabelId: "Waktu Renang",
    clockChannel: "green",
    clockColor: "#10b981",
    leftLabel: "Heat",
    leftLabelId: "Seri / Heat",
    rightLabel: "Distance (m)",
    rightLabelId: "Jarak (m)",
    rightIsFourDigits: true,
    rightChannel: "red",
    pos1Label: "1st Lane",
    pos1LabelId: "Lintasan 1",
    pos2Label: "2nd Lane",
    pos2LabelId: "Lintasan 2",
    pos3Label: "3rd Lane",
    pos3LabelId: "Lintasan 3",
  },
  cycling: {
    clockLabel: "Race Time",
    clockLabelId: "Waktu Balap",
    clockChannel: "amber",
    clockColor: "#f59e0b",
    leftLabel: "Lap",
    leftLabelId: "Lap",
    rightLabel: "Total Laps",
    rightLabelId: "Total Lap",
    rightIsFourDigits: false,
    rightChannel: "amber",
    pos1Label: "1st Rider #",
    pos1LabelId: "Pembalap 1",
    pos2Label: "2nd Rider #",
    pos2LabelId: "Pembalap 2",
    pos3Label: "3rd Rider #",
    pos3LabelId: "Pembalap 3",
  },
  rowing: {
    clockLabel: "Regatta Time",
    clockLabelId: "Waktu Dayung",
    clockChannel: "red",
    clockColor: "#10b981",
    leftLabel: "Heat",
    leftLabelId: "Seri / Heat",
    rightLabel: "Distance (m)",
    rightLabelId: "Jarak (m)",
    rightIsFourDigits: true,
    rightChannel: "red",
    pos1Label: "1st Lane",
    pos1LabelId: "Jalur 1",
    pos2Label: "2nd Lane",
    pos2LabelId: "Jalur 2",
    pos3Label: "3rd Lane",
    pos3LabelId: "Jalur 3",
  },
  horse_racing: {
    clockLabel: "Official Time",
    clockLabelId: "Waktu Lomba",
    clockChannel: "amber",
    clockColor: "#f59e0b",
    leftLabel: "Race #",
    leftLabelId: "Race #",
    rightLabel: "Distance (m)",
    rightLabelId: "Jarak (m)",
    rightIsFourDigits: true,
    rightChannel: "red",
    pos1Label: "1st Horse",
    pos1LabelId: "Juara 1",
    pos2Label: "2nd Horse",
    pos2LabelId: "Juara 2",
    pos3Label: "3rd Horse",
    pos3LabelId: "Juara 3",
  },
};

export function createSimulatorRois(sport: SportType = "basketball"): RoiBox[] {
  if (isRaceSport(sport)) {
    const cfg = RACE_ROI_CONFIG[sport as keyof typeof RACE_ROI_CONFIG];
    return [
      {
        id: "clock",
        label: cfg.clockLabel,
        labelId: cfg.clockLabelId,
        enabled: true,
        x: 32.6,
        y: 17.2,
        w: 34.8,
        h: 19.2,
        color: cfg.clockColor,
        channel: cfg.clockChannel,
        threshold: 110,
        autoThreshold: true,
        dilate: 1,
        allowColon: true,
        allowDecimal: true,
        timeFormat: "mm:ss.ff",
        autoTimeFormat: true,
      },
      {
        id: "homeScore",
        label: cfg.leftLabel,
        labelId: cfg.leftLabelId,
        enabled: true,
        x: 12.2,
        y: 19.2,
        w: 16.6,
        h: 22.6,
        color: "#10b981",
        channel: "green",
        threshold: 110,
        autoThreshold: true,
        dilate: 1,
        allowColon: false,
        allowDecimal: false,
        timeFormat: "none",
      },
      {
        id: "awayScore",
        label: cfg.rightLabel,
        labelId: cfg.rightLabelId,
        enabled: true,
        x: 71.2,
        y: 19.2,
        w: 16.6,
        h: 22.6,
        color: "#ef4444",
        channel: cfg.rightChannel,
        threshold: 110,
        autoThreshold: true,
        dilate: 1,
        allowColon: false,
        allowDecimal: false,
        timeFormat: "none",
      },
      {
        id: "shotClock",
        label: cfg.pos1Label,
        labelId: cfg.pos1LabelId,
        enabled: true,
        x: 18.2,
        y: 59.2,
        w: 12.6,
        h: 16.0,
        color: "#f59e0b",
        channel: "amber",
        threshold: 110,
        autoThreshold: true,
        dilate: 1,
        allowColon: false,
        allowDecimal: false,
        timeFormat: "none",
      },
      {
        id: "period",
        label: cfg.pos2Label,
        labelId: cfg.pos2LabelId,
        enabled: true,
        x: 43.7,
        y: 59.2,
        w: 12.6,
        h: 16.0,
        color: "#38bdf8",
        channel: "luminance",
        threshold: 110,
        autoThreshold: true,
        dilate: 1,
        allowColon: false,
        allowDecimal: false,
        timeFormat: "none",
      },
      {
        id: "homeFouls",
        label: cfg.pos3Label,
        labelId: cfg.pos3LabelId,
        enabled: true,
        x: 69.2,
        y: 59.2,
        w: 12.6,
        h: 16.0,
        color: "#14b8a6",
        channel: "green",
        threshold: 110,
        autoThreshold: true,
        dilate: 1,
        allowColon: false,
        allowDecimal: false,
        timeFormat: "none",
      },
    ];
  }

  interface TeamBoardRoiDescriptor {
    homeLabel: string;
    homeLabelId: string;
    awayLabel: string;
    awayLabelId: string;
    clockLabel: string;
    clockLabelId: string;
    periodLabel: string;
    periodLabelId: string;
    shotLabel: string;
    shotLabelId: string;
    homeSubLabel: string;
    homeSubLabelId: string;
    awaySubLabel: string;
    awaySubLabelId: string;
    wideScoreBoxes?: boolean;
  }

  const TEAM_ROI_CONFIG: Record<
    | "basketball"
    | "futsal"
    | "volleyball"
    | "badminton"
    | "baseball"
    | "cricket"
    | "hockey"
    | "judo"
    | "boxing",
    TeamBoardRoiDescriptor
  > = {
    basketball: {
      homeLabel: "Home Score",
      homeLabelId: "Skor Home",
      awayLabel: "Away Score",
      awayLabelId: "Skor Away",
      clockLabel: "Game Clock",
      clockLabelId: "Waktu",
      periodLabel: "Period",
      periodLabelId: "Babak",
      shotLabel: "Shot Clock",
      shotLabelId: "Shot Clock",
      homeSubLabel: "Home Fouls",
      homeSubLabelId: "Foul Home",
      awaySubLabel: "Away Fouls",
      awaySubLabelId: "Foul Away",
    },
    futsal: {
      homeLabel: "Home Score",
      homeLabelId: "Skor Home",
      awayLabel: "Away Score",
      awayLabelId: "Skor Away",
      clockLabel: "Match Clock",
      clockLabelId: "Waktu",
      periodLabel: "Half",
      periodLabelId: "Babak",
      shotLabel: "Added Sec",
      shotLabelId: "Tambahan Detik",
      homeSubLabel: "Home Fouls",
      homeSubLabelId: "Foul Home",
      awaySubLabel: "Away Fouls",
      awaySubLabelId: "Foul Away",
    },
    volleyball: {
      homeLabel: "Home Score",
      homeLabelId: "Skor Home",
      awayLabel: "Away Score",
      awayLabelId: "Skor Away",
      clockLabel: "Set Timer",
      clockLabelId: "Waktu Set",
      periodLabel: "Set",
      periodLabelId: "Set",
      shotLabel: "Timeout Sec",
      shotLabelId: "Waktu Timeout",
      homeSubLabel: "Home Sets",
      homeSubLabelId: "Set Home",
      awaySubLabel: "Away Sets",
      awaySubLabelId: "Set Away",
    },
    badminton: {
      homeLabel: "Player A",
      homeLabelId: "Pemain A",
      awayLabel: "Player B",
      awayLabelId: "Pemain B",
      clockLabel: "Match Time",
      clockLabelId: "Waktu",
      periodLabel: "Game",
      periodLabelId: "Gim",
      shotLabel: "Timeout Sec",
      shotLabelId: "Waktu Timeout",
      homeSubLabel: "A Games",
      homeSubLabelId: "Gim A",
      awaySubLabel: "B Games",
      awaySubLabelId: "Gim B",
    },
    baseball: {
      homeLabel: "Home Runs",
      homeLabelId: "Run Home",
      awayLabel: "Away Runs",
      awayLabelId: "Run Away",
      clockLabel: "Pitch Clock",
      clockLabelId: "Waktu Pitch",
      periodLabel: "Inning",
      periodLabelId: "Inning",
      shotLabel: "Outs",
      shotLabelId: "Out",
      homeSubLabel: "Balls",
      homeSubLabelId: "Ball",
      awaySubLabel: "Strikes",
      awaySubLabelId: "Strike",
    },
    cricket: {
      homeLabel: "Home Runs",
      homeLabelId: "Run Home",
      awayLabel: "Target / Opp",
      awayLabelId: "Target / Lawan",
      clockLabel: "Match Clock",
      clockLabelId: "Waktu Laga",
      periodLabel: "Innings",
      periodLabelId: "Innings",
      shotLabel: "Extras",
      shotLabelId: "Ekstra",
      homeSubLabel: "Wickets",
      homeSubLabelId: "Wicket",
      awaySubLabel: "Overs",
      awaySubLabelId: "Over",
      wideScoreBoxes: true,
    },
    hockey: {
      homeLabel: "Home Goals",
      homeLabelId: "Gol Home",
      awayLabel: "Away Goals",
      awayLabelId: "Gol Away",
      clockLabel: "Period Clock",
      clockLabelId: "Waktu Babak",
      periodLabel: "Period",
      periodLabelId: "Babak",
      shotLabel: "Power Play",
      shotLabelId: "Power Play",
      homeSubLabel: "Home Penalty",
      homeSubLabelId: "Penalti Home",
      awaySubLabel: "Away Penalty",
      awaySubLabelId: "Penalti Away",
    },
    judo: {
      homeLabel: "White Score",
      homeLabelId: "Skor Putih",
      awayLabel: "Blue Score",
      awayLabelId: "Skor Biru",
      clockLabel: "Match Time",
      clockLabelId: "Waktu Laga",
      periodLabel: "Golden Score",
      periodLabelId: "Babak",
      shotLabel: "Osaekomi",
      shotLabelId: "Osaekomi",
      homeSubLabel: "White Shido",
      homeSubLabelId: "Shido Putih",
      awaySubLabel: "Blue Shido",
      awaySubLabelId: "Shido Biru",
    },
    boxing: {
      homeLabel: "Red Corner",
      homeLabelId: "Sudut Merah",
      awayLabel: "Blue Corner",
      awayLabelId: "Sudut Biru",
      clockLabel: "Round Clock",
      clockLabelId: "Waktu Ronde",
      periodLabel: "Round",
      periodLabelId: "Ronde",
      shotLabel: "Count / Rest",
      shotLabelId: "Hitungan",
      homeSubLabel: "Red KD",
      homeSubLabelId: "KD Merah",
      awaySubLabel: "Blue KD",
      awaySubLabelId: "KD Biru",
    },
  };

  const cfg =
    TEAM_ROI_CONFIG[sport as keyof typeof TEAM_ROI_CONFIG] ||
    TEAM_ROI_CONFIG.basketball;

  return [
    {
      id: "homeScore",
      label: cfg.homeLabel,
      labelId: cfg.homeLabelId,
      enabled: true,
      x: cfg.wideScoreBoxes ? 14.5 : 15.6,
      y: 20.6,
      w: cfg.wideScoreBoxes ? 19.6 : 17.8,
      h: 20.8,
      color: "#ef4444",
      channel: "red",
      threshold: 110,
      autoThreshold: true,
      dilate: 1,
      allowColon: false,
      allowDecimal: false,
      timeFormat: "none",
    },
    {
      id: "awayScore",
      label: cfg.awayLabel,
      labelId: cfg.awayLabelId,
      enabled: true,
      x: cfg.wideScoreBoxes ? 65.9 : 66.6,
      y: 20.6,
      w: cfg.wideScoreBoxes ? 19.6 : 17.8,
      h: 20.8,
      color: "#f59e0b",
      channel: "amber",
      threshold: 110,
      autoThreshold: true,
      dilate: 1,
      allowColon: false,
      allowDecimal: false,
      timeFormat: "none",
    },
    {
      id: "clock",
      label: cfg.clockLabel,
      labelId: cfg.clockLabelId,
      enabled: true,
      x: 36.2,
      y: 18.2,
      w: 27.6,
      h: 17.8,
      color: "#10b981",
      channel: "red",
      threshold: 110,
      autoThreshold: true,
      dilate: 1,
      allowColon: true,
      allowDecimal: true,
      timeFormat: "mm:ss",
      autoTimeFormat: true,
    },
    {
      id: "period",
      label: cfg.periodLabel,
      labelId: cfg.periodLabelId,
      enabled: true,
      x: 46.8,
      y: 47.0,
      w: 6.4,
      h: 14.2,
      color: "#38bdf8",
      channel: "amber",
      threshold: 110,
      autoThreshold: true,
      dilate: 1,
      allowColon: false,
      allowDecimal: false,
      timeFormat: "none",
    },
    {
      id: "shotClock",
      label: cfg.shotLabel,
      labelId: cfg.shotLabelId,
      enabled: true,
      x: 44.0,
      y: 71.6,
      w: 12.0,
      h: 14.8,
      color: "#a855f7",
      channel: "red",
      threshold: 110,
      autoThreshold: true,
      dilate: 1,
      allowColon: false,
      allowDecimal: false,
      timeFormat: "none",
    },
    {
      id: "homeFouls",
      label: cfg.homeSubLabel,
      labelId: cfg.homeSubLabelId,
      enabled: true,
      x: 19.6,
      y: 59.2,
      w: 9.8,
      h: 13.6,
      color: "#ec4899",
      channel: "green",
      threshold: 110,
      autoThreshold: true,
      dilate: 1,
      allowColon: false,
      allowDecimal: false,
      timeFormat: "none",
    },
    {
      id: "awayFouls",
      label: cfg.awaySubLabel,
      labelId: cfg.awaySubLabelId,
      enabled: true,
      x: 70.6,
      y: 59.2,
      w: 9.8,
      h: 13.6,
      color: "#14b8a6",
      channel: "green",
      threshold: 110,
      autoThreshold: true,
      dilate: 1,
      allowColon: false,
      allowDecimal: false,
      timeFormat: "none",
    },
  ];
}

export function sanitizeFieldKey(name: string, fallback = "roi"): string {
  const words = name
    .trim()
    .replace(/[^a-zA-Z0-9\s_]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return fallback;
  let camel = words
    .map((w, idx) =>
      idx === 0
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    )
    .join("");
  if (/^[0-9]/.test(camel)) camel = `f_${camel}`;
  return camel.slice(0, 32) || fallback;
}

export function parseVenueProfilesJson(raw: string): VenueProfile[] {
  try {
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list.filter(
      (p): p is VenueProfile =>
        Boolean(p) &&
        typeof p.id === "string" &&
        typeof p.name === "string" &&
        Array.isArray(p.rois) &&
        p.rois.length > 0
    );
  } catch {
    return [];
  }
}
