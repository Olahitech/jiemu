import {
  Copy,
  Download,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import type { Project } from '@jiemu/core';
import { ScenePreview } from '@/components/scene/ScenePreview';
import { Menu, type MenuItem } from '@/components/ui/Menu';
import { formatRelativeTime, pluralFrames, truncate } from '@/lib/format';
import type { ProjectSummary } from '@/services/projectRepository';

interface ProjectCardProps {
  project: Project;
  summary: ProjectSummary;
  onOpen: () => void;
  onPresent: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onDelete: () => void;
}

export function ProjectCard({
  project,
  summary,
  onOpen,
  onPresent,
  onDuplicate,
  onExport,
  onDelete,
}: ProjectCardProps) {
  const menuItems: MenuItem[] = [
    { label: '打开编辑', icon: <Pencil size={15} />, onSelect: onOpen },
    { label: '开始演示', icon: <Play size={15} />, onSelect: onPresent },
    { label: '创建副本', icon: <Copy size={15} />, onSelect: onDuplicate },
    { label: '导出 .jiemu.json', icon: <Download size={15} />, onSelect: onExport },
    { type: 'separator' },
    { label: '删除演示', icon: <Trash2 size={15} />, onSelect: onDelete, danger: true },
  ];

  return (
    <article className="project-card">
      <button
        type="button"
        className="project-card__preview"
        onClick={onOpen}
        aria-label={`打开 ${summary.title}`}
      >
        <ScenePreview project={project} />
        <span className="project-card__overlay">
          <span className="project-card__open">打开编辑</span>
          <span className="project-card__hint">{pluralFrames(summary.frameCount)}</span>
        </span>
      </button>

      <div className="project-card__body">
        <div className="project-card__text">
          <button type="button" className="project-card__title" onClick={onOpen}>
            {truncate(summary.title, 34)}
          </button>
          <p className="project-card__meta">
            <span className="project-card__accent" style={{ background: summary.accent }} />
            更新于 {formatRelativeTime(summary.updatedAt)}
            <span className="project-card__separator">·</span>
            {pluralFrames(summary.frameCount)}
          </p>
        </div>
        <div className="project-card__actions">
          <button
            type="button"
            className="project-card__play"
            onClick={onPresent}
            aria-label={`演示 ${summary.title}`}
            data-tooltip="开始演示"
          >
            <Play size={15} fill="currentColor" />
          </button>
          <Menu label="更多操作" variant="icon" items={menuItems} />
        </div>
      </div>
    </article>
  );
}
