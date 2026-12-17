export type WorkspacePageKey =
  | "designer"
  | "controller"
  | "studio"
  | "feeds"
  | "settings";

export const DEFAULT_PAGE_PANELS: Record<WorkspacePageKey, string[]> = {
  designer: ["toolbox", "canvas", "layers"],
  controller: ["slots", "workspace"],
  studio: ["viewport", "sidebar"],
  feeds: ["integrations", "network", "logs"],
  settings: ["license", "general", "profiles"],
};

export function reorderPanelList(
  order: readonly string[],
  sourceId: string,
  targetId: string
): string[] {
  if (!sourceId || !targetId || sourceId === targetId) return [...order];
  const fromIdx = order.indexOf(sourceId);
  const toIdx = order.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return [...order];
  const next = [...order];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function normalizePanelOrder(
  saved: unknown,
  defaults: readonly string[]
): string[] {
  if (!Array.isArray(saved)) return [...defaults];
  const validSaved = saved.filter(
    (id): id is string => typeof id === "string" && defaults.includes(id)
  );
  const unique = Array.from(new Set(validSaved));
  for (const defId of defaults) {
    if (!unique.includes(defId)) unique.push(defId);
  }
  return unique;
}

export function loadPagePanelOrder(page: WorkspacePageKey): string[] {
  const defaults = DEFAULT_PAGE_PANELS[page];
  if (typeof window === "undefined") return [...defaults];
  try {
    const raw = window.localStorage.getItem(`keyscore_panel_order_${page}`);
    if (!raw) return [...defaults];
    return normalizePanelOrder(JSON.parse(raw), defaults);
  } catch {
    return [...defaults];
  }
}

export function savePagePanelOrder(
  page: WorkspacePageKey,
  order: readonly string[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `keyscore_panel_order_${page}`,
      JSON.stringify(normalizePanelOrder(order, DEFAULT_PAGE_PANELS[page]))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clampSidebarWidthPx(widthPx: number, min = 240, max = 560): number {
  if (!Number.isFinite(widthPx)) return min;
  return Math.max(min, Math.min(max, Math.round(widthPx)));
}
