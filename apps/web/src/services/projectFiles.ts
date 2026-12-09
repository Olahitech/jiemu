import { downloadTextFile, loadImageSize, readFileAsDataUrl, safeFilename } from '@/lib/dom';
import type { Project } from '@jiemu/core';
import { projectRepository } from './projectRepository';

const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;
const MAX_IMAGE_WIDTH = 960;
const MAX_IMAGE_HEIGHT = 720;

export interface PreparedImage {
  src: string;
  width: number;
  height: number;
  name: string;
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择 PNG、JPG、WebP 或 SVG 图片');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('本地版图片上限为 3.5 MB，请先压缩图片');
  }

  const src = await readFileAsDataUrl(file);
  const size = await loadImageSize(src);
  if (!size.width || !size.height) {
    throw new Error('无法读取图片尺寸');
  }

  const scale = Math.min(1, MAX_IMAGE_WIDTH / size.width, MAX_IMAGE_HEIGHT / size.height);
  return {
    src,
    width: Math.round(size.width * scale),
    height: Math.round(size.height * scale),
    name: file.name.replace(/\.[^.]+$/, '') || '图片',
  };
}

export function exportProjectFile(project: Project): void {
  downloadTextFile(
    `${safeFilename(project.title)}.jiemu.json`,
    projectRepository.exportJson(project),
  );
}
