import type { Camera, Frame, Project, Viewport } from '@jiemu/core';
import { FrameClip } from '@/components/scene/FrameClip';
import { SceneObjectVisual } from '@/components/scene/SceneObjectVisual';
import { worldTransform } from '@/lib/cameraStyle';
import { cn } from '@/lib/cn';

interface PresenterStageProps {
  project: Project;
  camera: Camera;
  viewport: Viewport;
  className?: string;
}

export function PresenterStage({ project, camera, viewport, className }: PresenterStageProps) {
  const clipFrames = new Map<string, Frame>(
    project.frames
      .filter((frame) => frame.mode === 'page' && frame.clipContent)
      .map((frame) => [frame.id, frame]),
  );

  return (
    <div
      className={cn('presenter-stage', className)}
      style={{ background: project.canvas.background }}
      aria-hidden="true"
    >
      <div className="presenter-world" style={{ transform: worldTransform(camera, viewport) }}>
        {project.frames
          .filter((frame) => frame.mode === 'page')
          .map((frame) => (
            <div
              key={frame.id}
              className="presenter-frame"
              style={{
                left: frame.x,
                top: frame.y,
                width: frame.width,
                height: frame.height,
                background: frame.background,
                borderColor: frame.borderColor,
                borderWidth: frame.borderWidth,
                borderRadius: frame.radius,
                boxShadow: frame.shadow ? '0 40px 120px rgba(20, 16, 10, 0.18)' : 'none',
              }}
            />
          ))}
        {project.objects.map((object) => {
          if (object.hidden) return null;
          const clipFrame = object.frameId ? clipFrames.get(object.frameId) : undefined;
          const node = (
            <SceneObjectVisual key={object.id} object={object} className="presenter-object" />
          );
          return clipFrame ? (
            <FrameClip key={object.id} frame={clipFrame}>
              {node}
            </FrameClip>
          ) : (
            node
          );
        })}
      </div>
    </div>
  );
}
