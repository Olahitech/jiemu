import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CirclePlay,
  Minus,
  Play,
  StickyNote,
} from 'lucide-react';
import type { PathStep } from '@jiemu/core';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { SelectField } from '@/components/ui/SelectField';
import { SliderField } from '@/components/ui/SliderField';
import { useEditorStore } from '@/store/editorStore';
import { cn } from '@/lib/cn';
import { DIP_MAX, DIP_PRESETS, DURATION_MAX, DURATION_MIN, EASING_OPTIONS } from './options';

interface PathStepEditorProps {
  step: PathStep;
}

interface NotesFieldProps {
  value: string;
  onCommit: (value: string) => void;
}

function NotesField({ value, onCommit }: NotesFieldProps) {
  const [draft, setDraft] = useState(value);
  const skipCommitRef = useRef(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <textarea
      className="input input--textarea path-notes"
      aria-label="演讲者备注"
      rows={3}
      maxLength={4000}
      placeholder="写给自己看的提示，演示时按 N 查看。"
      value={draft}
      spellCheck={false}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (skipCommitRef.current) {
          skipCommitRef.current = false;
          return;
        }
        if (draft !== value) onCommit(draft);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          skipCommitRef.current = true;
          setDraft(value);
          event.currentTarget.blur();
        } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

/**
 * Shared camera-stop editor used by frame, object and region selections.
 * Keeping it in one place means a stop behaves identically whichever kind of
 * target owns it.
 */
export function PathStepEditor({ step }: PathStepEditorProps) {
  const project = useEditorStore((state) => state.project);
  const updatePathStep = useEditorStore((state) => state.updatePathStep);
  const previewPathStep = useEditorStore((state) => state.previewPathStep);
  const playPathFromStep = useEditorStore((state) => state.playPathFromStep);
  const removePathStep = useEditorStore((state) => state.removePathStep);
  const reorderPath = useEditorStore((state) => state.reorderPath);

  if (!project) return null;
  const pathIndex = project.path.findIndex((item) => item.id === step.id);
  if (pathIndex < 0) return null;

  const notesLength = step.notes.trim().length;

  return (
    <>
      <Field label="路径位置" hint={`共 ${project.path.length} 站`}>
        <div className="path-controls">
          <span className="path-controls__index">
            {`第 ${pathIndex + 1} 站`}
            {notesLength > 0 ? (
              <span className="path-controls__notes" title="此站有演讲者备注">
                <StickyNote size={12} />
                备注
              </span>
            ) : null}
          </span>
          <div className="path-controls__actions">
            <IconButton
              label="在路径中前移"
              tooltip="前移一站"
              size="sm"
              disabled={pathIndex <= 0}
              onClick={() => reorderPath(pathIndex, pathIndex - 1)}
            >
              <ArrowUp size={15} />
            </IconButton>
            <IconButton
              label="在路径中后移"
              tooltip="后移一站"
              size="sm"
              disabled={pathIndex >= project.path.length - 1}
              onClick={() => reorderPath(pathIndex, pathIndex + 1)}
            >
              <ArrowDown size={15} />
            </IconButton>
            <IconButton
              label="从路径中移除"
              tooltip="从路径移除"
              size="sm"
              onClick={() => removePathStep(step.id)}
            >
              <Minus size={15} />
            </IconButton>
          </div>
        </div>
      </Field>

      <Field label="时长">
        <SliderField
          label="进入动效时长"
          value={step.duration}
          min={DURATION_MIN}
          max={DURATION_MAX}
          step={50}
          onChange={(duration) => updatePathStep(step.id, { duration })}
          formatValue={(value) => `${value} ms`}
        />
      </Field>

      <Field label="缓动曲线">
        <SelectField
          label="进入缓动曲线"
          value={step.easing}
          options={EASING_OPTIONS}
          onChange={(easing) => updatePathStep(step.id, { easing })}
        />
      </Field>

      <Field label="飞行景深" hint="中段拉远再俯冲；低于 10% 几乎不可见">
        <SliderField
          label="进入动效飞行景深"
          value={Math.round(step.dip * 100)}
          min={0}
          max={Math.round(DIP_MAX * 100)}
          step={1}
          onChange={(dip) => updatePathStep(step.id, { dip: dip / 100 })}
          formatValue={(value) => `${value}%`}
        />
      </Field>
      <div className="dip-presets" role="group" aria-label="飞行景深预设">
        {DIP_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            className={cn(
              'dip-presets__item',
              Math.abs(step.dip - preset.value) < 0.005 && 'is-active',
            )}
            onClick={() => updatePathStep(step.id, { dip: preset.value })}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <Field label="取景边距" hint="目标四周留白，越大镜头拉得越远">
        <SliderField
          label="取景边距"
          value={Math.round(step.padding * 100)}
          min={0}
          max={45}
          step={1}
          onChange={(padding) => updatePathStep(step.id, { padding: padding / 100 })}
          formatValue={(value) => `${value}%`}
        />
      </Field>

      <Field label="演讲者备注" hint="演示时按 N 显示或隐藏">
        <NotesField
          value={step.notes}
          onCommit={(notes) => updatePathStep(step.id, { notes })}
        />
      </Field>

      <div className="path-step-actions">
        <Button
          variant="soft"
          size="sm"
          block
          leadingIcon={<Play size={14} />}
          onClick={() => previewPathStep(step.id)}
        >
          试飞这一站
        </Button>
        <Button
          variant="ghost"
          size="sm"
          block
          leadingIcon={<CirclePlay size={14} />}
          onClick={() => playPathFromStep(step.id)}
        >
          从这一站播放
        </Button>
      </div>
    </>
  );
}
