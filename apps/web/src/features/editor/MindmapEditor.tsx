import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Focus,
  Network,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getMindmapChildren,
  getMindmapNodeTrail,
  layoutMindmap,
  MINDMAP_BRANCH_COLORS,
  MINDMAP_DIRECTION_LABELS,
  type MindmapDirection,
  type MindmapLayoutNode,
  type MindmapObject,
} from '@jiemu/core';
import { Button } from '@/components/ui/Button';
import { ColorField } from '@/components/ui/ColorField';
import { IconButton } from '@/components/ui/IconButton';
import { Kbd } from '@/components/ui/Kbd';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cn } from '@/lib/cn';
import { isTypingTarget } from '@/lib/dom';
import { useEditorStore } from '@/store/editorStore';

const MIN_ZOOM = 0.18;
const MAX_ZOOM = 2.2;
const FIT_PADDING = 92;

interface Point {
  x: number;
  y: number;
}

function connectorPath(parent: MindmapLayoutNode, child: MindmapLayoutNode): string {
  const parentY = parent.y + parent.height / 2;
  const childY = child.y + child.height / 2;
  const left = child.side === 'left';
  const startX = left ? parent.x : parent.x + parent.width;
  const endX = left ? child.x + child.width : child.x;
  const distance = Math.max(28, Math.abs(endX - startX) * 0.48);
  const curve = left ? -distance : distance;
  return `M ${startX} ${parentY} C ${startX + curve} ${parentY}, ${endX - curve} ${childY}, ${endX} ${childY}`;
}

