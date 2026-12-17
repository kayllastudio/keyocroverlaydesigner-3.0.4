import { Pause, Play } from "lucide-react";
import type { AppLang } from "../types";
import { isRaceSport } from "../lib/presets";
import type { SimulatorState } from "../lib/scoreboardSimulator";
import { I18N } from "../lib/i18n";

interface SimulatorControlsProps {
  lang: AppLang;
  simState: SimulatorState;
  onUpdateSim: (updater: (prev: SimulatorState) => SimulatorState) => void;
}

export function SimulatorControls({
  lang,
  simState,
  onUpdateSim,
}: SimulatorControlsProps) {
  const t = I18N[lang];

  const teamConfig = (() => {
    switch (simState.sport) {
      case "badminton":
        return {
          leftLabel: "P-A",
          rightLabel: "P-B",
          increments: [1, 2],
          resetVal: 15,
          resetLabel: "15s Reset",
          maxPeriod: 3,
        };
      case "baseball":
        return {
          leftLabel: "HOME",
          rightLabel: "GUEST",
          increments: [1, 2, 3],
          resetVal: 18,
          resetLabel: "18s Pitch",
          maxPeriod: 9,
        };
      case "cricket":
        return {
          leftLabel: "RUNS",
          rightLabel: "TARGET",
          increments: [1, 4, 6],
          resetVal: 0,
          resetLabel: "Reset Extras",
          maxPeriod: 2,
        };
      case "hockey":
        return {
          leftLabel: "HOME",
          rightLabel: "GUEST",
          increments: [1],
          resetVal: 90,
          resetLabel: "PP 90s",
          maxPeriod: 3,
        };
      case "judo":
        return {
          leftLabel: "SHIRO",
          rightLabel: "AO",
          increments: [1, 10],
          resetVal: 20,
          resetLabel: "20s Hold",
          maxPeriod: 3,
        };
      case "boxing":
        return {
          leftLabel: "RED",
          rightLabel: "BLUE",
          increments: [1, 2, 3],
          resetVal: 10,
          resetLabel: "10s Count",
          maxPeriod: 12,
        };
      default:
        return {
          leftLabel: "HOME",
          rightLabel: "GUEST",
          increments: [1, 2, 3],
          resetVal: 24,
          resetLabel: "24s Reset",
          maxPeriod: 4,
        };
    }
  })();

  return (
    <div className="skin-panel flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-lg border border-zinc-300 dark:border-zinc-800 px-3 py-2 sm:px-3.5 sm:py-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onUpdateSim((s) => ({ ...s, running: !s.running }))}
          className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 px-2.5 py-1 text-[10px] font-semibold text-white dark:text-zinc-950 whitespace-nowrap"
        >
          {simState.running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{simState.running ? t.pauseClock : t.runClock}</span>
        </button>

        {isRaceSport(simState.sport) ? (
          <button
            type="button"
            onClick={() => onUpdateSim((s) => ({ ...s, clockSeconds: 0 }))}
            className="rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            00:00.00
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onUpdateSim((s) => ({ ...s, shotClock: teamConfig.resetVal }))}
              className="rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              {teamConfig.resetLabel}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSim((s) => ({
                  ...s,
                  period: s.period >= teamConfig.maxPeriod ? 1 : s.period + 1,
                }))
              }
              className="rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-1 text-[10px] font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              {t.nextPeriod}
            </button>
          </>
        )}
      </div>

      {simState.sport === "race" || simState.sport === "cycling" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => ({
                ...s,
                homeScore: s.homeScore >= s.awayScore ? 1 : s.homeScore + 1,
              }))
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            +1 Lap
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => ({
                ...s,
                shotClock: (s.shotClock % 30) + 1,
                period: ((s.period + 2) % 30) + 1,
                homeFouls: ((s.homeFouls + 3) % 30) + 1,
              }))
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {simState.sport === "cycling" ? "Cycle Riders" : "Cycle Cars"}
          </button>
        </div>
      ) : simState.sport === "run_race" ||
        simState.sport === "swimming" ||
        simState.sport === "rowing" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => ({
                ...s,
                homeScore: s.homeScore >= 12 ? 1 : s.homeScore + 1,
              }))
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            +1 Heat
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => ({
                ...s,
                awayScore:
                  s.sport === "swimming"
                    ? s.awayScore >= 1500
                      ? 50
                      : s.awayScore === 50
                      ? 100
                      : s.awayScore === 100
                      ? 200
                      : s.awayScore === 200
                      ? 400
                      : s.awayScore === 400
                      ? 800
                      : 1500
                    : s.sport === "rowing"
                    ? s.awayScore >= 2000
                      ? 500
                      : s.awayScore + 500
                    : s.awayScore >= 5000
                    ? 100
                    : s.awayScore < 400
                    ? s.awayScore + 100
                    : s.awayScore === 400
                    ? 800
                    : s.awayScore === 800
                    ? 1500
                    : 5000,
              }))
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            Next Dist
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => {
                const maxId = s.sport === "run_race" ? 99 : 8;
                return {
                  ...s,
                  shotClock: (s.shotClock % maxId) + 1,
                  period: ((s.period + 1) % maxId) + 1,
                  homeFouls: ((s.homeFouls + 2) % maxId) + 1,
                };
              })
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            Cycle 1-2-3
          </button>
        </div>
      ) : simState.sport === "horse_racing" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => ({
                ...s,
                homeScore: s.homeScore >= 12 ? 1 : s.homeScore + 1,
              }))
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            +1 Race
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => ({
                ...s,
                awayScore: s.awayScore >= 2400 ? 1000 : s.awayScore + 200,
              }))
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            +200m
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSim((s) => ({
                ...s,
                shotClock: (s.shotClock % 12) + 1,
                period: ((s.period + 1) % 12) + 1,
                homeFouls: ((s.homeFouls + 2) % 12) + 1,
              }))
            }
            className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            Cycle 1-2-3
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-300 mr-1">
              {teamConfig.leftLabel}
            </span>
            {teamConfig.increments.map((pts) => (
              <button
                key={pts}
                type="button"
                onClick={() =>
                  onUpdateSim((s) => ({ ...s, homeScore: s.homeScore + pts }))
                }
                className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                +{pts}
              </button>
            ))}
          </div>
          <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700" />
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 mr-1">
              {teamConfig.rightLabel}
            </span>
            {teamConfig.increments.map((pts) => (
              <button
                key={pts}
                type="button"
                onClick={() =>
                  onUpdateSim((s) => ({ ...s, awayScore: s.awayScore + pts }))
                }
                className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 font-mono text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                +{pts}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
