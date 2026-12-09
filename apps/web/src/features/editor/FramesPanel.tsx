import { useState } from 'react';
import {
  Frame as FrameIcon,
  GripVertical,
  Minus,
  Plus,
  Route,
  Scan,
  Shapes,
  StickyNote,
} from 'lucide-react';
import { getFrameContents, getPathStops, type PathStop } from '@jiemu/core';
import { PathStopPreview } from '@/components/scene/PathStopPreview';
import { ScenePreview } from '@/components/scene/ScenePreview';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Kbd } from '@/components/ui/Kbd';
import { cn } from '@/lib/cn';
import { isSelected, useEditorStore } from '@/store/editorStore';

function stopIcon(stop: PathStop) {
  if (stop.target.type === 'frame') {
    return stop.frame?.mode === 'camera' ? <Scan size={12} /> : <FrameIcon size={12} />;
  }
  if (stop.target.type === 'object') return <Shapes size={12} />;
  return <Scan size={12} />;
}

function stopMeta(stop: PathStop, objectCount: number): string {
  if (stop.target.type === 'frame') {
    return `${objectCount} ${stop.frame?.mode === 'camera' ? '个入镜对象' : '个对象'} · ${stop.step.duration} ms`;
  }
  if (stop.target.type === 'object') return `对象镜头 · ${stop.step.duration} ms`;
  return `自由区域 · ${stop.step.duration} ms`;
}

