import { Maximize2, Minus, Plus, Scan } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { useEditorStore } from '@/store/editorStore';

export function ZoomDock() {
  const zoom = useEditorStore((state) => state.camera.zoom);
  const zoomBy = useEditorStore((state) => state.zoomBy);
  const fitAll = useEditorStore((state) => state.fitAll);
  const actualSize = useEditorStore((state) => state.actualSize);

  return (
    <div
      className="zoom-dock"
      data-hud
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <IconButton label="缩小" size="sm" tooltip="缩小 (−)" onClick={() => zoomBy(1 / 1.2)}>
        <Minus size={15} />
      </IconButton>
      <button
        type="button"
        className="zoom-dock__value"
        onClick={actualSize}
        aria-label="缩放到 100%"
        data-tooltip="实际大小 (1)"
      >
        {Math.round(zoom * 100)}%
      </button>
      <IconButton label="放大" size="sm" tooltip="放大 (+)" onClick={() => zoomBy(1.2)}>
        <Plus size={15} />
      </IconButton>
      <span className="zoom-dock__divider" />
      <IconButton label="显示全部框架" size="sm" tooltip="全览 (0)" onClick={() => fitAll()}>
        <Scan size={15} />
      </IconButton>
      <IconButton label="实际大小" size="sm" tooltip="实际大小 (1)" onClick={actualSize}>
        <Maximize2 size={14} />
      </IconButton>
    </div>
  );
}
