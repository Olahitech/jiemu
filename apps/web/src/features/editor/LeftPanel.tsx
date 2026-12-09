import { Layers, Network, Route } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useUIStore } from '@/store/uiStore';
import { FramesPanel } from './FramesPanel';
import { LayersPanel } from './LayersPanel';
import { MindmapsPanel } from './MindmapsPanel';

export function LeftPanel() {
  const open = useUIStore((state) => state.framesOpen);
  const tab = useUIStore((state) => state.panelTab);
  const setPanelTab = useUIStore((state) => state.setPanelTab);

  if (!open) return null;

  return (
    <aside className="frames-panel left-panel" aria-label="左侧面板">
      <div className="panel-tabs" role="tablist" aria-label="左侧面板视图">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'path'}
          className={cn('panel-tab', tab === 'path' && 'is-active')}
          onClick={() => setPanelTab('path')}
        >
          <Route size={14} />
          镜头
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'layers'}
          className={cn('panel-tab', tab === 'layers' && 'is-active')}
          onClick={() => setPanelTab('layers')}
        >
          <Layers size={14} />
          图层
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'mindmaps'}
          className={cn('panel-tab', tab === 'mindmaps' && 'is-active')}
          onClick={() => setPanelTab('mindmaps')}
        >
          <Network size={14} />
          脑图
        </button>
      </div>

      {tab === 'path' ? <FramesPanel /> : tab === 'layers' ? <LayersPanel /> : <MindmapsPanel />}
    </aside>
  );
}
