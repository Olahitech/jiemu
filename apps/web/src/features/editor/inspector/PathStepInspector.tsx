import { Scan } from 'lucide-react';
import { InspectorSection } from '@/components/ui/InspectorSection';
import { useEditorStore } from '@/store/editorStore';
import { PathStepEditor } from './PathStepEditor';

interface PathStepInspectorProps {
  stepId: string;
}

/**
 * Inspector for an active path stop that has no entity behind it, e.g. a
 * multi-selection region. Frame/object stops reuse their own inspectors.
 */
export function PathStepInspector({ stepId }: PathStepInspectorProps) {
  const project = useEditorStore((state) => state.project);
  const step = project?.path.find((item) => item.id === stepId);

  if (!project || !step) return null;

  const pathIndex = project.path.findIndex((item) => item.id === step.id);
  const target = step.target;

  return (
    <>
      <div className="inspector__hero">
        <span className="inspector__hero-icon">
          <Scan size={18} />
        </span>
        <div>
          <span className="inspector__eyebrow">REGION · 第 {pathIndex + 1} 站</span>
          <h2 className="inspector__title">自由区域</h2>
          <p className="inspector__subtitle">镜头对准一块画布区域，不绑定框架或对象。</p>
        </div>
      </div>

      {target.type === 'rect' ? (
        <InspectorSection title="取景区域">
          <p className="inspector-note">
            位置 {Math.round(target.x)}, {Math.round(target.y)} · 尺寸{' '}
            {Math.round(target.width)} × {Math.round(target.height)}
          </p>
          <p className="inspector-note inspector-note--tight">
            区域会随当前画布坐标保存。需要跟随某个对象时，直接双击对象加入路径。
          </p>
        </InspectorSection>
      ) : null}

      <InspectorSection title="镜头语言">
        <PathStepEditor step={step} />
      </InspectorSection>
    </>
  );
}
