import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileJson,
  FolderOpen,
  Keyboard,
  Maximize2,
  MousePointerClick,
  Play,
  Plus,
  Presentation,
  Route,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { createProject, type Project } from '@jiemu/core';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Toaster } from '@/components/ui/Toaster';
import { formatDate } from '@/lib/format';
import { readFileAsText } from '@/lib/dom';
import { beginPresentation } from '@/lib/orientation';
import { exportProjectFile } from '@/services/projectFiles';
import {
  projectRepository,
  subscribeToProjectChanges,
  type ProjectSummary,
} from '@/services/projectRepository';
import { useUIStore } from '@/store/uiStore';
import { HeroCanvas } from './HeroCanvas';
import { ProjectCard } from './ProjectCard';

interface ProjectItem {
  summary: ProjectSummary;
  project: Project;
}

export function HomePage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const refreshSequence = useRef(0);
  const pushToast = useUIStore((state) => state.pushToast);

  const refresh = useCallback(async () => {
    const sequence = refreshSequence.current + 1;
    refreshSequence.current = sequence;
    try {
      const summaries = await projectRepository.list();
      const next = (
        await Promise.all(
          summaries.map(async (summary) => {
            const project = await projectRepository.get(summary.id);
            return project ? { summary, project } : null;
          }),
        )
      ).filter((item): item is ProjectItem => item !== null);
      if (refreshSequence.current === sequence) setItems(next);
    } catch (error) {
      if (refreshSequence.current !== sequence) return;
      pushToast({
        title: '无法读取本地项目',
        description: error instanceof Error ? error.message : '浏览器存储不可用。',
        tone: 'error',
      });
    } finally {
      if (refreshSequence.current === sequence) setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => subscribeToProjectChanges(() => void refresh()), [refresh]);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      // A full-page editor session can put the workspace in the back/forward
      // cache. Re-read IndexedDB when that cached document is restored.
      if (event.persisted) void refresh();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [refresh]);

  useEffect(() => {
    document.title = '解幕 — 别做 PPT，把想法放进展开的画布';
    void (async () => {
      try {
        await projectRepository.ensureSeeded();
      } catch (error) {
        pushToast({
          title: '无法初始化本地数据',
          description: error instanceof Error ? error.message : '浏览器存储不可用。',
          tone: 'error',
        });
      }
      await refresh();
    })();
  }, [pushToast, refresh]);

  const createNew = useCallback(async () => {
    try {
      const project = createProject({ title: '未命名演示' });
      await projectRepository.create(project);
      navigate(`/editor/${project.id}`);
    } catch (error) {
      pushToast({
        title: '无法新建演示',
        description: error instanceof Error ? error.message : '浏览器存储不可用。',
        tone: 'error',
      });
    }
  }, [navigate, pushToast]);

  const openSample = useCallback(async () => {
    try {
      const sample = await projectRepository.createSample();
      navigate(`/editor/${sample.id}`);
    } catch (error) {
      pushToast({
        title: '无法创建示例',
        description: error instanceof Error ? error.message : '浏览器存储不可用。',
        tone: 'error',
      });
    }
  }, [navigate, pushToast]);

  const handleImportFile = useCallback(
    async (file: File) => {
      setImporting(true);
      try {
        const json = await readFileAsText(file);
        const project = await projectRepository.importJson(json);
        pushToast({
          title: '导入成功',
          description: `“${project.title}”已保存到本地。`,
          tone: 'success',
        });
        navigate(`/editor/${project.id}`);
      } catch (error) {
        pushToast({
          title: '导入失败',
          description: error instanceof Error ? error.message : '文件格式不正确。',
          tone: 'error',
        });
      } finally {
        setImporting(false);
      }
    },
    [navigate, pushToast],
  );

  const handleDuplicate = useCallback(
    async (id: string) => {
      try {
        const copy = await projectRepository.duplicate(id);
        if (copy) {
          await refresh();
          pushToast({ title: '已创建副本', description: copy.title, tone: 'success' });
        }
      } catch (error) {
        pushToast({
          title: '复制失败',
          description: error instanceof Error ? error.message : '请稍后重试。',
          tone: 'error',
        });
      }
    },
    [pushToast, refresh],
  );

  const handleExport = useCallback(
    (project: Project) => {
      try {
        exportProjectFile(project);
        pushToast({
          title: '项目已导出',
          description: '这个 .jiemu.json 文件可以再次导入任何浏览器。',
          tone: 'success',
        });
      } catch (error) {
        pushToast({
          title: '导出失败',
          description: error instanceof Error ? error.message : '请稍后重试。',
          tone: 'error',
        });
      }
    },
    [pushToast],
  );

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await projectRepository.delete(deleteTarget.id);
      setDeleteTarget(null);
      await refresh();
      pushToast({ title: '演示已删除', description: deleteTarget.title, tone: 'success' });
    } catch (error) {
      pushToast({
        title: '删除失败',
        description: error instanceof Error ? error.message : '请稍后重试。',
        tone: 'error',
      });
    }
  }, [deleteTarget, pushToast, refresh]);

  return (
    <div className="home">
      <header className="home-nav">
        <div className="home-nav__inner">
          <Link to="/" className="home-nav__brand" aria-label="解幕首页">
            <Logo />
          </Link>
          <nav className="home-nav__links" aria-label="主导航">
            <a href="#features">功能</a>
            <a href="#workflow">工作流</a>
            <a href="#projects">工作台</a>
          </nav>
          <div className="home-nav__actions">
            <button
              type="button"
              className="home-nav__import"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={15} />
              导入
            </button>
            <Button
              variant="primary"
              size="sm"
              leadingIcon={<Plus size={16} />}
              onClick={createNew}
            >
              新建演示
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero__copy">
            <span className="hero__eyebrow">
              <span className="hero__pulse" />
              程序员思维画布 · LOCAL-FIRST
            </span>
            <h1 className="hero__title">
              别做 PPT，
              <br />
              把想法放进一张
              <br />
              <span className="serif-italic">展开</span>的画布。
            </h1>
            <p className="hero__lede">
              解幕是程序员的思维画布。不要把内容切成一张张 16:9 幻灯片，
              把它们铺在同一张画布上，用缩放、路径和节奏讲清楚。
            </p>
            <div className="hero__actions">
              <Button
                variant="primary"
                size="lg"
                trailingIcon={<ArrowRight size={18} />}
                onClick={createNew}
              >
                开始创作
              </Button>
              <Button
                variant="ghost"
                size="lg"
                leadingIcon={<Play size={16} />}
                onClick={openSample}
              >
                打开示例
              </Button>
            </div>
            <ul className="hero__meta">
              <li>无需注册</li>
              <li>本地自动保存</li>
              <li>可导出 JSON</li>
            </ul>
          </div>
          <HeroCanvas />
        </section>

        <section className="home-features" id="features">
          <div className="section-heading">
            <span className="section-heading__eyebrow">WHY JIEMU</span>
            <h2>
              不是做 PPT，
              <br />
              是把思路铺开。
            </h2>
            <p>写代码时你怎么想，就用同样的方式讲。让内容拥有位置，让镜头成为叙事者。</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card">
              <span className="feature-card__index">01</span>
              <span className="feature-card__icon">
                <Maximize2 size={20} />
              </span>
              <h3>无限画布</h3>
              <p>内容不再被 16:9 裁切。论点、证据、细节都留在它们该在的位置。</p>
            </article>
            <article className="feature-card">
              <span className="feature-card__index">02</span>
              <span className="feature-card__icon">
                <Route size={20} />
              </span>
              <h3>镜头路径</h3>
              <p>把框架拖进路径，为每一站设置速度与呼吸。转场本身就是表达。</p>
            </article>
            <article className="feature-card">
              <span className="feature-card__index">03</span>
              <span className="feature-card__icon">
                <Presentation size={20} />
              </span>
              <h3>专注演示</h3>
              <p>全屏演示、键盘导航、概览跳转。没有编辑器噪音，只有你和观众。</p>
            </article>
          </div>
        </section>

        <section className="home-workflow" id="workflow">
          <div className="workflow__intro">
            <span className="section-heading__eyebrow">HOW IT WORKS</span>
            <h2>三步，让内容长出自己的路径。</h2>
          </div>
          <ol className="workflow__steps">
            <li>
              <span className="workflow__number">01</span>
              <span className="workflow__icon">
                <MousePointerClick size={18} />
              </span>
              <h3>铺开</h3>
              <p>添加框架、文字、形状和图片，在画布上自由组织内容。</p>
            </li>
            <li>
              <span className="workflow__number">02</span>
              <span className="workflow__icon">
                <Route size={18} />
              </span>
              <h3>设计路径</h3>
              <p>拖拽调整演示顺序，为每一步设置时长、缓动和镜头景深。</p>
            </li>
            <li>
              <span className="workflow__number">03</span>
              <span className="workflow__icon">
                <Keyboard size={18} />
              </span>
              <h3>按下播放</h3>
              <p>用方向键漫游，空格前进，O 查看全图。观众只看见故事。</p>
            </li>
          </ol>
          <div className="workflow__cta">
            <div>
              <h3>准备好把下一页，变成下一站了吗？</h3>
              <p>从一个框架开始，剩下的交给画布。</p>
            </div>
            <Button
              variant="primary"
              size="lg"
              trailingIcon={<ArrowRight size={18} />}
              onClick={createNew}
            >
              新建演示
            </Button>
          </div>
        </section>

        <section className="home-projects" id="projects">
          <div className="projects__header">
            <div>
              <span className="section-heading__eyebrow">YOUR WORKSPACE</span>
              <h2>最近的演示</h2>
              <p className="projects__subtitle">
                全部保存在这台浏览器里。你可以随时导出为文件带走。
              </p>
            </div>
            <div className="projects__actions">
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={<Upload size={15} />}
                onClick={() => importInputRef.current?.click()}
                loading={importing}
              >
                导入 .json
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Plus size={16} />}
                onClick={createNew}
              >
                新建演示
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="project-grid" aria-busy="true">
              {[0, 1, 2].map((index) => (
                <div className="project-card project-card--skeleton" key={index}>
                  <div className="project-card__preview" />
                  <div className="project-card__body">
                    <span className="skeleton-line skeleton-line--title" />
                    <span className="skeleton-line skeleton-line--meta" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="projects-empty">
              <span className="projects-empty__icon">
                <FolderOpen size={24} />
              </span>
              <h3>还没有演示</h3>
              <p>创建一张空白画布，或者先打开完整示例感受镜头路径。</p>
              <div className="projects-empty__actions">
                <Button
                  variant="primary"
                  leadingIcon={<Plus size={16} />}
                  onClick={createNew}
                >
                  新建演示
                </Button>
                <Button variant="secondary" leadingIcon={<Play size={15} />} onClick={openSample}>
                  打开示例
                </Button>
              </div>
            </div>
          ) : (
            <div className="project-grid">
              {items.map(({ summary, project }) => (
                <ProjectCard
                  key={summary.id}
                  summary={summary}
                  project={project}
                  onOpen={() => navigate(`/editor/${summary.id}`)}
                  onPresent={() => {
                    beginPresentation();
                    navigate(`/present/${summary.id}`);
                  }}
                  onDuplicate={() => handleDuplicate(summary.id)}
                  onExport={() => handleExport(project)}
                  onDelete={() => setDeleteTarget(summary)}
                />
              ))}
              <button type="button" className="project-card project-card--new" onClick={createNew}>
                <span className="project-card--new__plus">
                  <Plus size={22} />
                </span>
                <strong>新建演示</strong>
                <span>从一张空白画布开始</span>
              </button>
            </div>
          )}
        </section>

        <section className="home-cta">
          <span className="home-cta__spark">
            <Sparkles size={18} />
          </span>
          <div>
            <h2>把想法，放进展开的画布。</h2>
            <p>下一次表达，不必从第 1 页开始。</p>
          </div>
          <Button
            variant="primary"
            size="lg"
            trailingIcon={<ArrowRight size={18} />}
            onClick={createNew}
          >
            开始创作
          </Button>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer__brand">
          <Logo size={24} />
          <span>把想法放进展开的画布。</span>
        </div>
        <div className="home-footer__meta">
          <a
            className="home-footer__link"
            href="https://github.com/Olahitech/jiemu"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
          <span className="home-footer__dot" />
          <span>© 2026 解幕 Jiemu</span>
          <span className="home-footer__dot" />
          <span>本地优先 · 无需账号</span>
        </div>
      </footer>

      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="visually-hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleImportFile(file);
          event.target.value = '';
        }}
      />

      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="删除这个演示？"
        description={deleteTarget ? `“${deleteTarget.title}”将从这台浏览器中移除。` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              取消
            </Button>
            <Button variant="danger" leadingIcon={<Trash2 size={16} />} onClick={confirmDelete}>
              删除演示
            </Button>
          </>
        }
      >
        {deleteTarget ? (
          <div className="delete-summary">
            <FileJson size={18} />
            <div>
              <strong>{deleteTarget.title}</strong>
              <span>
                创建于 {formatDate(deleteTarget.createdAt)} · {deleteTarget.frameCount} 个框架
              </span>
            </div>
          </div>
        ) : null}
        <p className="modal-warning">
          此操作无法撤销。建议先通过卡片菜单导出 .jiemu.json 备份。
        </p>
      </Modal>

      <Toaster />
    </div>
  );
}
