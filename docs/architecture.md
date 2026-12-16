# 组合与扩展

## 依赖方向

```text
src/core.js        DOM、SVG、指针会话和数值边界
  └─ standard/     基础控件、布局、树和对话框
       ├─ game/    游戏手势和状态显示
       └─ editor/  属性、树适配器、日志、动画工具
examples/          工程状态、撤销、时钟、资源和示例美术
```

通用模块只依赖平台和核心工具。游戏与编辑器可以共享标准控件。组件工厂在调用时创建 DOM，模块加载期间不挂载全局界面。库的 CSS 以 `.mors` 前缀的组件类和 `--mors-*` 变量组织。

## 把业务数据映射到树

使用稳定 ID 维护选中和展开状态。展示名称可以随时修改。分类、文件目录和场景层级都可以映射为同一份树结构。

```js
import { button, tree } from 'mors-ui-js/standard'

const pinned = new Set()
const view = tree({
  label: '资源',
  items: [{ id: 'crystal', label: 'Crystal', icon: 'cube' }],
  renderAction(item) {
    return button({
      label: '收藏 ' + item.label,
      icon: 'star',
      iconOnly: true,
      size: 'compact',
      tone: 'quiet',
      pressed: pinned.has(item.id),
      onChange(on) {
        if (on) pinned.add(item.id)
        else pinned.delete(item.id)
      },
    })
  },
})
document.body.append(view)
```

`tree` 建立索引时遍历全部数据，在首次展开时创建相应子节点。筛选扫描索引并自底向上传播命中路径。选中状态只更新旧行和新行。树内的独立操作区不会触发选中。引擎应用可以在多个树上用相同资源 ID 调用 `setValue` 和 `reveal`。

## 在检查器中扩展字段

将编辑器没有内置的领域值映射成已有控件。自定义工厂需要返回可以静默同步的节点。

```js
import { numberInput } from 'mors-ui-js/standard'
import { inspector } from 'mors-ui-js/editor'

const view = inspector({
  value: { gain: 0 },
  groups: [
    {
      label: '音频',
      fields: [
        {
          key: 'gain',
          kind: 'custom',
          label: '增益',
          render: ({ label, value, onChange, onCommit }) =>
            numberInput({
              label,
              value: Number(value),
              size: 'compact',
              suffix: 'dB',
              min: -24,
              max: 12,
              step: 0.1,
              precision: 2,
              onChange,
              onCommit,
            }),
        },
      ],
    },
  ],
  onCommit(key, value) {
    console.log(key, value)
  },
})
document.body.append(view)
view.setValue({ gain: -3 })
```

## 状态与生命周期

- 预览更新用 `onChange`，历史记录用 `onCommit`。数值拖动的显式边界由 `onEdit` 提供。宿主保留初始快照，在取消时恢复。
- 拖动通过 Pointer Capture 接收移出控件后的事件。同一帧只处理最后一个位置，松手时补齐末次更新。Esc、失去捕获或窗口失焦时清理会话。
- 普通控件随 DOM 节点移除。外部订阅、引擎时钟和异步读写由调用方释放。搜索选择器在浮层打开时监听窗口定位事件，可调用 `destroy()` 主动关闭。
- 原生页面应使用相对路径和 HTTP 服务。SSR 环境在客户端挂载时调用工厂。组件可以嵌入 React、Vue 等框架的 DOM 容器，外层框架负责挂载和清理。

## 主题

```css
.audio-panel {
  --mors-accent: #9fd7ff;
  --mors-pane: #141822;
  --mors-line: #bde0ff32;
  --mors-s: 32px;
  --mors-label-width: 36%;
}
```

常规控件复用焦点、悬停、禁用和减弱动画样式。高频操作保持布局稳定。对层级树的键盘设计可参考 [WAI-ARIA Tree View](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)，对可组合接口的设计可参考 [Radix Composition](https://www.radix-ui.com/primitives/docs/guides/composition)。
