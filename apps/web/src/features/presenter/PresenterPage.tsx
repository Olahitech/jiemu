import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Loader2,
  Pencil,
  Play,
  RotateCcw,
  RotateCw,
  Smartphone,
  StickyNote,
  X,
} from 'lucide-react';
import {
  cameraForPathStop,
  cameraForProject,
  getPresentationSequence,
  getStepTransition,
  type Project,
} from '@jiemu/core';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Kbd } from '@/components/ui/Kbd';
import { PathStopPreview } from '@/components/scene/PathStopPreview';
import { cn } from '@/lib/cn';
import { projectRepository } from '@/services/projectRepository';
import { PresenterControls } from './PresenterControls';
import { PresenterStage } from './PresenterStage';
import { useCameraTween } from './useCameraTween';
import { useFullscreen } from './useFullscreen';
import { usePresentationOrientation } from './usePresentationOrientation';

export function PresenterPage() {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setProject(null);

    if (!projectId) {
      setLoading(false);
      return;
    }

    void projectRepository
      .get(projectId)
      .then((stored) => {
        if (cancelled) return;
        setProject(stored);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.warn('[解幕] 无法读取演示项目', projectId, error);
        setProject(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const sequence = useMemo(
    () => (project ? getPresentationSequence(project) : []),
    [project],
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [ended, setEnded] = useState(false);
  const [overview, setOverview] = useState(false);
  const [notesVisible, setNotesVisible] = useState(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef(0);
  const overviewRef = useRef(false);
  const { camera, animateTo, setImmediate } = useCameraTween({ x: 0, y: 0, zoom: 1 });
  const { isFullscreen, toggle: toggleFullscreen, exit: exitFullscreen } = useFullscreen();
  const orientation = usePresentationOrientation();
  const swipeRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    startedAt: number;
  } | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);

  stepRef.current = stepIndex;
  overviewRef.current = overview;

  useEffect(() => {
    // StrictMode mounts effects twice in development. Defer cleanup so the
    // simulated unmount does not cancel the fullscreen request made by the
    // presentation entry gesture. A real unmount still releases both.
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    return () => {
      cleanupTimerRef.current = window.setTimeout(() => {
        cleanupTimerRef.current = null;
        void exitFullscreen();
      }, 0);
    };
  }, [exitFullscreen]);

  useEffect(() => {
    if (loading) return;
    const element = rootRef.current;
    if (!element) return;

    const update = () => {
      const rect = element.getBoundingClientRect();
      setViewport({ width: Math.round(rect.width), height: Math.round(rect.height) });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [loading]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (project) {
      document.title = `${project.title.trim() || '未命名演示'} — 解幕演示`;
    }
  }, [project?.title]);

  useEffect(() => {
    if (!project || viewport.width === 0 || sequence.length === 0) return;
    const index = Math.min(stepRef.current, sequence.length - 1);
    const target = overviewRef.current
      ? cameraForProject(project, viewport, 0.1)
      : cameraForPathStop(sequence[index]!, viewport);
    setImmediate(target);
  }, [project?.id, sequence, setImmediate, viewport.height, viewport.width]);

  const goToStep = useCallback(
    (index: number, options: { instant?: boolean } = {}) => {
      if (!project || viewport.width === 0 || sequence.length === 0) return;
      const clamped = Math.max(0, Math.min(sequence.length - 1, index));
      const item = sequence[clamped];
      setStepIndex(clamped);
      setEnded(false);
      setOverview(false);

      const target = cameraForPathStop(item!, viewport);
      if (options.instant) {
        setImmediate(target);
        return;
      }
      animateTo(target, getStepTransition(project, item.stepIndex));
    },
    [project, viewport, sequence, animateTo, setImmediate],
  );

  const toggleOverview = useCallback(() => {
    if (!project || viewport.width === 0) return;
    if (overview) {
      goToStep(stepIndex);
      return;
    }
    setOverview(true);
    setEnded(false);
    setNotesVisible(false);
    animateTo(cameraForProject(project, viewport, 0.1), {
      duration: 650,
      easing: 'smooth',
      dip: 0.05,
    });
  }, [project, viewport, overview, stepIndex, goToStep, animateTo]);

  const next = useCallback(() => {
    if (overview) {
      goToStep(stepIndex);
      return;
    }
    if (ended || sequence.length === 0) return;
    if (stepIndex >= sequence.length - 1) {
      setEnded(true);
      return;
    }
    goToStep(stepIndex + 1);
  }, [overview, ended, sequence.length, stepIndex, goToStep]);

  const prev = useCallback(() => {
    if (ended) {
      setEnded(false);
      goToStep(sequence.length - 1);
      return;
    }
    if (overview) {
      goToStep(stepIndex);
      return;
    }
    if (stepIndex <= 0) return;
    goToStep(stepIndex - 1);
  }, [ended, overview, sequence.length, stepIndex, goToStep]);

  const goFirst = useCallback(() => goToStep(0), [goToStep]);
  const goLast = useCallback(() => goToStep(sequence.length - 1), [goToStep, sequence.length]);
  const replay = useCallback(() => {
    setEnded(false);
    goToStep(0);
  }, [goToStep]);
  const exit = useCallback(() => {
    // Leaving the presenter should never strand the editor in a locked
    // landscape fullscreen session.
    void exitFullscreen();
    navigate(`/editor/${projectId}`);
  }, [exitFullscreen, navigate, projectId]);

  const onStagePointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    const target = event.target as Element;
    if (
      target.closest(
        'button, a, input, textarea, select, [data-hud], .presenter-overview, .presenter-end, .presenter-notes, .presenter-rotate',
      )
    ) {
      return;
    }
    swipeRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startedAt: performance.now(),
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort; the gesture still works in-place.
    }
  }, []);

  const onStagePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const start = swipeRef.current;
      if (!start || start.pointerId !== event.pointerId) return;
      swipeRef.current = null;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // The browser may have released it already.
      }

      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (
        performance.now() - start.startedAt > 1500 ||
        Math.abs(dx) < 44 ||
        Math.abs(dx) < Math.abs(dy) * 1.2
      ) {
        return;
      }
      if (dx < 0) next();
      else prev();
    },
    [next, prev],
  );

  const onStagePointerCancel = useCallback(() => {
    swipeRef.current = null;
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          event.preventDefault();
          next();
          break;
        case 'ArrowLeft':
        case 'PageUp':
          event.preventDefault();
          prev();
          break;
        case 'Home':
          event.preventDefault();
          goFirst();
          break;
        case 'End':
          event.preventDefault();
          goLast();
          break;
        case 'o':
        case 'O':
          event.preventDefault();
          toggleOverview();
          break;
        case 'n':
        case 'N':
          event.preventDefault();
          setNotesVisible((visible) => (overview ? false : !visible));
          break;
        case 'f':
        case 'F':
          event.preventDefault();
          void toggleFullscreen();
          break;
        case 'Escape':
          event.preventDefault();
          if (notesVisible) setNotesVisible(false);
          else if (overview) goToStep(stepIndex);
          else exit();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    next,
    prev,
    goFirst,
    goLast,
    toggleOverview,
    toggleFullscreen,
    overview,
    goToStep,
    stepIndex,
    exit,
    notesVisible,
  ]);

  if (loading) {
    return (
      <div className="presenter-state">
        <Logo size={34} tone="dark" />
        <Loader2 size={22} className="spin" aria-hidden="true" />
        <h1>正在准备演示</h1>
        <p>从浏览器本地数据库读取项目…</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="presenter-state">
        <Logo size={34} tone="dark" />
        <h1>找不到这个演示</h1>
        <p>它可能已被删除，或者链接不完整。</p>
        <Button variant="primary" onClick={() => navigate('/')}>
          返回工作台
        </Button>
      </div>
    );
  }

  if (sequence.length === 0) {
    return (
      <div className="presenter-state">
        <Logo size={34} tone="dark" />
        <h1>这个演示还没有镜头</h1>
        <p>先回到编辑器，创建一个框架并加入路径，就可以开始演示。</p>
        <Button variant="primary" onClick={exit}>
          回到编辑器
        </Button>
      </div>
    );
  }

  const progress = sequence.length
    ? Math.round(((ended ? sequence.length : stepIndex + 1) / sequence.length) * 100)
    : 0;
  const current = sequence[Math.min(stepIndex, sequence.length - 1)]!;

  return (
    <div
      className="presenter"
      ref={rootRef}
      onPointerDown={onStagePointerDown}
      onPointerUp={onStagePointerUp}
      onPointerCancel={onStagePointerCancel}
    >
      {viewport.width > 0 ? (
        <PresenterStage project={project} camera={camera} viewport={viewport} />
      ) : null}

      <div className="presenter__watermark">
        <Logo size={18} showWordmark={false} />
        <span>{project.title.trim() || '未命名演示'}</span>
      </div>

      {orientation.showPrompt ? (
        <div
          className="presenter-rotate"
          role="dialog"
          aria-modal="true"
          aria-labelledby="presenter-rotate-title"
        >
          <div className="presenter-rotate__card">
            <span className="presenter-rotate__device" aria-hidden="true">
              <Smartphone size={32} />
            </span>
            <span className="presenter-rotate__eyebrow">LANDSCAPE</span>
            <h2 id="presenter-rotate-title">把手机横过来</h2>
            <p>
              {orientation.lockFailed
                ? '浏览器没有允许自动旋转，请手动把手机横屏。'
                : '横屏能获得更大的演示舞台。'}
              {!orientation.lockSupported
                ? ' 当前浏览器不支持网页锁定屏幕方向，请手动旋转手机。'
                : ''}
            </p>
            <div className="presenter-rotate__actions">
              {orientation.lockSupported ? (
                <Button
                  variant="primary"
                  leadingIcon={<RotateCw size={16} />}
                  onClick={() => void orientation.requestLandscape()}
                >
                  自动横屏
                </Button>
              ) : null}
              <Button variant="ghost" onClick={orientation.dismiss}>
                继续竖屏观看
              </Button>
            </div>
            <span className="presenter-rotate__hint">横屏后可用左右滑动切换镜头</span>
          </div>
        </div>
      ) : null}

      {orientation.showRotateButton ? (
        <button
          type="button"
          className="presenter-rotate-button"
          onClick={orientation.reopen}
          aria-label="横屏观看"
        >
          <Smartphone size={14} />
          <span>横屏</span>
        </button>
      ) : null}

      <div className="presenter__hint">
        <Kbd>→</Kbd>
        <span>下一站</span>
        <Kbd>O</Kbd>
        <span>概览</span>
        <Kbd>N</Kbd>
        <span>备注</span>
      </div>

      {notesVisible ? (
        <aside className="presenter-notes" role="dialog" aria-label="演讲者备注">
          <header className="presenter-notes__header">
            <span>
              <StickyNote size={14} />
              演讲者备注
            </span>
            <IconButton
              label="关闭备注"
              tooltip="关闭备注"
              size="sm"
              onClick={() => setNotesVisible(false)}
            >
              <X size={15} />
            </IconButton>
          </header>
          <div className="presenter-notes__body">
            <span className="presenter-notes__eyebrow">
              第 {stepIndex + 1} / {sequence.length} 站 · {current.label}
            </span>
            {current.step.notes.trim() ? (
              <p>{current.step.notes}</p>
            ) : (
              <p className="presenter-notes__empty">
                这一站还没有备注。回到编辑器，在路径步骤里填写即可。
              </p>
            )}
          </div>
          <footer className="presenter-notes__footer">
            <Kbd>N</Kbd> 隐藏备注 · 观众看不到这个面板
          </footer>
        </aside>
      ) : null}

      <div className="presenter-progress" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>

      {overview ? (
        <div
          className="presenter-overview"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) goToStep(stepIndex);
          }}
        >
          <header className="presenter-overview__header">
            <span className="presenter-overview__eyebrow">OVERVIEW</span>
            <h2>选择下一站</h2>
            <p>点击任意镜头，镜头会飞过去。</p>
          </header>
          <div className="presenter-overview__grid">
            {sequence.map((item, index) => (
              <button
                key={item.step.id}
                type="button"
                className={cn(
                  'presenter-overview__card',
                  index === stepIndex && !ended && 'is-active',
                )}
                onClick={() => goToStep(index)}
              >
                <span className="presenter-overview__thumb">
                  <PathStopPreview project={project} stop={item} />
                </span>
                <span className="presenter-overview__meta">
                  <strong>{String(index + 1).padStart(2, '0')}</strong>
                  <span>{item.label}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="presenter-overview__hint">
            <Kbd>O</Kbd> 或 <Kbd>Esc</Kbd> 关闭概览
          </p>
        </div>
      ) : null}

      {ended ? (
        <div className="presenter-end">
          <div className="presenter-end__card">
            <Logo size={30} tone="dark" />
            <span className="presenter-end__eyebrow">THE END</span>
            <h2>{project.title.trim() || '未命名演示'}</h2>
            <p>演示结束。按 ← 回到最后一站，或者重新播放。</p>
            <div className="presenter-end__actions">
              <Button
                variant="primary"
                leadingIcon={<RotateCcw size={16} />}
                onClick={replay}
              >
                重新播放
              </Button>
              <Button
                variant="ghost"
                leadingIcon={<Pencil size={15} />}
                onClick={exit}
              >
                回到编辑器
              </Button>
            </div>
            <span className="presenter-end__hint">
              <Play size={12} />
              按 Esc 退出演示
            </span>
          </div>
        </div>
      ) : null}

      <PresenterControls
        index={stepIndex}
        total={sequence.length}
        ended={ended}
        overview={overview}
        isFullscreen={isFullscreen}
        onPrev={prev}
        onNext={next}
        onOverview={toggleOverview}
        onFullscreen={() => void toggleFullscreen()}
        onExit={exit}
      />
    </div>
  );
}
