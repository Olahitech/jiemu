import { expandRect, type PathStop, type Project } from '@jiemu/core';
import { ScenePreview } from './ScenePreview';

interface PathStopPreviewProps {
  project: Project;
  stop: PathStop;
}

/**
 * Thumbnail for one path stop. Frame stops show the frame itself; object and
 * rect stops show a little context around the camera target.
 */
export function PathStopPreview({ project, stop }: PathStopPreviewProps) {
  if (stop.target.type === 'frame' && stop.frame) {
    return <ScenePreview project={project} frame={stop.frame} label={stop.label} />;
  }

  const margin = Math.max(32, Math.min(stop.rect.width, stop.rect.height) * 0.16);
  return (
    <ScenePreview
      project={project}
      view={expandRect(stop.rect, margin)}
      label={stop.label}
    />
  );
}