export function FramesPanel() {
  const project = useEditorStore((state) => state.project);
  const selection = useEditorStore((state) => state.selection);
  const activePathStepId = useEditorStore((state) => state.activePathStepId);
  const addFrame = useEditorStore((state) => state.addFrame);
  const setTool = useEditorStore((state) => state.setTool);
  const tool = useEditorStore((state) => state.tool);
  const setSelection = useEditorStore((state) => state.setSelection);
  const addFrameToPath = useEditorStore((state) => state.addFrameToPath);
  const removePathStep = useEditorStore((state) => state.removePathStep);
  const scrubToPathStep = useEditorStore((state) => state.scrubToPathStep);
  const setActivePathStep = useEditorStore((state) => state.setActivePathStep);
  const fitFrame = useEditorStore((state) => state.fitFrame);
  const reorderPath = useEditorStore((state) => state.reorderPath);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  if (!project) return null;

  const pathStops = getPathStops(project);
  const offPathFrames = project.frames.filter(
    (frame) =>
      !project.path.some(
        (step) => step.target.type === 'frame' && step.target.frameId === frame.id,
      ),
  );

  const openStop = (stop: PathStop) => {
    if (stop.target.type === 'frame') {
      setSelection({ type: 'frame', id: stop.target.frameId });
    } else if (stop.target.type === 'object') {
      setSelection({ type: 'object', id: stop.target.objectId });
    } else {
      setSelection(null);
    }
    setActivePathStep(stop.step.id);
    scrubToPathStep(stop.stepIndex);
  };

  const clearDrag = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <>
      <header className="frames-panel__header">
        <div>
          <span className="frames-panel__eyebrow">STORY PATH</span>
          <h2 className="frames-panel__title">镜头路径</h2>
        </div>
        <div className="frames-panel__actions">
          <IconButton
            label="圈选取景框"
            tooltip="圈选取景框 (F)"
            size="sm"
            active={tool === 'frame'}
            onClick={() => setTool(tool === 'frame' ? 'select' : 'frame')}
          >
            <Scan size={16} />
          </IconButton>
          <IconButton
            label="添加页面框架"
            tooltip="添加页面框架 (Shift+F)"
            size="sm"
            onClick={() => addFrame()}
          >
            <Plus size={16} />
          </IconButton>
        </div>
      </header>

      <div className="frames-panel__scroll">
        {pathStops.length === 0 ? (
          <div className="frames-panel__empty">
            <span className="frames-panel__empty-icon">
              <Route size={20} />
            </span>
            <p>还没有镜头站点。</p>
            <Button
              variant="soft"
              size="sm"
              leadingIcon={<Plus size={15} />}
              onClick={() => addFrame()}
            >
              创建第一个框架
            </Button>
          </div>
        ) : (
          <ol className="path-list">
            {pathStops.map((stop, index) => {
              const target = stop.target;
              const pathIndex = stop.stepIndex;
              const selected =
                target.type === 'frame'
                  ? isSelected(selection, 'frame', target.frameId)
                  : target.type === 'object'
                    ? isSelected(selection, 'object', target.objectId)
                    : activePathStepId === stop.step.id;
              const cameraFrame = target.type === 'frame' && stop.frame?.mode === 'camera';
              const objectCount =
                target.type === 'frame' && stop.frame
                  ? getFrameContents(project, stop.frame).length
                  : 0;

              return (
                <li
                  key={stop.step.id}
                  className={cn(
                    'path-item',
                    cameraFrame && 'path-item--camera',
                    target.type === 'object' && 'path-item--object',
                    target.type === 'rect' && 'path-item--region',
                    selected && 'is-selected',
                    dragIndex === pathIndex && 'is-dragging',
                    overIndex === pathIndex && dragIndex !== pathIndex && 'is-drop-target',
                  )}
                  draggable
                  onDragStart={(event) => {
                    setDragIndex(pathIndex);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', String(pathIndex));
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setOverIndex(pathIndex);
                  }}
                  onDragLeave={() => {
                    setOverIndex((current) => (current === pathIndex ? null : current));
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragIndex !== null && dragIndex !== pathIndex) {
                      reorderPath(dragIndex, pathIndex);
                    }
                    clearDrag();
                  }}
                  onDragEnd={clearDrag}
                >
                  <span className="path-item__grip" aria-hidden="true">
                    <GripVertical size={14} />
                  </span>
                  <span className="path-item__index">{String(index + 1).padStart(2, '0')}</span>
                  <button
                    type="button"
                    className="path-item__main"
                    onClick={() => openStop(stop)}
                  >
                    <span className="path-item__thumb">
                      <PathStopPreview project={project} stop={stop} />
                    </span>
                    <span className="path-item__text">
                      <strong>
                        <span className={cn('path-item__kind', `path-item__kind--${target.type}`)}>
                          {stopIcon(stop)}
                          {target.type === 'frame'
                            ? cameraFrame
                              ? '取景'
                              : '框架'
                            : target.type === 'object'
                              ? '对象'
                              : '区域'}
                        </span>
                        {stop.label}
                        {stop.step.notes.trim() ? (
                          <span className="path-item__notes" title="此站有演讲者备注">
                            <StickyNote size={11} />
                          </span>
                        ) : null}
                      </strong>
                      <small>{stopMeta(stop, objectCount)}</small>
                    </span>
                  </button>
                  <IconButton
                    label={`将 ${stop.label} 移出路径`}
                    tooltip="移出路径"
                    size="sm"
                    onClick={() => removePathStep(stop.step.id)}
                  >
                    <Minus size={14} />
                  </IconButton>
                </li>
              );
            })}
          </ol>
        )}

        {offPathFrames.length > 0 ? (
          <section className="frames-panel__offpath">
            <header className="frames-panel__offpath-header">
              <h3>未加入路径</h3>
              <span>{offPathFrames.length}</span>
            </header>
            {offPathFrames.map((frame) => (
              <div
                key={frame.id}
                className={cn(
                  'offpath-item',
                  frame.mode === 'camera' && 'offpath-item--camera',
                  isSelected(selection, 'frame', frame.id) && 'is-selected',
                )}
              >
                <button
                  type="button"
                  className="offpath-item__main"
                  onClick={() => {
                    setSelection({ type: 'frame', id: frame.id });
                    fitFrame(frame.id);
                  }}
                >
                  <span className="offpath-item__thumb">
                    <ScenePreview project={project} frame={frame} />
                  </span>
                  <span className="offpath-item__name">
                    {frame.mode === 'camera' ? <span className="path-item__badge">取景</span> : null}
                    {frame.name}
                  </span>
                </button>
                <IconButton
                  label={`将 ${frame.name} 加入路径`}
                  tooltip="加入路径"
                  size="sm"
                  onClick={() => addFrameToPath(frame.id)}
                >
                  <Plus size={14} />
                </IconButton>
              </div>
            ))}
          </section>
        ) : null}
      </div>

      <footer className="frames-panel__footer">
        <Button
          variant="secondary"
          size="sm"
          block
          leadingIcon={<Plus size={15} />}
          onClick={() => addFrame()}
        >
          添加页面框架
        </Button>
        <p className="frames-panel__hint">
          <Route size={13} />
          双击对象入路径 · <Kbd>F</Kbd> 圈选取景
        </p>
      </footer>
    </>
  );
}
