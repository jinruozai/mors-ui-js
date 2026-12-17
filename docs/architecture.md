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

`tree` 建立索引时遍历全部数据，在首次展开时创建相应子节点。筛选扫描索引并自底向上传播命中路径。默认选择模式只更新旧行和新行。开启 `virtual` 时按固定行高和滚动位置计算可见范围，保留两侧各四行缓冲。滚动事件合并到动画帧，仍在窗口内的节点会保留。树内的独立操作区不会触发选中。引擎应用可以在多个树上用相同资源 ID 调用 `setValue` 和 `reveal`。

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

## 组合预览如何复用

[Mors 编辑器](../examples/workbench.js)将主视图、左栏、底栏和右栏装入 `workbench`。各区固定，只有尺寸和可见性变化。左栏上下两个窗格继续使用标准 `split`，两者共享分隔条手势和键盘行为。场景、道具表、动画和状态机共用同一个工作区，切换面板保留已挂载的控件、历史和选择。窄屏下左右栏按需覆盖主视图，变宽后恢复桌面布局。

`viewport` 将平移和缩放应用于单个内容层，坐标读数等浮层保持原尺寸。视口和节点图使用相同的缩放锚点计算。拖动物体时按当前缩放比例换算场景坐标，预览期间只更新变换，松开后提交历史。

| 预览                                       | 库负责                                                   | 示例负责                           |
| ------------------------------------------ | -------------------------------------------------------- | ---------------------------------- |
| [场景与资源](../examples/studio.js)        | 场景树、文件树、检查器、拖动数值、工具栏、文件浏览和日志 | 工程数据、场景画面、历史与选择同步 |
| [动画时间轴](../src/editor/animation.js)   | 片段列表、轨道、关键帧、吸附、拖动取消、输入和菜单       | 播放时钟、曲线采样、插帧和项目导出 |
| [动画状态机](../src/editor/state-graph.js) | 节点画布、状态节点、端口、过渡线、框选、小地图和属性表单 | 状态切换、混合策略、历史与工程数据 |
| [道具表](../examples/sheet.js)             | 表格、属性表单、搜索选择、审阅、抽屉和序列图             | 列约束、变更基线、撤销和重做       |
| [游戏界面](../examples/adventure.js)       | 透镜标签、摇杆、技能和状态条                             | 移动、碰撞、收集和美术             |
| [声音设置](../examples/settings.html)      | 面板、搜索选择、滑杆、数值编辑、开关和按钮               | 设置草稿、保存与取消               |

紧凑时间轴和完整动画编辑器共用 `timelineTrack`。完整版本用 `host` 保留曲线图层，在 `onPreview` 中更新采样，在 `onCommit` 中写一次历史。取消拖动只回滚预览。场景编辑器用 `inspector` 定义属性组，使用 `bindToolbar` 和 `consolePanel` 接入自己的布局。

[节点编辑](./graphs.md)分为独立图元、通用画布和带规则的图组件。状态机工作区通过 `stateGraph` 提交移动、连接和删除操作。过渡属性通过同一个 `propertyForm` 渲染。播放时只更新活动节点的进度和过渡高亮。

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