function NoteEditor({
  nodeId,
  value,
  onCommit,
}: {
  nodeId: string;
  value: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [nodeId, value]);

  return (
    <textarea
      className="input input--textarea mindmap-panel__note"
      aria-label="节点备注"
      value={draft}
      rows={5}
      maxLength={4_000}
      placeholder="写下解释、例子或下一步…"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function MindmapNodeView({
  node,
  selected,
  editing,
  dropTarget,
  onSelect,
  onEdit,
  onCommit,
  onCancel,
  onToggleCollapsed,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  node: MindmapLayoutNode;
  selected: boolean;
  editing: boolean;
  dropTarget: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onCommit: (text: string) => void;
  onCancel: () => void;
  onToggleCollapsed: () => void;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragLeave: () => void;
  onDrop: () => void;
}) {
  const [draft, setDraft] = useState(node.text);

  useEffect(() => {
    if (editing) setDraft(node.text);
  }, [editing, node.text]);

  const commit = () => {
    const next = draft.trim() || '未命名主题';
    if (next !== node.text) onCommit(next);
    else onCancel();
  };

  const style = {
    left: node.x,
    top: node.y,
    width: node.width,
    height: node.height,
    '--mm-node-color': node.color,
  } as CSSProperties;

  return (
    <div
      className={cn(
        'mindmap-node',
        node.isRoot && 'is-root',
        selected && 'is-selected',
        editing && 'is-editing',
        dropTarget && 'is-drop-target',
        node.collapsed && 'is-collapsed',
      )}
      style={style}
      role="treeitem"
      aria-selected={selected}
      aria-label={`${node.isRoot ? '根主题' : '主题'}：${node.text || '未命名主题'}`}
      tabIndex={0}
      data-mindmap-node-id={node.id}
      draggable={!editing}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onSelect}
      onDoubleClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onEdit();
      }}
      onDragStart={(event) => {
        event.stopPropagation();
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('application/x-jiemu-mindmap', node.id);
        onDragStart();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'move';
        onDragOver();
      }}
      onDragLeave={onDragLeave}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDrop();
      }}
    >
      {editing ? (
        <textarea
          className="mindmap-node__editor"
          value={draft}
          maxLength={4_000}
          autoFocus
          spellCheck={false}
          aria-label="编辑主题"
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
            event.stopPropagation();
            if (event.key === 'Escape') {
              event.preventDefault();
              setDraft(node.text);
              onCancel();
            } else if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              commit();
            }
          }}
        />
      ) : (
        <>
          <span className="mindmap-node__text">
            {node.text.trim() || '未命名主题'}
          </span>
          {node.note.trim() ? <span className="mindmap-node__note" aria-label="含备注" /> : null}
          {node.collapsed ? (
            <button
              type="button"
              className="mindmap-node__collapse"
              aria-label={`展开 ${node.hiddenDescendants} 个隐藏主题`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                onToggleCollapsed();
              }}
            >
              +{node.hiddenDescendants}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

function MindmapEditorInner({ object }: { object: MindmapObject }) {
  const objectId = object.id;
  const selectedId = useEditorStore((state) => state.mindmapSelectedId);
  const editingId = useEditorStore((state) => state.mindmapEditingId);
  const closeMindmap = useEditorStore((state) => state.closeMindmap);
  const selectMindmapNode = useEditorStore((state) => state.selectMindmapNode);
  const setMindmapEditing = useEditorStore((state) => state.setMindmapEditing);
  const updateMindmapNode = useEditorStore((state) => state.updateMindmapNode);
  const addMindmapChild = useEditorStore((state) => state.addMindmapChild);
  const addMindmapSibling = useEditorStore((state) => state.addMindmapSibling);
  const deleteMindmapNode = useEditorStore((state) => state.deleteMindmapNode);
  const moveMindmapNode = useEditorStore((state) => state.moveMindmapNode);
  const setMindmapDirection = useEditorStore((state) => state.setMindmapDirection);
  const colorBranch = useEditorStore((state) => state.colorMindmapBranch);
  const toggleCollapsed = useEditorStore((state) => state.toggleMindmapCollapsed);

  const layout = useMemo(() => layoutMindmap(object.map), [object.map]);

  const stageRef = useRef<HTMLDivElement>(null);
  const fittedObjectRef = useRef<string | null>(null);
  const panDragRef = useRef<{ pointer: Point; pan: Point } | null>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const selectedNode =
    object.map.nodes.find((node) => node.id === selectedId) ??
    object.map.nodes.find((node) => node.id === object.map.rootId);
  const selectedLayout = selectedNode ? layout.nodeById.get(selectedNode.id) : undefined;
  const trail = selectedNode ? getMindmapNodeTrail(object.map, selectedNode.id) : [];
  const selectedChildren = selectedNode ? getMindmapChildren(object.map, selectedNode.id) : [];

  const fitView = useCallback(() => {
    if (stageSize.width === 0 || stageSize.height === 0) return;
    const nextZoom = Math.max(
      MIN_ZOOM,
      Math.min(
        MAX_ZOOM,
        (stageSize.width - FIT_PADDING * 2) / layout.width,
        (stageSize.height - FIT_PADDING * 2) / layout.height,
        1.15,
      ),
    );
    setZoom(nextZoom);
    setPan({
      x: (stageSize.width - layout.width * nextZoom) / 2,
      y: (stageSize.height - layout.height * nextZoom) / 2,
    });
  }, [layout.height, layout.width, stageSize.height, stageSize.width]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setStageSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (stageSize.width === 0 || fittedObjectRef.current === object.id) return;
    fittedObjectRef.current = object.id;
    fitView();
  }, [fitView, object.id, stageSize.width]);

  useEffect(() => {
    fittedObjectRef.current = null;
  }, [objectId]);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const drag = panDragRef.current;
      if (!drag) return;
      setPan({
        x: drag.pan.x + event.clientX - drag.pointer.x,
        y: drag.pan.y + event.clientY - drag.pointer.y,
      });
    };
    const onPointerUp = () => {
      panDragRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (document.querySelector('.modal-backdrop')) return;
      const state = useEditorStore.getState();
      if (!state.mindmapObjectId || state.mindmapObjectId !== objectId) return;
      const selected = state.mindmapSelectedId;
      if (!selected) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        if (state.mindmapEditingId) state.setMindmapEditing(null);
        else state.closeMindmap();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Tab') {
        event.preventDefault();
        state.addMindmapChild(objectId, selected);
        return;
      }
      if (event.key === 'Enter') {
        const object = state.project?.objects.find((item) => item.id === objectId);
        if (object?.type !== 'mindmap') return;
        event.preventDefault();
        if (selected === object.map.rootId) state.addMindmapChild(objectId, selected);
        else state.addMindmapSibling(objectId, selected);
        return;
      }
      if (event.key === 'F2') {
        event.preventDefault();
        state.setMindmapEditing(selected);
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        state.deleteMindmapNode(objectId, selected);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [objectId]);

  const rootId = object.map.rootId;

  const zoomAround = (factor: number, point?: Point) => {
    const origin = point ?? {
      x: stageSize.width / 2,
      y: stageSize.height / 2,
    };
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
    setPan((current) => ({
      x: origin.x - ((origin.x - current.x) * nextZoom) / zoom,
      y: origin.y - ((origin.y - current.y) * nextZoom) / zoom,
    }));
    setZoom(nextZoom);
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    zoomAround(Math.exp(-event.deltaY * 0.0012), {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
  };

  const handleStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('.mindmap-node') || target.closest('button')) return;
    panDragRef.current = {
      pointer: { x: event.clientX, y: event.clientY },
      pan,
    };
    if (editingId) setMindmapEditing(null);
  };

  const commitNodeText = (nodeId: string, text: string) => {
    updateMindmapNode(objectId, nodeId, { text: text.slice(0, 4_000) });
    setMindmapEditing(null);
  };

  const commitDrop = (targetId: string) => {
    if (dragNodeId && dragNodeId !== targetId) {
      moveMindmapNode(objectId, dragNodeId, targetId);
      selectMindmapNode(dragNodeId);
    }
    setDragNodeId(null);
    setDropTargetId(null);
  };

  return (
    <section className="mindmap-editor" aria-label="脑图编辑器">
      <header className="mindmap-editor__bar">
        <div className="mindmap-editor__bar-left">
          <Button
            variant="soft"
            size="sm"
            leadingIcon={<ArrowLeft size={15} />}
            onClick={closeMindmap}
          >
            返回画布
          </Button>
          <span className="mindmap-editor__divider" />
          <span className="mindmap-editor__mark">
            <Network size={16} />
            <span>
              <em>MIND MAP</em>
              <strong>{object.name}</strong>
            </span>
          </span>
          <span className="mindmap-editor__count">
            {object.map.nodes.length} 个主题 · {layout.nodes.length} 个可见
          </span>
        </div>

        <div className="mindmap-editor__bar-center">
          <SegmentedControl<MindmapDirection>
            label="脑图展开方向"
            compact
            value={object.map.direction}
            options={[
              { value: 'both', label: MINDMAP_DIRECTION_LABELS.both },
              { value: 'right', label: MINDMAP_DIRECTION_LABELS.right },
            ]}
            onChange={(direction) => setMindmapDirection(objectId, direction)}
          />
        </div>

        <div className="mindmap-editor__bar-right">
          <div className="mindmap-editor__zoom">
            <IconButton
              label="缩小脑图"
              tooltip="缩小"
              size="sm"
              onClick={() => zoomAround(1 / 1.2)}
            >
              <ZoomOut size={15} />
            </IconButton>
            <button
              type="button"
              className="mindmap-editor__zoom-value"
              aria-label="缩放到 100%"
              onClick={() => zoomAround(1 / zoom)}
            >
              {Math.round(zoom * 100)}%
            </button>
            <IconButton
              label="放大脑图"
              tooltip="放大"
              size="sm"
              onClick={() => zoomAround(1.2)}
            >
              <ZoomIn size={15} />
            </IconButton>
            <IconButton
              label="适配窗口"
              tooltip="适配窗口"
              size="sm"
              onClick={fitView}
            >
              <Focus size={15} />
            </IconButton>
          </div>
          <Button
            variant="primary"
            size="sm"
            leadingIcon={<Plus size={15} />}
            onClick={() => addMindmapChild(objectId, selectedNode?.id ?? rootId)}
          >
            子主题
          </Button>
        </div>
      </header>

      <div className="mindmap-editor__body">
        <main
          ref={stageRef}
          className={cn(
            'mindmap-stage',
            panDragRef.current && 'is-panning',
            dragNodeId && 'is-dragging-node',
          )}
          onWheel={handleWheel}
          onPointerDown={handleStagePointerDown}
        >
          <div className="mindmap-stage__grid" aria-hidden="true" />
          <div
            className="mindmap-stage__world"
            role="tree"
            aria-label={`${object.name} 节点`}
            style={{
              width: layout.width,
              height: layout.height,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            <svg
              className="mindmap-stage__links"
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              aria-hidden="true"
            >
              {layout.nodes.map((node) => {
                if (node.isRoot || !node.parentId) return null;
                const parent = layout.nodeById.get(node.parentId);
                if (!parent) return null;
                return (
                  <path
                    key={`${node.parentId}-${node.id}`}
                    d={connectorPath(parent, node)}
                    fill="none"
                    stroke={node.color}
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    opacity={0.72}
                  />
                );
              })}
            </svg>

            {layout.nodes.map((node) => (
              <MindmapNodeView
                key={node.id}
                node={node}
                selected={node.id === (selectedNode?.id ?? rootId)}
                editing={node.id === editingId}
                dropTarget={node.id === dropTargetId && node.id !== dragNodeId}
                onSelect={() => selectMindmapNode(node.id)}
                onEdit={() => setMindmapEditing(node.id)}
                onCommit={(text) => commitNodeText(node.id, text)}
                onCancel={() => setMindmapEditing(null)}
                onToggleCollapsed={() => toggleCollapsed(objectId, node.id)}
                onDragStart={() => {
                  setDragNodeId(node.id);
                  setDropTargetId(null);
                }}
                onDragOver={() => setDropTargetId(node.id)}
                onDragLeave={() =>
                  setDropTargetId((current) => (current === node.id ? null : current))
                }
                onDrop={() => commitDrop(node.id)}
              />
            ))}
          </div>

          <div className="mindmap-stage__hint" aria-hidden="true">
            双击编辑 · 拖拽节点改变父级 · 滚轮缩放 · 拖拽空白平移
          </div>
        </main>

        <aside className="mindmap-panel" aria-label="节点属性">
          <header className="mindmap-panel__header">
            <span className="mindmap-panel__eyebrow">NODE</span>
            <h2>{selectedNode?.id === rootId ? '根主题' : '主题'}</h2>
            <p>
              {selectedNode?.id === rootId
                ? '整张脑图的核心。'
                : `第 ${Math.max(1, selectedLayout?.depth ?? 1)} 层 · ${selectedChildren.length} 个子主题`}
            </p>
          </header>

          {trail.length > 1 ? (
            <div className="mindmap-panel__trail" aria-label="节点路径">
              {trail.map((node, index) => (
                <span key={node.id}>
                  {index > 0 ? <ChevronRight size={11} /> : null}
                  <button
                    type="button"
                    onClick={() => selectMindmapNode(node.id)}
                    className={cn(node.id === selectedNode?.id && 'is-current')}
                  >
                    {node.text.trim() || '未命名主题'}
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <div className="mindmap-panel__scroll">
            <section className="mindmap-panel__section">
              <h3>节点文本</h3>
              <p className="mindmap-panel__summary">
                {selectedNode?.text.trim() || '未命名主题'}
              </p>
              <Button
                variant="soft"
                size="sm"
                block
                onClick={() => selectedNode && setMindmapEditing(selectedNode.id)}
              >
                编辑文本
              </Button>
            </section>

            <section className="mindmap-panel__section">
              <h3>分支颜色</h3>
              <div className="mindmap-color-row">
                {MINDMAP_BRANCH_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={cn(
                      'mindmap-color-swatch',
                      selectedNode?.color === color && 'is-active',
                    )}
                    style={{ background: color }}
                    aria-label={`将分支设为 ${color}`}
                    aria-pressed={selectedNode?.color === color}
                    onClick={() =>
                      selectedNode && colorBranch(objectId, selectedNode.id, color)
                    }
                  />
                ))}
              </div>
              <ColorField
                label="分支颜色"
                value={selectedNode?.color ?? '#ff6b45'}
                onChange={(color) =>
                  selectedNode && colorBranch(objectId, selectedNode.id, color)
                }
              />
              <p className="mindmap-panel__hint">颜色会应用到当前节点和整条分支。</p>
            </section>

            <section className="mindmap-panel__section">
              <h3>备注</h3>
              {selectedNode ? (
                <NoteEditor
                  key={selectedNode.id}
                  nodeId={selectedNode.id}
                  value={selectedNode.note}
                  onCommit={(note) =>
                    updateMindmapNode(
                      objectId,
                      selectedNode.id,
                      { note: note.slice(0, 4_000) },
                      `mindmap:${objectId}:note:${selectedNode.id}`,
                    )
                  }
                />
              ) : null}
              <p className="mindmap-panel__hint">备注只对编辑者可见，不占用画布节点空间。</p>
            </section>

            <section className="mindmap-panel__section">
              <h3>整理</h3>
              {selectedChildren.length > 0 && selectedNode ? (
                <Button
                  variant="ghost"
                  size="sm"
                  block
                  leadingIcon={
                    selectedNode.collapsed ? (
                      <ChevronRight size={15} />
                    ) : (
                      <ChevronDown size={15} />
                    )
                  }
                  onClick={() => toggleCollapsed(objectId, selectedNode.id)}
                >
                  {selectedNode.collapsed
                    ? `展开 ${selectedChildren.length} 个子主题`
                    : `折叠 ${selectedChildren.length} 个子主题`}
                </Button>
              ) : null}
              <Button
                variant="soft"
                size="sm"
                block
                leadingIcon={<Plus size={15} />}
                onClick={() => addMindmapChild(objectId, selectedNode?.id ?? rootId)}
              >
                添加子主题
              </Button>
              {selectedNode && selectedNode.id !== rootId ? (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    block
                    leadingIcon={<ChevronRight size={15} />}
                    onClick={() => addMindmapSibling(objectId, selectedNode.id)}
                  >
                    添加同级主题
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    block
                    leadingIcon={<Trash2 size={15} />}
                    onClick={() => deleteMindmapNode(objectId, selectedNode.id)}
                  >
                    删除这个分支
                  </Button>
                </>
              ) : null}
            </section>
          </div>

          <footer className="mindmap-panel__footer">
            <span>
              <Kbd>Tab</Kbd> 子主题
            </span>
            <span>
              <Kbd>Enter</Kbd> 同级
            </span>
            <span>
              <Kbd>F2</Kbd> 编辑
            </span>
            <span>
              <Kbd>Esc</Kbd> 返回
            </span>
          </footer>
        </aside>
      </div>

      <footer className="mindmap-editor__status">
        <span>
          <Network size={13} />
          根主题固定在原世界坐标，节点变化会自动重排画布尺寸
        </span>
        <span>
          <Kbd>Delete</Kbd> 删除分支 · <Kbd>拖动</Kbd> 调整父级
        </span>
      </footer>
    </section>
  );
}

export function MindmapEditor() {
  const object = useEditorStore((state) =>
    state.project?.objects.find(
      (item): item is MindmapObject =>
        item.id === state.mindmapObjectId && item.type === 'mindmap',
    ),
  );
  if (!object) return null;
  return <MindmapEditorInner key={object.id} object={object} />;
}
