import { useEffect, useRef, useState } from 'react';
import {
  Focus,
  Frame as FrameIcon,
  Hand,
  HelpCircle,
  ImagePlus,
  MousePointer2,
  Network,
  Scan,
  Shapes,
  Type,
} from 'lucide-react';
import { SHAPE_KINDS, SHAPE_KIND_LABELS } from '@jiemu/core';
import { ShapeGlyph } from '@/components/scene/ShapeGlyph';
import { IconButton } from '@/components/ui/IconButton';
import { prepareImage } from '@/services/projectFiles';
import { useEditorStore } from '@/store/editorStore';
import { useUIStore } from '@/store/uiStore';

const SHAPE_PREVIEW_FILL = 'rgba(255, 255, 255, 0.14)';
const SHAPE_PREVIEW_STROKE = 'rgba(255, 255, 255, 0.62)';

export function ToolRail() {
  const tool = useEditorStore((state) => state.tool);
  const setTool = useEditorStore((state) => state.setTool);
  const addText = useEditorStore((state) => state.addText);
  const addShape = useEditorStore((state) => state.addShape);
  const addFrame = useEditorStore((state) => state.addFrame);
  const addCameraFrameFromSelection = useEditorStore(
    (state) => state.addCameraFrameFromSelection,
  );
  const selection = useEditorStore((state) => state.selection);
  const project = useEditorStore((state) => state.project);
  const addImage = useEditorStore((state) => state.addImage);
  const addMindmap = useEditorStore((state) => state.addMindmap);
  const setShortcutsOpen = useUIStore((state) => state.setShortcutsOpen);
  const pushToast = useUIStore((state) => state.pushToast);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const shapeMenuRef = useRef<HTMLDivElement>(null);
  const frameMenuRef = useRef<HTMLDivElement>(null);
  const mindmapMenuRef = useRef<HTMLDivElement>(null);
  const [shapesOpen, setShapesOpen] = useState(false);
  const [framesOpen, setFramesOpen] = useState(false);
  const [mindmapOpen, setMindmapOpen] = useState(false);
  const hasSelectedText = Boolean(
    project &&
      selection?.type === 'object' &&
      selection.ids.some(
        (id) => project.objects.find((object) => object.id === id)?.type === 'text',
      ),
  );

  useEffect(() => {
    if (!shapesOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!shapeMenuRef.current?.contains(event.target as Node)) setShapesOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShapesOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [shapesOpen]);

  useEffect(() => {
    if (!framesOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!frameMenuRef.current?.contains(event.target as Node)) setFramesOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFramesOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [framesOpen]);

  useEffect(() => {
    if (!mindmapOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!mindmapMenuRef.current?.contains(event.target as Node)) setMindmapOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMindmapOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mindmapOpen]);

  const handleImageFile = async (file: File) => {
    try {
      const prepared = await prepareImage(file);
      addImage(prepared);
    } catch (error) {
      pushToast({
        title: '无法添加图片',
        description: error instanceof Error ? error.message : '请换一张图片重试。',
        tone: 'error',
      });
    }
  };

  return (
    <div className="tool-rail" data-hud onPointerDown={(event) => event.stopPropagation()}>
      <div className="tool-rail__group">
        <IconButton
          label="选择工具"
          tooltip="选择 (V)"
          tooltipSide="right"
          active={tool === 'select'}
          onClick={() => setTool('select')}
        >
          <MousePointer2 size={17} />
        </IconButton>
        <IconButton
          label="抓手工具"
          tooltip="抓手 / 平移 (H)"
          tooltipSide="right"
          active={tool === 'hand'}
          onClick={() => setTool('hand')}
        >
          <Hand size={17} />
        </IconButton>
      </div>

      <span className="tool-rail__divider" />

      <div className="tool-rail__group">
        <IconButton
          label="添加文本"
          tooltip="添加文本 (T)"
          tooltipSide="right"
          onClick={() => addText()}
        >
          <Type size={17} />
        </IconButton>
        <div className="tool-rail__shape-anchor" ref={shapeMenuRef}>
          <IconButton
            label="图表元素"
            tooltip="图表元素 / 形状库 (R)"
            tooltipSide="right"
            active={shapesOpen}
            aria-expanded={shapesOpen}
            aria-haspopup="menu"
            onClick={() => {
              setFramesOpen(false);
              setShapesOpen((value) => !value);
            }}
          >
            <Shapes size={17} />
          </IconButton>

          {shapesOpen ? (
            <div className="shape-library" role="menu" aria-label="图表元素">
              <header className="shape-library__header">
                <span className="shape-library__eyebrow">DIAGRAM ELEMENTS</span>
                <strong>图表元素</strong>
                <p>流程、架构、数据与角色的常用形状。</p>
              </header>
              <div className="shape-library__grid">
                {SHAPE_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="menuitem"
                    className="shape-library__item"
                    aria-label={`添加${SHAPE_KIND_LABELS[kind]}`}
                    onClick={() => {
                      addShape(kind);
                      setShapesOpen(false);
                    }}
                  >
                    <span className="shape-library__preview">
                      <ShapeGlyph
                        shape={kind}
                        width={58}
                        height={34}
                        radius={kind === 'pill' ? 17 : 6}
                        fill={SHAPE_PREVIEW_FILL}
                        stroke={SHAPE_PREVIEW_STROKE}
                        strokeWidth={kind === 'actor' ? 1.4 : 1}
                      />
                    </span>
                    <span>{SHAPE_KIND_LABELS[kind]}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <IconButton
          label="添加图片"
          tooltip="添加图片"
          tooltipSide="right"
          onClick={() => imageInputRef.current?.click()}
        >
          <ImagePlus size={17} />
        </IconButton>
        <div className="tool-rail__shape-anchor" ref={mindmapMenuRef}>
          <IconButton
            label="脑图"
            tooltip="脑图 (M)"
            tooltipSide="right"
            active={mindmapOpen}
            aria-expanded={mindmapOpen}
            aria-haspopup="menu"
            onClick={() => {
              setShapesOpen(false);
              setFramesOpen(false);
              setMindmapOpen((value) => !value);
            }}
          >
            <Network size={17} />
          </IconButton>

          {mindmapOpen ? (
            <div className="mindmap-library" role="menu" aria-label="脑图">
              <header className="mindmap-library__header">
                <span className="mindmap-library__eyebrow">MIND MAP</span>
                <strong>创建脑图</strong>
                <p>把想法铺成树，双击对象即可进入脑图模式。</p>
              </header>
              <div className="mindmap-library__list">
                <button
                  type="button"
                  role="menuitem"
                  className="mindmap-library__item"
                  onClick={() => {
                    addMindmap({ direction: 'both' });
                    setMindmapOpen(false);
                  }}
                >
                  <span className="mindmap-library__icon">
                    <Network size={17} />
                  </span>
                  <span className="mindmap-library__text">
                    <strong>新建双向脑图</strong>
                    <em>主题居中，分支向两侧展开</em>
                  </span>
                  <kbd>M</kbd>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="mindmap-library__item"
                  onClick={() => {
                    addMindmap({ direction: 'right' });
                    setMindmapOpen(false);
                  }}
                >
                  <span className="mindmap-library__icon">
                    <Network size={17} />
                  </span>
                  <span className="mindmap-library__text">
                    <strong>新建向右脑图</strong>
                    <em>从左向右阅读，适合大纲与流程</em>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="mindmap-library__item"
                  disabled={!hasSelectedText}
                  onClick={() => {
                    addMindmap({ direction: 'both', fromSelection: true });
                    setMindmapOpen(false);
                  }}
                >
                  <span className="mindmap-library__icon">
                    <Type size={17} />
                  </span>
                  <span className="mindmap-library__text">
                    <strong>从所选文本生成</strong>
                    <em>{hasSelectedText ? '首行作为主题，其余行作为分支' : '先选择一个文本对象'}</em>
                  </span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <div className="tool-rail__shape-anchor" ref={frameMenuRef}>
          <IconButton
            label="框架与取景"
            tooltip="框架 / 取景 (F)"
            tooltipSide="right"
            active={framesOpen || tool === 'frame'}
            aria-expanded={framesOpen}
            aria-haspopup="menu"
            onClick={() => {
              setShapesOpen(false);
              setFramesOpen((value) => !value);
            }}
          >
            <FrameIcon size={17} />
          </IconButton>

          {framesOpen ? (
            <div className="frame-library" role="menu" aria-label="框架与取景">
              <header className="frame-library__header">
                <span className="frame-library__eyebrow">FRAMES &amp; ATTENTION</span>
                <strong>框架与取景</strong>
                <p>页面承载内容，取景框只改变镜头的注意力。</p>
              </header>
              <div className="frame-library__list">
                <button
                  type="button"
                  role="menuitem"
                  className="frame-library__item"
                  onClick={() => {
                    setTool('frame');
                    setFramesOpen(false);
                  }}
                >
                  <span className="frame-library__icon">
                    <Scan size={17} />
                  </span>
                  <span className="frame-library__text">
                    <strong>圈选取景框</strong>
                    <em>在画布上拖拽任意比例的区域</em>
                  </span>
                  <kbd>F</kbd>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="frame-library__item"
                  onClick={() => {
                    addFrame();
                    setFramesOpen(false);
                  }}
                >
                  <span className="frame-library__icon">
                    <FrameIcon size={17} />
                  </span>
                  <span className="frame-library__text">
                    <strong>添加页面框架</strong>
                    <em>新的内容页，带底色与卡片</em>
                  </span>
                  <kbd>⇧F</kbd>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="frame-library__item"
                  disabled={!selection}
                  onClick={() => {
                    addCameraFrameFromSelection();
                    setFramesOpen(false);
                  }}
                >
                  <span className="frame-library__icon">
                    <Focus size={17} />
                  </span>
                  <span className="frame-library__text">
                    <strong>用所选内容取景</strong>
                    <em>{selection ? '包围所选对象并留出边距' : '先选择对象或框架'}</em>
                  </span>
                  <kbd>C</kbd>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <span className="tool-rail__divider" />

      <IconButton
        label="键盘快捷键"
        tooltip="快捷键 (?)"
        tooltipSide="right"
        onClick={() => setShortcutsOpen(true)}
      >
        <HelpCircle size={17} />
      </IconButton>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="visually-hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleImageFile(file);
          event.target.value = '';
        }}
      />
    </div>
  );
}
