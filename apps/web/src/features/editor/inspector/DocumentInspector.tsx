import { Maximize2, Palette, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ColorField } from '@/components/ui/ColorField';
import { Field } from '@/components/ui/Field';
import { InspectorSection } from '@/components/ui/InspectorSection';
import { SelectField } from '@/components/ui/SelectField';
import { SliderField } from '@/components/ui/SliderField';
import { Toggle } from '@/components/ui/Toggle';
import { cn } from '@/lib/cn';
import { useEditorStore } from '@/store/editorStore';
import {
  DIP_MAX,
  DIP_PRESETS,
  DURATION_MAX,
  DURATION_MIN,
  EASING_OPTIONS,
} from './options';

export function DocumentInspector() {
  const project = useEditorStore((state) => state.project);
  const updateCanvasBackground = useEditorStore((state) => state.updateCanvasBackground);
  const updateSettings = useEditorStore((state) => state.updateSettings);
  const fitAll = useEditorStore((state) => state.fitAll);

  if (!project) return null;

  const transition = project.settings.defaultTransition;

  return (
    <>
      <div className="inspector__hero">
        <span className="inspector__hero-icon">
          <Settings2 size={18} />
        </span>
        <div>
          <span className="inspector__eyebrow">DOCUMENT</span>
          <h2 className="inspector__title">演示设置</h2>
          <p className="inspector__subtitle">画布、主题与默认镜头语言。</p>
        </div>
      </div>

      <InspectorSection title="画布">
        <Field label="画布底色">
          <ColorField
            label="画布底色"
            value={project.canvas.background}
            onChange={updateCanvasBackground}
          />
        </Field>
        <Field label="点阵网格" hint="仅编辑时可见" inline>
          <Toggle
            label="显示画布网格"
            checked={project.settings.showGrid}
            onChange={(checked) => updateSettings({ showGrid: checked }, 'settings:grid')}
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="主题">
        <Field label="强调色" hint="用于新形状、标签与界面强调">
          <ColorField
            label="强调色"
            value={project.settings.accent}
            onChange={(accent) => updateSettings({ accent }, 'settings:accent')}
          />
        </Field>
        <div className="accent-swatches" aria-label="强调色快捷选择">
          {['#ff6b45', '#e8b44c', '#7bbf8a', '#6d8ef7', '#c084fc', '#f472b6'].map((color) => (
            <button
              key={color}
              type="button"
              className="accent-swatch"
              style={{ background: color }}
              aria-label={`使用强调色 ${color}`}
              onClick={() => updateSettings({ accent: color }, 'settings:accent')}
            />
          ))}
        </div>
      </InspectorSection>

      <InspectorSection title="默认转场">
        <Field label="时长">
          <SliderField
            label="默认转场时长"
            value={transition.duration}
            min={DURATION_MIN}
            max={DURATION_MAX}
            step={50}
            onChange={(duration) =>
              updateSettings({ defaultTransition: { duration } }, 'settings:duration')
            }
            formatValue={(value) => `${value} ms`}
          />
        </Field>
        <Field label="缓动曲线">
          <SelectField
            label="默认缓动曲线"
            value={transition.easing}
            options={EASING_OPTIONS}
            onChange={(easing) =>
              updateSettings({ defaultTransition: { easing } }, 'settings:easing')
            }
          />
        </Field>
        <Field label="飞行景深" hint="转场中段轻微拉远，制造穿越画布的感觉">
          <SliderField
            label="默认飞行景深"
            value={Math.round(transition.dip * 100)}
            min={0}
            max={Math.round(DIP_MAX * 100)}
            step={1}
            onChange={(dip) =>
              updateSettings({ defaultTransition: { dip: dip / 100 } }, 'settings:dip')
            }
            formatValue={(value) => `${value}%`}
          />
        </Field>
        <div className="dip-presets" role="group" aria-label="默认飞行景深预设">
          {DIP_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              className={cn(
                'dip-presets__item',
                Math.abs(transition.dip - preset.value) < 0.005 && 'is-active',
              )}
              onClick={() =>
                updateSettings({ defaultTransition: { dip: preset.value } }, 'settings:dip')
              }
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="inspector-note">
          单个框架可以在「进入动效」中覆盖这些设置，并用「试飞这一站」直接感受景深。
        </div>
      </InspectorSection>

      <InspectorSection title="文档概览">
        <div className="stat-grid">
          <div className="stat">
            <strong>{project.frames.length}</strong>
            <span>框架</span>
          </div>
          <div className="stat">
            <strong>{project.objects.length}</strong>
            <span>对象</span>
          </div>
          <div className="stat">
            <strong>{project.path.length}</strong>
            <span>路径站点</span>
          </div>
        </div>
        <Button
          variant="soft"
          size="sm"
          block
          leadingIcon={<Maximize2 size={15} />}
          onClick={() => fitAll()}
        >
          查看全部框架
        </Button>
        <div className="inspector-note inspector-note--tight">
          项目保存在浏览器 IndexedDB，并自动保留最近 10 个本地快照。通过「文件 → 历史版本」可以恢复。
        </div>
      </InspectorSection>

      <div className="inspector__tip">
        <Palette size={14} />
        <span>提示：颜色与转场会随项目一起导出。</span>
      </div>
    </>
  );
}
