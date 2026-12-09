import { Kbd } from '@/components/ui/Kbd';
import { Modal } from '@/components/ui/Modal';
import { useUIStore } from '@/store/uiStore';

interface ShortcutGroup {
  title: string;
  items: Array<{ keys: string; label: string }>;
}

const GROUPS: ShortcutGroup[] = [
  {
    title: '工具',
    items: [
      { keys: 'V', label: '选择工具' },
      { keys: 'H', label: '抓手 / 平移' },
      { keys: 'T', label: '添加文本' },
      { keys: 'R', label: '添加形状' },
      { keys: 'F', label: '圈选取景框' },
      { keys: 'Shift F', label: '添加页面框架' },
      { keys: 'C', label: '用所选内容取景' },
      { keys: 'Esc', label: '退出取景工具 / 取消选择' },
      { keys: 'P', label: '开始演示' },
    ],
  },
  {
    title: '选择',
    items: [
      { keys: 'Shift 点击', label: '加选 / 减选' },
      { keys: '拖拽空白', label: '框选对象' },
      { keys: 'Ctrl A', label: '全选可编辑对象' },
      { keys: '方向键', label: '微移 1 px' },
      { keys: 'Shift 方向键', label: '微移 10 px' },
      { keys: 'Alt 拖拽', label: '临时关闭智能吸附' },
    ],
  },
  {
    title: '编辑',
    items: [
      { keys: 'Ctrl Z', label: '撤销' },
      { keys: 'Ctrl Shift Z', label: '重做' },
      { keys: 'Ctrl D', label: '复制所选' },
      { keys: 'Delete', label: '删除所选' },
      { keys: 'Esc', label: '取消选择 / 结束文本编辑' },
      { keys: 'Ctrl S', label: '立即保存' },
    ],
  },
  {
    title: '脑图',
    items: [
      { keys: 'M', label: '新建双向脑图' },
      { keys: '双击脑图', label: '进入全屏脑图模式' },
      { keys: 'Tab', label: '添加子主题' },
      { keys: 'Enter', label: '添加同级主题' },
      { keys: 'F2', label: '编辑所选主题' },
      { keys: 'Delete', label: '删除所选分支' },
      { keys: '双击节点', label: '行内编辑主题' },
      { keys: '拖拽节点', label: '调整父级' },
      { keys: 'Esc', label: '退出脑图模式' },
    ],
  },
  {
    title: '视图',
    items: [
      { keys: '0', label: '全览画布' },
      { keys: '1', label: '实际大小' },
      { keys: '+ / −', label: '放大 / 缩小' },
      { keys: 'Space 拖拽', label: '平移画布' },
      { keys: '滚轮', label: '以指针为中心缩放' },
    ],
  },
  {
    title: '演示',
    items: [
      { keys: '→ / Space', label: '下一站' },
      { keys: '←', label: '上一站' },
      { keys: 'Home / End', label: '第一站 / 最后一站' },
      { keys: 'O', label: '打开 / 关闭概览' },
      { keys: 'F', label: '切换全屏' },
      { keys: 'Esc', label: '退出演示' },
    ],
  },
];

export function ShortcutsDialog() {
  const open = useUIStore((state) => state.shortcutsOpen);
  const setShortcutsOpen = useUIStore((state) => state.setShortcutsOpen);

  return (
    <Modal
      open={open}
      onClose={() => setShortcutsOpen(false)}
      title="键盘快捷键"
      description="不用离开键盘，也能完成大部分创作。"
      size="lg"
    >
      <div className="shortcut-grid">
        {GROUPS.map((group) => (
          <section className="shortcut-group" key={group.title}>
            <h3 className="shortcut-group__title">{group.title}</h3>
            <dl className="shortcut-group__list">
              {group.items.map((item) => (
                <div className="shortcut-row" key={item.keys}>
                  <dt>
                    <Kbd>{item.keys}</Kbd>
                  </dt>
                  <dd>{item.label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
