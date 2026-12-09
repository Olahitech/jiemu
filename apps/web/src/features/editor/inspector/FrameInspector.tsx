import {
  Copy,
  Crosshair,
  Frame as FrameIcon,
  Route,
  Scan,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_FRAME_BACKGROUND,
  DEFAULT_FRAME_BORDER,
  getFrameContents,
  getPathIndex,
  getPathStepForFrame,
  type FrameMode,
} from '@jiemu/core';
import { Button } from '@/components/ui/Button';
import { ColorField } from '@/components/ui/ColorField';
import { Field } from '@/components/ui/Field';
import { InspectorSection } from '@/components/ui/InspectorSection';
import { NumberField } from '@/components/ui/NumberField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SliderField } from '@/components/ui/SliderField';
import { TextInput } from '@/components/ui/TextInput';
import { Toggle } from '@/components/ui/Toggle';
import { useEditorStore } from '@/store/editorStore';
import { PathStepEditor } from './PathStepEditor';

interface FrameInspectorProps {
  frameId: string;
}

export function FrameInspector({ frameId }: FrameInspectorProps) {
  const project = useEditorStore((state) => state.project);
  const updateFrame = useEditorStore((state) => state.updateFrame);
  const addFrameToPath = useEditorStore((state) => state.addFrameToPath);
  const fitFrame = useEditorStore((state) => state.fitFrame);
  const duplicateSelection = useEditorStore((state) => state.duplicateSelection);
  const deleteSelection = useEditorStore((state) => state.deleteSelection);

  const frame = project?.frames.find((item) => item.id === frameId);
  if (!project || !frame) return null;

  const pathIndex = getPathIndex(project, frame.id);
  const step = getPathStepForFrame(project, frame.id);
  const camera = frame.mode === 'camera';
  const contents = getFrameContents(project, frame);

  const changeMode = (mode: FrameMode) => {
    if (mode === frame.mode) return;
    updateFrame(
      frame.id,
      mode === 'camera'
        ? {
            mode,
            background: 'transparent',
            borderColor: project.settings.accent,
            borderWidth: 1.5,
            shadow: false,
          }
        : {
            mode,
            background:
              frame.background === 'transparent' ? DEFAULT_FRAME_BACKGROUND : frame.background,
            borderColor:
              frame.borderColor === project.settings.accent
                ? DEFAULT_FRAME_BORDER
                : frame.borderColor,
            shadow: true,
          },
    );
  };

  return (
    <>
      <div className="inspector__hero">
        <span className="inspector__hero-icon">{camera ? <Scan size={18} /> : <FrameIcon size={18} />}</span>
        <div>
          <span className="inspector__eyebrow">
            {camera ? 'ATTENTION' : 'FRAME'}{' '}
            {pathIndex >= 0 ? `· 第 ${pathIndex + 1} 站` : '· 未入路径'}
          </span>
          <h2 className="inspector__title">{frame.name}</h2>
          <p className="inspector__subtitle">
            {camera ? '只改变镜头注意力，不渲染卡片。' : '镜头站点与画面样式。'}
          </p>
        </div>
      </div>

      <InspectorSection title="类型">
        <SegmentedControl<FrameMode>
          label="框架类型"
          value={frame.mode}
          onChange={changeMode}
          options={[
            { value: 'page', label: '页面框架', icon: <FrameIcon size={14} /> },
            { value: 'camera', label: '取景框', icon: <Scan size={14} /> },
          ]}
        />
        <p className="inspector-note inspector-note--tight">
          {camera
            ? `当前取景框内有 ${contents.length} 个对象入镜，演示时不会显示边框或底色。`
            : '页面框架承载内容，会以卡片形式出现在画布与演示中。'}
        </p>
      </InspectorSection>

      <InspectorSection title={camera ? '取景框' : '框架'}>
        <Field label="名称">
          <TextInput
            label="框架名称"
            value={frame.name}
            maxLength={120}
            onCommit={(name) => updateFrame(frame.id, { name })}
          />
        </Field>

        {pathIndex < 0 ? (
          <Button
            variant="soft"
            size="sm"
            block
            leadingIcon={<Route size={15} />}
            onClick={() => addFrameToPath(frame.id)}
          >
            加入演示路径
          </Button>
        ) : (
          <p className="inspector-note inspector-note--tight">
            已在演示路径第 {pathIndex + 1} 站，可在下方调整镜头语言。
          </p>
        )}
      </InspectorSection>

      <InspectorSection title="布局">
        <div className="field-grid">
          <Field label="X">
            <NumberField
              label="框架 X 坐标"
              value={frame.x}
              onChange={(x) => updateFrame(frame.id, { x })}
            />
          </Field>
          <Field label="Y">
            <NumberField
              label="框架 Y 坐标"
              value={frame.y}
              onChange={(y) => updateFrame(frame.id, { y })}
            />
          </Field>
          <Field label="宽">
            <NumberField
              label="框架宽度"
              value={frame.width}
              min={160}
              onChange={(width) => updateFrame(frame.id, { width })}
            />
          </Field>
          <Field label="高">
            <NumberField
              label="框架高度"
              value={frame.height}
              min={100}
              onChange={(height) => updateFrame(frame.id, { height })}
            />
          </Field>
        </div>
        <Button
          variant="ghost"
          size="sm"
          block
          leadingIcon={<Crosshair size={15} />}
          onClick={() => fitFrame(frame.id)}
        >
          {camera ? '聚焦此取景框' : '聚焦此框架'}
        </Button>
      </InspectorSection>

      <InspectorSection title="外观">
        {camera ? (
          <div className="inspector-note">
            取景框只表达注意力：演示中不绘制底色、边框或投影。虚线仅用于编辑时识别。
          </div>
        ) : (
          <Field label="背景色">
            <ColorField
              label="框架背景色"
              value={frame.background}
              onChange={(background) => updateFrame(frame.id, { background })}
            />
          </Field>
        )}
        {!camera ? (
          <Field label="边框色">
            <ColorField
              label="框架边框色"
              value={frame.borderColor}
              onChange={(borderColor) => updateFrame(frame.id, { borderColor })}
            />
          </Field>
        ) : null}
        <Field label="边框粗细">
          <SliderField
            label="框架边框粗细"
            value={frame.borderWidth}
            min={0}
            max={12}
            step={0.5}
            onChange={(borderWidth) => updateFrame(frame.id, { borderWidth })}
            formatValue={(value) => `${value} px`}
          />
        </Field>
        <Field label="圆角">
          <SliderField
            label="框架圆角"
            value={frame.radius}
            min={0}
            max={120}
            onChange={(radius) => updateFrame(frame.id, { radius })}
            formatValue={(value) => `${value} px`}
          />
        </Field>
        {!camera ? (
          <Field label="投影" hint="让框架浮在画布上" inline>
            <Toggle
              label="框架投影"
              checked={frame.shadow}
              onChange={(shadow) => updateFrame(frame.id, { shadow })}
            />
          </Field>
        ) : null}
        {!camera ? (
          <Field label="裁剪内容" hint="超出框架的对象不显示" inline>
            <Toggle
              label="裁剪框架内容"
              checked={frame.clipContent}
              onChange={(clipContent) => updateFrame(frame.id, { clipContent })}
            />
          </Field>
        ) : null}
      </InspectorSection>

      <InspectorSection title="镜头语言">
        {step ? (
          <PathStepEditor step={step} />
        ) : (
          <div className="inspector-note">
            这个框架还不在演示路径中。加入路径后，可以单独设置进入时的镜头语言。
          </div>
        )}
      </InspectorSection>

      <div className="inspector-actions">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Copy size={15} />}
          onClick={duplicateSelection}
        >
          {camera ? '复制取景框' : '复制框架'}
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
