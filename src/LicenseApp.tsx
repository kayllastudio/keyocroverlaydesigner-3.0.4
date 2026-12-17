import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import type { AppLang } from "./types";
import { LicenseGeneratorPanel } from "./components/LicenseGeneratorPanel";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { PWAInstallButton } from "./components/PWAInstallButton";

function resolveInitialLang(): AppLang {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem("keyscore_keygen_lang");
    if (saved === "id" || saved === "en") return saved;
  } catch {
    // Ignore storage errors
  }
  return "en";
}

export default function LicenseApp() {
  const [lang, setLang] = useState<AppLang>(resolveInitialLang);

  useEffect(() => {
    try {
      window.localStorage.setItem("keyscore_keygen_lang", lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-slate-100">
      <header className="border-b border-slate-800 bg-[#0F1623]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shrink-0">
              <KeyRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold tracking-tight text-white truncate">
                KeyScoreOCR License Generator
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {lang === "id"
                  ? "Aplikasi Generator Lisensi Terpisah (Offline)"
                  : "Standalone Offline License Key Utility"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="keygen-lang-select" className="sr-only">
              Language
            </label>
            <select
              id="keygen-lang-select"
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as AppLang)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="en">EN</option>
              <option value="id">ID</option>
            </select>
            <PWAInstallButton lang={lang} />
          </div>
        </div>
      </header>

      <main className="flex-1 py-4 sm:py-6">
        <LicenseGeneratorPanel lang={lang} showInstallButton={false} />
      </main>

      <OfflineIndicator lang={lang} />
    </div>
  );
}
