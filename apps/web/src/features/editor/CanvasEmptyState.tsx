import { Frame, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useEditorStore } from '@/store/editorStore';

export function CanvasEmptyState() {
  const addFrame = useEditorStore((state) => state.addFrame);

  return (
    <div
      className="canvas-empty"
      data-hud
      onPointerDown={(event) => event.stopPropagation()}
    >
      <span className="canvas-empty__icon">
        <Frame size={22} />
      </span>
      <h2>画布还是空的</h2>
      <p>先放一个框架，它会是演示的第一个镜头。</p>
      <Button variant="primary" leadingIcon={<Plus size={16} />} onClick={() => addFrame()}>
        创建第一个框架
      </Button>
    </div>
  );
}
