import React from "react";
import { GripVertical } from "lucide-react";

interface DraggablePanelProps {
  panelId: string;
  title?: string;
  draggingId: string | null;
  dragOverId: string | null;
  onDragStartPanel: (panelId: string) => void;
  onDragOverPanel: (panelId: string) => void;
  onDropPanel: (targetId: string) => void;
  onDragEndPanel: () => void;
  className?: string;
  style?: React.CSSProperties;
  handlePosition?: "top" | "corner";
  testId?: string;
  children: React.ReactNode;
}

export const DraggablePanel: React.FC<DraggablePanelProps> = ({
  panelId,
  title,
  draggingId,
  dragOverId,
  onDragStartPanel,
  onDragOverPanel,
  onDropPanel,
  onDragEndPanel,
  className = "",
  style,
  handlePosition = "top",
  testId,
  children,
}) => {
  const isDragging = draggingId === panelId;
  const isDropTarget = dragOverId === panelId && draggingId !== null && draggingId !== panelId;

  const handleDragStart = (e: React.DragEvent<HTMLElement>) => {
    e.dataTransfer.effectAllowed = "move";
    try {
      e.dataTransfer.setData("text/plain", panelId);
    } catch {
      // ignore synthetic drag events without full DataTransfer
    }
    onDragStartPanel(panelId);
  };

  return (
    <div
      data-testid={testId || `draggable-panel-${panelId}`}
      data-panel-id={panelId}
      style={style}
      onDragOver={(e) => {
        if (!draggingId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragOverPanel(panelId);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDropPanel(panelId);
      }}
      className={`relative transition-shadow ${
        isDragging ? "opacity-60" : ""
      } ${
        isDropTarget ? "ring-2 ring-sky-400/80 ring-offset-1 ring-offset-transparent" : ""
      } ${className}`}
    >
      {handlePosition === "top" ? (
        <div
          draggable
          onDragStart={handleDragStart}
          onDragEnd={onDragEndPanel}
          data-testid={`panel-drag-handle-${panelId}`}
          title={`Drag to reposition ${title || panelId} panel`}
          aria-label={`Drag handle for ${title || panelId} panel`}
          className="flex items-center justify-between gap-2 px-2.5 py-1 border-b border-[var(--skin-border)] bg-[var(--skin-subpanel-bg)]/85 text-[10px] text-[var(--skin-muted)] cursor-grab active:cursor-grabbing select-none shrink-0"
        >
          <span className="inline-flex items-center gap-1.5 font-medium tracking-wide uppercase">
            <GripVertical className="w-3 h-3 text-sky-400/80" />
            <span className="text-[var(--skin-text)]/85">{title || panelId}</span>
          </span>
          <span className="text-[9px] opacity-60">Drag</span>
        </div>
      ) : (
        <button
          type="button"
          draggable
          onDragStart={handleDragStart}
          onDragEnd={onDragEndPanel}
          data-testid={`panel-drag-handle-${panelId}`}
          title={`Drag to reposition ${title || panelId} panel`}
          aria-label={`Drag handle for ${title || panelId} panel`}
          className="absolute top-1.5 right-1.5 z-20 inline-flex items-center gap-0.5 rounded border border-[var(--skin-border)] bg-[var(--skin-subpanel-bg)]/90 px-1.5 py-0.5 text-[9px] text-[var(--skin-muted)] hover:text-sky-300 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-2.5 h-2.5 text-sky-400/80" />
        </button>
      )}
      {children}
    </div>
  );
};
