import type { ReactNode } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  LockOpen,
  Route,
  Scan,
  Trash2,
} from 'lucide-react';
import type { AlignMode, DistributeAxis } from '@jiemu/core';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { InspectorSection } from '@/components/ui/InspectorSection';
import { NumberField } from '@/components/ui/NumberField';
import { useEditorStore, type Selection } from '@/store/editorStore';

interface MultiInspectorProps {
  selection: Selection;
}

const ALIGN_ACTIONS: Array<{ mode: AlignMode; label: string; icon: ReactNode }> = [
  { mode: 'left', label: '左对齐', icon: <AlignStartVertical size={15} /> },
  { mode: 'hcenter', label: '水平居中', icon: <AlignCenterVertical size={15} /> },
  { mode: 'right', label: '右对齐', icon: <AlignEndVertical size={15} /> },
  { mode: 'top', label: '顶对齐', icon: <AlignStartHorizontal size={15} /> },
  { mode: 'vcenter', label: '垂直居中', icon: <AlignCenterHorizontal size={15} /> },
  { mode: 'bottom', label: '底对齐', icon: <AlignEndHorizontal size={15} /> },
];

const DISTRIBUTE_ACTIONS: Array<{
  axis: DistributeAxis;
  label: string;
  icon: ReactNode;
}> = [
  {
    axis: 'horizontal',
    label: '水平等距分布',
    icon: <AlignHorizontalDistributeCenter size={15} />,
  },
  {
    axis: 'vertical',
    label: '垂直等距分布',
    icon: <AlignVerticalDistributeCenter size={15} />,
  },
];

export function MultiInspector({ selection }: MultiInspectorProps) {
  const project = useEditorStore((state) => state.project);
  const alignSelection = useEditorStore((state) => state.alignSelection);
  const distributeSelection = useEditorStore((state) => state.distributeSelection);
  const spaceSelection = useEditorStore((state) => state.spaceSelection);
  const updateObjects = useEditorStore((state) => state.updateObjects);
  const duplicateSelection = useEditorStore((state) => state.duplicateSelection);
  const deleteSelection = useEditorStore((state) => state.deleteSelection);
  const addCameraFrameFromSelection = useEditorStore(
    (state) => state.addCameraFrameFromSelection,
  );
  const addSelectionToPath = useEditorStore((state) => state.addSelectionToPath);
  const setSelection = useEditorStore((state) => state.setSelection);

  if (!project) return null;

  const count = selection.ids.length;
  const isFrame = selection.type === 'frame';
  const objects = isFrame
    ? []
    : project.objects.filter((object) => selection.ids.includes(object.id));
  const targets = isFrame
    ? project.frames.filter((frame) => selection.ids.includes(frame.id))
    : objects;

  const allLocked = objects.length > 0 && objects.every((object) => object.locked);
  const allHidden = objects.length > 0 && objects.every((object) => object.hidden);

  const sortedX = [...targets].sort((a, b) => a.x - b.x);
  const sortedY = [...targets].sort((a, b) => a.y - b.y);
  const horizontalGap =
    sortedX.length >= 2
      ? Math.max(0, Math.round(sortedX[1]!.x - (sortedX[0]!.x + sortedX[0]!.width)))
      : 0;
  const verticalGap =
    sortedY.length >= 2
      ? Math.max(0, Math.round(sortedY[1]!.y - (sortedY[0]!.y + sortedY[0]!.height)))
      : 0;

  const toggleLock = () => {
    updateObjects(
      objects.map((object) => object.id),
      { locked: !allLocked },
    );
  };

  const toggleHidden = () => {
    updateObjects(
      objects.map((object) => object.id),
      { hidden: !allHidden },
    );
    if (!allHidden) setSelection(null);
  };

  return (
    <>
      <div className="inspector__hero">
        <span className="inspector__hero-icon">
          <Layers size={18} />
        </span>
        <div>
          <span className="inspector__eyebrow">MULTI SELECTION</span>
          <h2 className="inspector__title">
            已选 {count} 个{isFrame ? '框架' : '对象'}
          </h2>
          <p className="inspector__subtitle">批量对齐、分布、移动或删除。</p>
        </div>
      </div>

      <InspectorSection title="对齐">
        <div className="arrange-grid">
          {ALIGN_ACTIONS.map((action) => (
            <IconButton
              key={action.mode}
              label={action.label}
              tooltip={action.label}
              size="sm"
              onClick={() => alignSelection(action.mode)}
            >
              {action.icon}
            </IconButton>
          ))}
        </div>
      </InspectorSection>

      <InspectorSection title="分布">
        <div className="arrange-grid arrange-grid--pair">
          {DISTRIBUTE_ACTIONS.map((action) => (
            <IconButton
              key={action.axis}
              label={action.label}
              tooltip={count < 3 ? '至少选择 3 个对象' : action.label}
              size="sm"
              disabled={count < 3}
              onClick={() => distributeSelection(action.axis)}
            >
              {action.icon}
            </IconButton>
          ))}
        </div>
        <p className="inspector-note">
          {count < 3 ? '等距分布至少需要 3 个目标。' : '外侧目标保持不动，中间目标自动等距。'}
        </p>
      </InspectorSection>

      {count >= 2 ? (
        <InspectorSection title="间距">
          <div className="field-grid">
            <Field label="水平间距">
              <NumberField
                label="水平间距数值"
                value={horizontalGap}
                min={0}
                max={100_000}
                suffix="px"
                onChange={(gap) => spaceSelection('horizontal', gap)}
              />
            </Field>
            <Field label="垂直间距">
              <NumberField
                label="垂直间距数值"
                value={verticalGap}
                min={0}
                max={100_000}
                suffix="px"
                onChange={(gap) => spaceSelection('vertical', gap)}
              />
            </Field>
          </div>
          <p className="inspector-note">
            输入数值后，所选目标会保持当前顺序并按固定间距排列；拖动时靠近等距位置也会吸附并显示间距。
          </p>
        </InspectorSection>
      ) : null}

      <InspectorSection title="取景">
        <Button
          variant="soft"
          size="sm"
          block
          leadingIcon={<Route size={15} />}
          onClick={() => addSelectionToPath()}
        >
          将所选内容加入路径
        </Button>
        <p className="inspector-note">
          多选会生成一个包围所选内容的自由区域镜头，适合一次性框住整组内容。
        </p>
        <Button
          variant="ghost"
          size="sm"
          block
          leadingIcon={<Scan size={15} />}
          onClick={() => addCameraFrameFromSelection()}
        >
          用所选内容创建取景框
        </Button>
        <p className="inspector-note">
          取景框会包围所选内容并自动加入演示路径，演示时只移动镜头，不显示卡片。
        </p>
      </InspectorSection>

      {objects.length > 0 ? (
        <InspectorSection title="状态">
          <div className="inspector-button-row">
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={allLocked ? <LockOpen size={15} /> : <Lock size={15} />}
              onClick={toggleLock}
            >
              {allLocked ? '全部解锁' : '全部锁定'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={allHidden ? <Eye size={15} /> : <EyeOff size={15} />}
              onClick={toggleHidden}
            >
              {allHidden ? '全部显示' : '全部隐藏'}
            </Button>
          </div>
        </InspectorSection>
      ) : null}

      <div className="inspector-actions">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Copy size={15} />}
          onClick={duplicateSelection}
        >
          批量复制
        </Button>
        <Button
          variant="danger"
          size="sm"
          leadingIcon={<Trash2 size={15} />}
          onClick={deleteSelection}
        >
          批量删除
        </Button>
      </div>
    </>
  );
}
