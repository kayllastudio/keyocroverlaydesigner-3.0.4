import type { AppLang } from "../types";
import { I18N } from "../lib/i18n";
import { useOnlineStatus } from "../hooks/usePWAInstall";

export function OfflineIndicator({ lang }: { lang: AppLang }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-200 shadow-lg">
      {I18N[lang].offlineNotice}
    </div>
  );
}
