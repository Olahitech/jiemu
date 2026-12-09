import { ArrowUpRight, Network, Plus, Route } from 'lucide-react';
import {
  getPathStepForObject,
  getVisibleMindmapNodes,
  MINDMAP_DIRECTION_LABELS,
  type MindmapObject,
} from '@jiemu/core';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';
import { isSelected, useEditorStore } from '@/store/editorStore';

function MindmapNavItem({
  object,
  onOpen,
}: {
  object: MindmapObject;
  onOpen: () => void;
}) {
  const selection = useEditorStore((state) => state.selection);
  const setSelection = useEditorStore((state) => state.setSelection);
  const focusObject = useEditorStore((state) => state.focusObject);
  const addObjectToPath = useEditorStore((state) => state.addObjectToPath);
  const project = useEditorStore((state) => state.project);
  const selected = isSelected(selection, 'object', object.id);
  const visible = getVisibleMindmapNodes(object.map).length;
  const onPath = project ? Boolean(getPathStepForObject(project, object.id)) : false;

  return (
    <li
      className={cn(
        'mindmap-nav__item',
        selected && 'is-selected',
        object.hidden && 'is-hidden',
      )}
    >
      <button
        type="button"
        className="mindmap-nav__main"
        aria-pressed={selected}
        onClick={() => {
          setSelection({ type: 'object', id: object.id });
          focusObject(object.id);
        }}
        onDoubleClick={onOpen}
      >
        <span className="mindmap-nav__icon">
          <Network size={15} />
        </span>
        <span className="mindmap-nav__text">
          <strong>{object.name}</strong>
          <small>
            {MINDMAP_DIRECTION_LABELS[object.map.direction]} ·{' '}
            {object.map.nodes.length} 个主题
            {visible !== object.map.nodes.length ? ` · ${visible} 个可见` : ''}
          </small>
        </span>
      </button>
      <div className="mindmap-nav__actions">
        {onPath ? (
          <span className="mindmap-nav__badge" title="已在镜头路径中">
            <Route size={11} />
            路径
          </span>
        ) : (
          <IconButton
            label={`将 ${object.name} 加入路径`}
            tooltip="加入路径"
            size="sm"
            onClick={() => addObjectToPath(object.id)}
          >
            <Route size={13} />
          </IconButton>
        )}
        <IconButton
          label={`打开脑图 ${object.name}`}
          tooltip="打开脑图"
          size="sm"
          onClick={onOpen}
        >
          <ArrowUpRight size={14} />
        </IconButton>
      </div>
    </li>
  );
}

export function MindmapsPanel() {
  const project = useEditorStore((state) => state.project);
  const addMindmap = useEditorStore((state) => state.addMindmap);
  const openMindmap = useEditorStore((state) => state.openMindmap);

  if (!project) return null;

  const mindmaps = project.objects.filter(
    (object): object is MindmapObject => object.type === 'mindmap',
  );
  const pathCount = project.path.filter((step) => step.target.type === 'object').length;

  return (
    <>
      <header className="frames-panel__header">
        <div>
          <span className="frames-panel__eyebrow">MIND MAP</span>
          <h2 className="frames-panel__title">脑图</h2>
        </div>
        <div className="frames-panel__actions">
          <IconButton
            label="新建双向脑图"
            tooltip="新建双向脑图 (M)"
            size="sm"
            onClick={() => addMindmap({ direction: 'both' })}
          >
            <Plus size={16} />
          </IconButton>
          <IconButton
            label="新建向右脑图"
            tooltip="新建向右脑图"
            size="sm"
            onClick={() => addMindmap({ direction: 'right' })}
          >
            <Network size={16} />
          </IconButton>
        </div>
      </header>

      <div className="frames-panel__scroll">
        {mindmaps.length === 0 ? (
          <div className="frames-panel__empty">
            <span className="frames-panel__empty-icon">
              <Network size={20} />
            </span>
            <p>还没有脑图。</p>
            <p className="mindmap-nav__hint">
              把大纲、流程和灵感整理成一棵树，双击对象即可进入全屏编辑。
            </p>
            <Button
              variant="soft"
              size="sm"
              leadingIcon={<Plus size={15} />}
              onClick={() => addMindmap({ direction: 'both' })}
            >
              新建双向脑图
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={<Network size={15} />}
              onClick={() => addMindmap({ direction: 'right' })}
            >
              新建向右脑图
            </Button>
          </div>
        ) : (
          <ul className="mindmap-nav">
            {mindmaps.map((object) => (
              <MindmapNavItem
                key={object.id}
                object={object}
                onOpen={() => openMindmap(object.id)}
              />
            ))}
          </ul>
        )}
      </div>

      <footer className="frames-panel__footer">
        <p className="frames-panel__hint">
          <Network size={13} />
          双击打开脑图 · {pathCount} 个对象镜头
        </p>
      </footer>
    </>
  );
}
