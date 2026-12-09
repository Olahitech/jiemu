import { useState } from 'react';
import {
  Crosshair,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Lock,
  LockOpen,
  Network,
  Shapes,
  Type as TypeIcon,
} from 'lucide-react';
import { SHAPE_KIND_LABELS, type SceneObject } from '@jiemu/core';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';
import { isSelected, useEditorStore } from '@/store/editorStore';

const TYPE_LABEL: Record<SceneObject['type'], string> = {
  text: '文本',
  shape: '形状',
  image: '图片',
  mindmap: '脑图',
};

function ObjectIcon({ type }: { type: SceneObject['type'] }) {
  if (type === 'text') return <TypeIcon size={14} />;
  if (type === 'shape') return <Shapes size={14} />;
  if (type === 'mindmap') return <Network size={14} />;
  return <ImageIcon size={14} />;
}

export function LayersPanel() {
  const project = useEditorStore((state) => state.project);
  const selection = useEditorStore((state) => state.selection);
  const setSelection = useEditorStore((state) => state.setSelection);
  const toggleSelection = useEditorStore((state) => state.toggleSelection);
  const updateObject = useEditorStore((state) => state.updateObject);
  const moveObjectToIndex = useEditorStore((state) => state.moveObjectToIndex);
  const focusObject = useEditorStore((state) => state.focusObject);
  const openMindmap = useEditorStore((state) => state.openMindmap);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  if (!project) return null;

  const layers = [...project.objects].reverse();
  const frameName = (frameId: string | null) =>
    frameId ? (project.frames.find((frame) => frame.id === frameId)?.name ?? '自由对象') : '自由对象';

  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const targetIndex = project.objects.findIndex((object) => object.id === targetId);
    if (targetIndex >= 0) moveObjectToIndex(dragId, targetIndex);
    setDragId(null);
    setOverId(null);
  };

  const toggleHidden = (object: SceneObject) => {
    updateObject(object.id, { hidden: !object.hidden });
    if (!object.hidden && selection?.type === 'object' && selection.ids.includes(object.id)) {
      const ids = selection.ids.filter((id) => id !== object.id);
      setSelection(
        ids.length > 0
          ? { type: 'object', id: ids.includes(selection.id) ? selection.id : ids[0]!, ids }
          : null,
      );
    }
  };

  return (
    <>
      <header className="frames-panel__header">
        <div>
          <span className="frames-panel__eyebrow">LAYERS</span>
          <h2 className="frames-panel__title">图层</h2>
        </div>
        <span className="layers-panel__count">{layers.length}</span>
      </header>

      <div className="frames-panel__scroll">
        {layers.length === 0 ? (
          <div className="frames-panel__empty">
            <span className="frames-panel__empty-icon">
              <Layers size={20} />
            </span>
            <p>画布上还没有对象。</p>
            <p className="layers-panel__hint">用左侧工具栏添加文本、形状或图片。</p>
          </div>
        ) : (
          <ul className="layer-list">
            {layers.map((object) => {
              const selected = isSelected(selection, 'object', object.id);
              return (
                <li
                  key={object.id}
                  className={cn(
                    'layer-item',
                    selected && 'is-selected',
                    object.hidden && 'is-hidden',
                    object.locked && 'is-locked',
                    dragId === object.id && 'is-dragging',
                    overId === object.id && dragId !== object.id && 'is-drop-target',
                  )}
                  draggable
                  onDragStart={(event) => {
                    setDragId(object.id);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', object.id);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setOverId(object.id);
                  }}
                  onDragLeave={() => {
                    setOverId((current) => (current === object.id ? null : current));
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    dropOn(object.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                >
                  <span className="layer-item__grip" aria-hidden="true">
                    <GripVertical size={13} />
                  </span>
                  <button
                    type="button"
                    className="layer-item__main"
                    aria-pressed={selected}
                    onClick={(event) => {
                      if (event.shiftKey) toggleSelection('object', object.id);
                      else setSelection({ type: 'object', id: object.id });
                    }}
                    onDoubleClick={() =>
                      object.type === 'mindmap' ? openMindmap(object.id) : focusObject(object.id)
                    }
                  >
                    <span className="layer-item__icon">
                      <ObjectIcon type={object.type} />
                    </span>
                    <span className="layer-item__text">
                      <strong>{object.name}</strong>
                      <small>
                        {frameName(object.frameId)} ·{' '}
                        {object.type === 'shape'
                          ? SHAPE_KIND_LABELS[object.shape]
                          : TYPE_LABEL[object.type]}
                      </small>
                    </span>
                  </button>
                  <div className="layer-item__actions">
                    <IconButton
                      label={`定位到 ${object.name}`}
                      tooltip="定位到画布"
                      size="sm"
                      onClick={() => focusObject(object.id)}
                    >
                      <Crosshair size={13} />
                    </IconButton>
                    <IconButton
                      label={object.locked ? `解锁 ${object.name}` : `锁定 ${object.name}`}
                      tooltip={object.locked ? '解锁' : '锁定'}
                      size="sm"
                      active={object.locked}
                      onClick={() => updateObject(object.id, { locked: !object.locked })}
                    >
                      {object.locked ? <Lock size={13} /> : <LockOpen size={13} />}
                    </IconButton>
                    <IconButton
                      label={object.hidden ? `显示 ${object.name}` : `隐藏 ${object.name}`}
                      tooltip={object.hidden ? '显示' : '隐藏'}
                      size="sm"
                      active={object.hidden}
                      onClick={() => toggleHidden(object)}
                    >
                      {object.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                    </IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="frames-panel__footer">
        <p className="frames-panel__hint">
          <Layers size={13} />
          拖拽调整层级 · 双击定位，脑图双击直接编辑
        </p>
      </footer>
    </>
  );
}
