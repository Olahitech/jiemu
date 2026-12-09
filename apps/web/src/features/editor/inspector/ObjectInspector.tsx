import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  Copy,
  Image as ImageIcon,
  Network,
  Route,
  Shapes,
  Trash2,
  Type as TypeIcon,
  Upload,
} from 'lucide-react';
import {
  ARROW_DIRECTIONS,
  ARROW_DIRECTION_LABELS,
  MINDMAP_DIRECTION_LABELS,
  SHAPE_KINDS,
  SHAPE_KIND_LABELS,
  SHAPE_PRESETS,
  getMindmapNode,
  getObjectPathIndex,
  getPathStepForObject,
  type ArrowDirection,
  type FontWeight,
  type ShapeKind,
} from '@jiemu/core';
import { Button } from '@/components/ui/Button';
import { ColorField } from '@/components/ui/ColorField';
import { Field } from '@/components/ui/Field';
import { InspectorSection } from '@/components/ui/InspectorSection';
import { NumberField } from '@/components/ui/NumberField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SelectField } from '@/components/ui/SelectField';
import { SliderField } from '@/components/ui/SliderField';
import { TextInput } from '@/components/ui/TextInput';
import { Toggle } from '@/components/ui/Toggle';
import { prepareImage } from '@/services/projectFiles';
import { useEditorStore } from '@/store/editorStore';
import { useUIStore } from '@/store/uiStore';
import { PathStepEditor } from './PathStepEditor';
import {
  FONT_FAMILY_OPTIONS,
  FONT_WEIGHT_OPTIONS,
  VERTICAL_ALIGN_OPTIONS,
} from './options';

interface ObjectInspectorProps {
  objectId: string;
}

interface TextContentFieldProps {
  value: string;
  onCommit: (value: string) => void;
  label?: string;
  rows?: number;
}

const SHAPE_OPTIONS: Array<{ value: ShapeKind; label: string }> = SHAPE_KINDS.map((value) => ({
  value,
  label: SHAPE_KIND_LABELS[value],
}));

const ARROW_DIRECTION_OPTIONS: Array<{ value: ArrowDirection; label: string }> =
  ARROW_DIRECTIONS.map((value) => ({
    value,
    label: ARROW_DIRECTION_LABELS[value],
  }));

function TextContentField({
  value,
  onCommit,
  label = '文本内容',
  rows = 5,
}: TextContentFieldProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <textarea
      className="input input--textarea"
      aria-label={label}
      value={draft}
      rows={rows}
      spellCheck={false}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setDraft(value);
          event.currentTarget.blur();
        } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

