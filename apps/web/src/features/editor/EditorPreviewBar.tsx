import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { getPresentationSequence } from '@jiemu/core';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { useEditorStore } from '@/store/editorStore';

/**
 * Editor-only preview strip. It appears as soon as the user previews a stop
 * and owns the scrub slider, so the canvas itself stays uncluttered.
 */
export function EditorPreviewBar() {
  const project = useEditorStore((state) => state.project);
  const previewStepIndex = useEditorStore((state) => state.previewStepIndex);
  const previewPlaying = useEditorStore((state) => state.previewPlaying);
  const previewPreviousStep = useEditorStore((state) => state.previewPreviousStep);
  const previewNextStep = useEditorStore((state) => state.previewNextStep);
  const togglePreviewPlayback = useEditorStore((state) => state.togglePreviewPlayback);
  const scrubToPathStep = useEditorStore((state) => state.scrubToPathStep);
  const playPathFromStep = useEditorStore((state) => state.playPathFromStep);
  const exitPreview = useEditorStore((state) => state.exitPreview);

  if (!project || previewStepIndex === null) return null;

  const stops = getPresentationSequence(project);
  const stop = stops[previewStepIndex];
  if (!stop) return null;

  return (
    <div className="editor-preview-bar" role="region" aria-label="镜头预览">
      <span className="editor-preview-bar__status">
        <span className="editor-preview-bar__dot" aria-hidden="true" />
        预览
      </span>
      <span className="editor-preview-bar__label">
        第 {previewStepIndex + 1} / {stops.length} 站 · {stop.label}
      </span>

      <div className="editor-preview-bar__transport">
        <IconButton
          label="上一站"
          tooltip="上一站"
          size="sm"
          disabled={previewStepIndex <= 0}
          onClick={previewPreviousStep}
        >
          <SkipBack size={15} />
        </IconButton>
        <IconButton
          label={previewPlaying ? '暂停预览' : '播放预览'}
          tooltip={previewPlaying ? '暂停' : '播放'}
          size="sm"
          active={previewPlaying}
          onClick={togglePreviewPlayback}
        >
          {previewPlaying ? <Pause size={15} /> : <Play size={15} />}
        </IconButton>
        <IconButton
          label="下一站"
          tooltip="下一站"
          size="sm"
          disabled={previewStepIndex >= stops.length - 1}
          onClick={previewNextStep}
        >
          <SkipForward size={15} />
        </IconButton>
      </div>

      <input
        type="range"
        className="editor-preview-bar__range"
        aria-label="镜头进度"
        min={0}
        max={Math.max(0, stops.length - 1)}
        step={1}
        value={previewStepIndex}
        onChange={(event) => scrubToPathStep(Number(event.target.value))}
      />

      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<Play size={14} />}
        onClick={() => playPathFromStep(stop.step.id)}
      >
        从当前站播放
      </Button>
      <IconButton label="退出预览" tooltip="退出预览 (Esc)" size="sm" onClick={exitPreview}>
        <X size={15} />
      </IconButton>
    </div>
  );
}
