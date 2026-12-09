import {
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Maximize,
  Minimize,
  X,
} from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';

interface PresenterControlsProps {
  index: number;
  total: number;
  ended: boolean;
  overview: boolean;
  isFullscreen: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOverview: () => void;
  onFullscreen: () => void;
  onExit: () => void;
}

export function PresenterControls({
  index,
  total,
  ended,
  overview,
  isFullscreen,
  onPrev,
  onNext,
  onOverview,
  onFullscreen,
  onExit,
}: PresenterControlsProps) {
  return (
    <div className="presenter-controls" data-hud>
      <div className="presenter-controls__side">
        <button type="button" className="presenter-controls__exit" onClick={onExit}>
          <X size={15} />
          <span>退出</span>
        </button>
      </div>

      <div className="presenter-controls__nav">
        <IconButton
          label="上一站"
          tooltip="上一站 (←)"
          tooltipSide="top"
          size="sm"
          disabled={index === 0 && !ended && !overview}
          onClick={onPrev}
        >
          <ChevronLeft size={18} />
        </IconButton>
        <span className="presenter-controls__counter">
          <strong>{ended ? total : index + 1}</strong>
          <span>/ {total}</span>
        </span>
        <IconButton
          label="下一站"
          tooltip="下一站 (→ / Space)"
          tooltipSide="top"
          size="sm"
          disabled={ended}
          onClick={onNext}
        >
          <ChevronRight size={18} />
        </IconButton>
      </div>

      <div className={cn('presenter-controls__side', 'presenter-controls__side--end')}>
        <IconButton
          label={overview ? '关闭概览' : '打开概览'}
          tooltip="概览 (O)"
          tooltipSide="top"
          size="sm"
          active={overview}
          onClick={onOverview}
        >
          <Grid2X2 size={16} />
        </IconButton>
        <IconButton
          label={isFullscreen ? '退出全屏' : '进入全屏'}
          tooltip={isFullscreen ? '退出全屏 (F)' : '全屏 (F)'}
          tooltipSide="top"
          size="sm"
          onClick={onFullscreen}
        >
          {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
        </IconButton>
      </div>
    </div>
  );
}
