import { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import type { AppLang } from "../types";
import { usePWAInstall } from "../hooks/usePWAInstall";

export function PWAInstallButton({
  lang,
  compact = false,
}: {
  lang: AppLang;
  compact?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={install}
        className={`inline-flex items-center gap-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 font-semibold text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 ${
          compact ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-[11px]"
        }`}
      >
        <Download className="h-3 w-3" />
        <span>{lang === "id" ? "Install di Android / HP" : "Install App"}</span>
      </button>
    );
  }

  if (compact) return null;

  const isId = lang === "id";
  const buttonLabel = isIOS
    ? isId
      ? "Install di iOS"
      : "Install on iOS"
    : isId
    ? "Cara Install Offline HP"
    : "Install Mobile PWA";

  const modalTitle = isIOS
    ? isId
      ? "Pasang di Layar Utama iPhone / iPad"
      : "Install on iPhone / iPad"
    : isId
    ? "Install Aplikasi Offline di Android (PWA)"
    : "Install Offline Mobile App (PWA)";

  return (
    <>
      <button
        type="button"
        data-testid="pwa-guide-btn"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-1.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-3 w-3 text-zinc-400" />
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-xl space-y-3">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {modalTitle}
              </h3>
              <button
                type="button"
                aria-label={isId ? "Tutup panduan" : "Close guide"}
                onClick={() => setShowGuide(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-decimal pl-4 space-y-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                <li>{isId ? "Buka halaman ini di browser Safari." : "Open this page in Safari."}</li>
                <li>{isId ? "Ketuk tombol Share (kotak panah ke atas)." : "Tap the Share button."}</li>
                <li>
                  {isId
                    ? "Gulir ke bawah lalu pilih Add to Home Screen."
                    : "Scroll down and tap Add to Home Screen."}
                </li>
              </ol>
            ) : (
              <ol className="list-decimal pl-4 space-y-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                <li>
                  {isId
                    ? "Buka URL halaman ini di Google Chrome Android (gunakan HTTPS atau localhost)."
                    : "Open this page URL in Android Google Chrome."}
                </li>
                <li>
                  {isId
                    ? "Ketuk ikon menu ⋮ di pojok kanan atas browser Chrome."
                    : "Tap the ⋮ menu icon in the top-right corner of Chrome."}
                </li>
                <li>
                  {isId
                    ? "Pilih Tambahkan ke Layar Utama (Add to Home Screen) atau Install App."
                    : "Choose Add to Home Screen or Install App."}
                </li>
                <li>
                  {isId
                    ? "Setelah terpasang, generator lisensi dapat dijalankan 100% offline tanpa internet."
                    : "Once installed, the license generator works 100% offline."}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded bg-zinc-900 dark:bg-zinc-100 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950 hover:opacity-90"
            >
              {isId ? "Tutup" : "Close"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