export function ObjectInspector({ objectId }: ObjectInspectorProps) {
  const project = useEditorStore((state) => state.project);
  const updateObject = useEditorStore((state) => state.updateObject);
  const setSelection = useEditorStore((state) => state.setSelection);
  const reorderObject = useEditorStore((state) => state.reorderObject);
  const addObjectToPath = useEditorStore((state) => state.addObjectToPath);
  const duplicateSelection = useEditorStore((state) => state.duplicateSelection);
  const deleteSelection = useEditorStore((state) => state.deleteSelection);
  const openMindmap = useEditorStore((state) => state.openMindmap);
  const setMindmapDirection = useEditorStore((state) => state.setMindmapDirection);
  const updateMindmapNode = useEditorStore((state) => state.updateMindmapNode);
  const pushToast = useUIStore((state) => state.pushToast);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState(false);

  const object = project?.objects.find((item) => item.id === objectId);
  if (!project || !object) return null;

  const pathStep = getPathStepForObject(project, object.id);
  const pathIndex = getObjectPathIndex(project, object.id);

  const frameOptions = [
    { value: 'none', label: '不归属框架' },
    ...project.frames.map((frame) => ({ value: frame.id, label: frame.name })),
  ];

  const HeroIcon =
    object.type === 'text'
      ? TypeIcon
      : object.type === 'shape'
        ? Shapes
        : object.type === 'mindmap'
          ? Network
          : ImageIcon;
  const typeLabel =
    object.type === 'text'
      ? 'TEXT'
      : object.type === 'shape'
        ? 'SHAPE'
        : object.type === 'mindmap'
          ? 'MIND MAP'
          : 'IMAGE';
  const rootNode = object.type === 'mindmap' ? getMindmapNode(object.map, object.map.rootId) : undefined;
  const subtitle =
    object.type === 'text'
      ? '文字内容与排版。'
      : object.type === 'shape'
        ? `${SHAPE_KIND_LABELS[object.shape]}、填充、描边与标签。`
        : object.type === 'mindmap'
          ? `${MINDMAP_DIRECTION_LABELS[object.map.direction]} · ${object.map.nodes.length} 个主题，可进入全屏脑图模式整理。`
          : '图片内容与外观。';

  const replaceImage = async (file: File) => {
    setReplacing(true);
    try {
      const prepared = await prepareImage(file);
      updateObject(object.id, {
        src: prepared.src,
        alt: object.type === 'image' && object.alt ? object.alt : prepared.name,
      });
      pushToast({ title: '图片已替换', description: prepared.name, tone: 'success' });
    } catch (error) {
      pushToast({
        title: '无法使用这张图片',
        description: error instanceof Error ? error.message : '请换一张图片重试。',
        tone: 'error',
      });
    } finally {
      setReplacing(false);
    }
  };

  return (
    <>
      <div className="inspector__hero">
        <span className="inspector__hero-icon">
          <HeroIcon size={18} />
        </span>
        <div>
          <span className="inspector__eyebrow">
            OBJECT · {typeLabel}
            {pathIndex >= 0 ? ` · 第 ${pathIndex + 1} 站` : ''}
          </span>
          <h2 className="inspector__title">{object.name}</h2>
          <p className="inspector__subtitle">{subtitle}</p>
        </div>
      </div>

      <InspectorSection title="内容">
        <Field label="名称">
          <TextInput
            label="对象名称"
            value={object.name}
            maxLength={120}
            onCommit={(name) => updateObject(object.id, { name })}
          />
        </Field>

        {object.type === 'text' ? (
          <>
            <Field label="文本">
              <TextContentField
                value={object.text}
                onCommit={(text) => updateObject(object.id, { text }, `text:${object.id}`)}
              />
            </Field>
            <Field label="字体" hint="中文回退到系统字体">
              <SelectField
                label="字体"
                value={object.style.fontFamily}
                options={FONT_FAMILY_OPTIONS}
                onChange={(fontFamily) => updateObject(object.id, { style: { fontFamily } })}
              />
            </Field>
            <div className="field-grid">
              <Field label="字号">
                <NumberField
                  label="字号"
                  value={object.style.fontSize}
                  min={6}
                  max={600}
                  onChange={(fontSize) => updateObject(object.id, { style: { fontSize } })}
                />
              </Field>
              <Field label="字重">
                <SelectField
                  label="字重"
                  value={String(object.style.fontWeight)}
                  options={FONT_WEIGHT_OPTIONS}
                  onChange={(weight) =>
                    updateObject(object.id, {
                      style: { fontWeight: Number(weight) as FontWeight },
                    })
                  }
                />
              </Field>
              <Field label="行高">
                <NumberField
                  label="行高"
                  value={object.style.lineHeight}
                  min={0.6}
                  max={3}
                  step={0.05}
                  onChange={(lineHeight) => updateObject(object.id, { style: { lineHeight } })}
                />
              </Field>
              <Field label="字距">
                <NumberField
                  label="字距"
                  value={object.style.letterSpacing}
                  min={-20}
                  max={80}
                  step={0.5}
                  onChange={(letterSpacing) =>
                    updateObject(object.id, { style: { letterSpacing } })
                  }
                />
              </Field>
            </div>
            <Field label="颜色">
              <ColorField
                label="文字颜色"
                value={object.style.color}
                onChange={(color) => updateObject(object.id, { style: { color } })}
              />
            </Field>
            <Field label="对齐">
              <SegmentedControl
                label="文本水平对齐"
                value={object.style.align}
                options={[
                  { value: 'left', icon: <AlignLeft size={15} />, ariaLabel: '左对齐' },
                  { value: 'center', icon: <AlignCenter size={15} />, ariaLabel: '居中' },
                  { value: 'right', icon: <AlignRight size={15} />, ariaLabel: '右对齐' },
                ]}
                onChange={(align) => updateObject(object.id, { style: { align } })}
              />
            </Field>
            <Field label="垂直对齐">
              <SegmentedControl
                label="文本垂直对齐"
                value={object.style.verticalAlign}
                options={VERTICAL_ALIGN_OPTIONS}
                onChange={(verticalAlign) =>
                  updateObject(object.id, { style: { verticalAlign } })
                }
              />
            </Field>
            <Field label="列表">
              <SegmentedControl
                label="列表样式"
                value={object.style.listStyle}
                options={[
                  { value: 'none', label: '无' },
                  { value: 'bullet', label: '• 项目符号' },
                  { value: 'number', label: '1. 编号' },
                ]}
                onChange={(listStyle) => updateObject(object.id, { style: { listStyle } })}
              />
            </Field>
            <div className="field-grid">
              <Field label="内边距">
                <NumberField
                  label="文本内边距"
                  value={object.style.padding}
                  min={0}
                  max={200}
                  onChange={(padding) => updateObject(object.id, { style: { padding } })}
                />
              </Field>
              <Field label="自动高度" inline hint="随内容伸缩">
                <Toggle
                  label="文本自动高度"
                  checked={object.style.autoHeight}
                  onChange={(autoHeight) => updateObject(object.id, { style: { autoHeight } })}
                />
              </Field>
            </div>
            <Field label="斜体" inline>
              <Toggle
                label="斜体"
                checked={object.style.italic}
                onChange={(italic) => updateObject(object.id, { style: { italic } })}
              />
            </Field>
          </>
        ) : null}

        {object.type === 'mindmap' ? (
          <>
            <Field label="展开方向" hint="自动布局，根主题位置保持不变">
              <SegmentedControl
                label="脑图展开方向"
                value={object.map.direction}
                options={[
                  { value: 'both', label: MINDMAP_DIRECTION_LABELS.both },
                  { value: 'right', label: MINDMAP_DIRECTION_LABELS.right },
                ]}
                onChange={(direction) => setMindmapDirection(object.id, direction)}
              />
            </Field>
            <div className="mindmap-stats">
              <span>
                <strong>{object.map.nodes.length}</strong>
                个主题
              </span>
              <span>
                <strong>
                  {object.map.nodes.filter((node) => Boolean(node.note.trim())).length}
                </strong>
                条备注
              </span>
              <span>
                <strong>{Math.round(object.width)} × {Math.round(object.height)}</strong>
                自动尺寸
              </span>
            </div>
            {rootNode ? (
              <Field label="根主题" hint="也可在脑图编辑器中双击修改">
                <TextContentField
                  label="脑图根主题"
                  rows={2}
                  value={rootNode.text}
                  onCommit={(text) =>
                    updateMindmapNode(
                      object.id,
                      rootNode.id,
                      { text: text.slice(0, 4_000) },
                      `mindmap:${object.id}:node:${rootNode.id}`,
                    )
                  }
                />
              </Field>
            ) : null}
            <Button
              variant="primary"
              size="sm"
              block
              leadingIcon={<Network size={15} />}
              onClick={() => openMindmap(object.id)}
            >
              打开脑图编辑器
            </Button>
            <p className="inspector-note">
              双击画布上的脑图也能进入。全屏模式支持子主题、同级主题、拖拽改父级、折叠、分支颜色和备注。
            </p>
          </>
        ) : null}

        {object.type === 'shape' ? (
          <>
            <Field label="形状" hint="图表元素可直接用于流程与架构图">
              <SelectField
                label="形状类型"
                value={object.shape}
                options={SHAPE_OPTIONS}
                onChange={(shape) => {
                  const preset = SHAPE_PRESETS[shape];
                  updateObject(object.id, {
                    shape,
                    ...(object.label.trim()
                      ? {}
                      : { label: preset.label, labelStyle: preset.labelStyle }),
                  });
                }}
              />
            </Field>
            {object.shape === 'arrow' ? (
              <Field label="箭头方向">
                <SegmentedControl
                  label="箭头方向"
                  value={object.direction}
                  options={ARROW_DIRECTION_OPTIONS}
                  onChange={(direction) => updateObject(object.id, { direction })}
                />
              </Field>
            ) : null}
            <Field label="标签" hint="留空则不显示">
              <TextContentField
                label="形状标签"
                rows={2}
                value={object.label}
                onCommit={(label) => updateObject(object.id, { label }, `label:${object.id}`)}
              />
            </Field>
            <div className="field-grid">
              <Field label="标签字号">
                <NumberField
                  label="标签字号"
                  value={object.labelStyle.fontSize}
                  min={6}
                  max={300}
                  onChange={(fontSize) =>
                    updateObject(object.id, { labelStyle: { fontSize } })
                  }
                />
              </Field>
              <Field label="标签字重">
                <SelectField
                  label="标签字重"
                  value={String(object.labelStyle.fontWeight)}
                  options={FONT_WEIGHT_OPTIONS}
                  onChange={(weight) =>
                    updateObject(object.id, {
                      labelStyle: { fontWeight: Number(weight) as FontWeight },
                    })
                  }
                />
              </Field>
            </div>
            <Field label="标签颜色">
              <ColorField
                label="标签颜色"
                value={object.labelStyle.color}
                onChange={(color) => updateObject(object.id, { labelStyle: { color } })}
              />
            </Field>
            <Field label="标签对齐">
              <SegmentedControl
                label="标签水平对齐"
                value={object.labelStyle.align}
                options={[
                  { value: 'left', icon: <AlignLeft size={15} />, ariaLabel: '标签左对齐' },
                  { value: 'center', icon: <AlignCenter size={15} />, ariaLabel: '标签居中' },
                  { value: 'right', icon: <AlignRight size={15} />, ariaLabel: '标签右对齐' },
                ]}
                onChange={(align) => updateObject(object.id, { labelStyle: { align } })}
              />
            </Field>
            <Field label="标签内边距">
              <SliderField
                label="标签内边距"
                value={object.labelStyle.padding}
                min={0}
                max={120}
                onChange={(padding) => updateObject(object.id, { labelStyle: { padding } })}
                formatValue={(value) => `${value} px`}
              />
            </Field>
            <Field label="填充">
              <ColorField
                label="形状填充色"
                value={object.style.fill}
                onChange={(fill) => updateObject(object.id, { style: { fill } })}
              />
            </Field>
            <Field label="描边">
              <ColorField
                label="形状描边色"
                value={object.style.stroke}
                onChange={(stroke) => updateObject(object.id, { style: { stroke } })}
              />
            </Field>
            <Field label="描边粗细">
              <SliderField
                label="形状描边粗细"
                value={object.style.strokeWidth}
                min={0}
                max={20}
                step={0.5}
                onChange={(strokeWidth) => updateObject(object.id, { style: { strokeWidth } })}
                formatValue={(value) => (value === 0 ? '无' : `${value} px`)}
              />
            </Field>
            {object.shape === 'rect' ? (
              <Field label="圆角">
                <SliderField
                  label="形状圆角"
                  value={object.style.radius}
                  min={0}
                  max={200}
                  onChange={(radius) => updateObject(object.id, { style: { radius } })}
                  formatValue={(value) => `${value} px`}
                />
              </Field>
            ) : null}
          </>
        ) : null}

        {object.type === 'image' ? (
          <>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void replaceImage(file);
                event.target.value = '';
              }}
            />
            <Button
              variant="soft"
              size="sm"
              block
              leadingIcon={<Upload size={15} />}
              loading={replacing}
              onClick={() => imageInputRef.current?.click()}
            >
              替换图片
            </Button>
            <Field label="裁切方式">
              <SegmentedControl
                label="图片裁切方式"
                value={object.fit}
                options={[
                  { value: 'cover', label: '填充' },
                  { value: 'contain', label: '完整' },
                ]}
                onChange={(fit) => updateObject(object.id, { fit })}
              />
            </Field>
            <div className="field-grid">
              <Field label="焦点 X">
                <SliderField
                  label="图片焦点 X"
                  value={Math.round(object.focusX * 100)}
                  min={0}
                  max={100}
                  onChange={(focusX) => updateObject(object.id, { focusX: focusX / 100 })}
                  formatValue={(value) => `${value}%`}
                />
              </Field>
              <Field label="焦点 Y">
                <SliderField
                  label="图片焦点 Y"
                  value={Math.round(object.focusY * 100)}
                  min={0}
                  max={100}
                  onChange={(focusY) => updateObject(object.id, { focusY: focusY / 100 })}
                  formatValue={(value) => `${value}%`}
                />
              </Field>
            </div>
            <p className="inspector-note">用“填充”裁切时，焦点决定保留画面的哪个位置。</p>
            <Field label="替代文本" hint="用于无障碍描述">
              <TextInput
                label="图片替代文本"
                value={object.alt}
                maxLength={500}
                placeholder="描述这张图片"
                onCommit={(alt) => updateObject(object.id, { alt })}
              />
            </Field>
            <Field label="圆角">
              <SliderField
                label="图片圆角"
                value={object.style.radius}
                min={0}
                max={200}
                onChange={(radius) => updateObject(object.id, { style: { radius } })}
                formatValue={(value) => `${value} px`}
              />
            </Field>
            <Field label="边框">
              <ColorField
                label="图片边框色"
                value={object.style.borderColor}
                onChange={(borderColor) => updateObject(object.id, { style: { borderColor } })}
              />
            </Field>
            <Field label="边框粗细">
              <SliderField
                label="图片边框粗细"
                value={object.style.borderWidth}
                min={0}
                max={16}
                step={0.5}
                onChange={(borderWidth) => updateObject(object.id, { style: { borderWidth } })}
                formatValue={(value) => (value === 0 ? '无' : `${value} px`)}
              />
            </Field>
          </>
        ) : null}
      </InspectorSection>

      <InspectorSection title="布局">
        <Field label="所属框架">
          <SelectField
            label="所属框架"
            value={object.frameId ?? 'none'}
            options={frameOptions}
            onChange={(value) =>
              updateObject(object.id, { frameId: value === 'none' ? null : value })
            }
          />
        </Field>
        <div className="field-grid">
          <Field label="X">
            <NumberField
              label="对象 X 坐标"
              value={object.x}
              onChange={(x) => updateObject(object.id, { x })}
            />
          </Field>
          <Field label="Y">
            <NumberField
              label="对象 Y 坐标"
              value={object.y}
              onChange={(y) => updateObject(object.id, { y })}
            />
          </Field>
          {object.type === 'mindmap' ? null : (
            <>
              <Field label="宽">
                <NumberField
                  label="对象宽度"
                  value={object.width}
                  min={1}
                  onChange={(width) => updateObject(object.id, { width })}
                />
              </Field>
              <Field label="高">
                <NumberField
                  label="对象高度"
                  value={object.height}
                  min={1}
                  onChange={(height) => updateObject(object.id, { height })}
                />
              </Field>
            </>
          )}
        </div>
        {object.type === 'mindmap' ? (
          <p className="inspector-note">
            脑图宽高由主题数量和展开方向自动计算。调整展开方向或编辑主题后，尺寸会重新排布。
          </p>
        ) : null}
        <Field label="不透明度">
          <SliderField
            label="对象不透明度"
            value={Math.round(object.opacity * 100)}
            min={0}
            max={100}
            onChange={(opacity) => updateObject(object.id, { opacity: opacity / 100 })}
            formatValue={(value) => `${value}%`}
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="状态">
        <Field label="锁定" inline hint="锁定后不可拖动或缩放">
          <Toggle
            label="锁定对象"
            checked={object.locked}
            onChange={(locked) => updateObject(object.id, { locked })}
          />
        </Field>
        <Field label="隐藏" inline hint="隐藏后不在画布与演示中显示">
          <Toggle
            label="隐藏对象"
            checked={object.hidden}
            onChange={(hidden) => {
              updateObject(object.id, { hidden });
              if (hidden) setSelection(null);
            }}
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="镜头">
        {pathStep ? (
          <PathStepEditor step={pathStep} />
        ) : (
          <>
            <Button
              variant="soft"
              size="sm"
              block
              leadingIcon={<Route size={15} />}
              onClick={() => addObjectToPath(object.id)}
            >
              将对象加入路径
            </Button>
            <p className="inspector-note">
              也可以直接双击画布上的对象。镜头会按对象包围盒取景，并自动留出边距。
            </p>
          </>
        )}
      </InspectorSection>

      <InspectorSection title="层级">
        <div className="layer-grid">
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<ChevronsUp size={15} />}
            onClick={() => reorderObject(object.id, 'front')}
          >
            置顶
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<ChevronUp size={15} />}
            onClick={() => reorderObject(object.id, 'forward')}
          >
            上移
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<ChevronDown size={15} />}
            onClick={() => reorderObject(object.id, 'backward')}
          >
            下移
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<ChevronsDown size={15} />}
            onClick={() => reorderObject(object.id, 'back')}
          >
            置底
          </Button>
        </div>
      </InspectorSection>

      <div className="inspector-actions">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Copy size={15} />}
          onClick={duplicateSelection}
        >
          复制对象
        </Button>
        <Button
          variant="danger"
          size="sm"
          leadingIcon={<Trash2 size={15} />}
          onClick={deleteSelection}
        >
          删除
        </Button>
      </div>
    </>
  );
}
