# 组合与扩展

## 目标与边界

Mors UI 提供可单独使用的 DOM 控件和组合方式。应用可以只加载几个字段，也可以用同一组字段搭建完整工作台。组件管理一次交互所需的局部状态。可保存的工程数据由宿主持有，宿主可以随时从数据重建界面。

| 位置           | 负责                                               | 进入该层的判断依据                                  |
| -------------- | -------------------------------------------------- | --------------------------------------------------- |
| 核心与 `state` | DOM 辅助、指针会话、订阅和清理                     | 多类组件共享，独立状态模块能在没有 DOM 的环境中加载 |
| `standard`     | 输入、选择、导航、集合、布局、反馈和浮层           | 只用标签、选项和值就能说明交互                      |
| `editor`       | 多选属性、树适配器、工作区、二维视口、图与时间轴   | 需要编辑工具的交互语义，可跨编辑器复用              |
| `game`         | 摇杆、技能操作和状态展示                           | 需要游戏交互语义，可跨游戏复用                      |
| 宿主           | 文档、选择、命令和历史、存储、权限、业务校验与渲染 | 需要理解具体项目、对象或数据格式                    |

扩展从宿主组合开始。只有跨应用稳定的交互才下沉，已有标准控件能够表达的部分直接组合。运行时使用原生模块和 DOM。全局快捷键、文件管理、AI 调用及渲染循环由应用接入。

[春和堂示例](../examples/architecture.js)中，树和立面都提交对象 ID。宿主用 ID 找到目标并更新表单，预览只改变画面，提交时才替换文档快照。项目接入三维渲染时可把自己的画布放进 `workbench.main` 并自行处理相机。二维 `viewport` 只承担 DOM 平移与缩放。

## 组件合同

- 值控件的 `setValue` 用于静默同步，`getValue` 读当前值。按钮等一次性动作走点击回调。离散选择在同一次操作中通知变化和提交。连续输入区分预览、提交与取消。
- 控件只处理自己消费的键。宿主快捷键在冒泡期处理，先检查默认行为是否已被阻止、输入法组合态、文本编辑与浮层。拖动和字段优先取消，浮层由内向外逐个关闭。
- 创建方负责释放。外部传入的面板归宿主，控件内部创建的子控件由控件清理。需要订阅、观察器或异步请求的组合优先交给 `createScope`。切换选择、关闭标签和永久卸载分别处理。
- 主题使用 CSS 变量，控件自身负责交互态、焦点和禁用。现代浏览器可在局部主题容器上声明 `data-mors-root`，让锚定浮层继承该容器的变量。对话框与嵌套浮层保留各自的关闭顺序。
- 性能以交互路径为准。指针更新按帧合并，预览从提交前快照计算，修改只复制变动路径。大列表按可见范围绘制。业务计算与资源加载由宿主安排。

## 交付检查

`npm test` 验证类型和真实浏览器交互。`npm run check:package` 从发布包创建临时消费者，检查公开类型用例、模块与样式依赖方向、循环依赖和运行时导出名称。集成样例只从公开入口导入组件，业务数据留在 `examples/`。

## 依赖方向

```text
src/state.js       可选状态、批量通知和资源作用域
src/core.js        DOM、SVG、指针会话和数值边界
  └─ standard/     基础控件、布局、树和对话框
       ├─ game/    游戏手势和状态显示
       └─ editor/  属性、树适配器、日志、动画工具
examples/          工程状态、撤销、时钟、资源和示例美术
```

通用模块只依赖平台和核心工具。游戏与编辑器可以共享标准控件。组件工厂在调用时创建 DOM，模块加载期间不挂载全局界面。库的 CSS 以 `.mors` 前缀的组件类和 `--mors-*` 变量组织。

## 控件的归属

同一控件只有一个工厂。检查器和多对象属性表共用 `propertyForm`，字段通过 `propertyField` 组合标准控件。向量由 `vectorInput` 排列 `numberInput`，单轴的颜色、焦点和多值提示由标准层负责。属性表只计算哪些轴的值不同。

面板和示例只安排控件的位置、可用宽度和外部间距。尺寸、交互和状态通过公开参数或方法传入。禁止从宿主页面选择控件内部节点重写样式或模拟其行为。通用外观差异在控件内按主题变量和尺寸统一处理。

文档与画廊共用 `docs/catalog.js` 的示例工厂。联动演示直接组合公开组件。独立的美术动效放在扩展示例中，不能占用标准组件的示例入口。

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

提供 `destroy()` 的控件由宿主在永久卸载前销毁。根节点的挂载与移除归宿主管理。控件结束自身编辑、回收自己创建的资源和浮层，停止用户交互。活动编辑可能在销毁期间发出最后一次取消通知。重复销毁安全。临时隐藏或切换时使用 `cancelEdit()`，重新挂载已销毁的节点不能恢复编辑。直接传入的内容节点仍由宿主负责。

| 职责                                               | 归属                |
| -------------------------------------------------- | ------------------- |
| DOM、焦点、键盘、指针捕获、预览和取消              | 当前控件            |
| 多对象属性快照、字段校验和修改路径                 | 属性表单            |
| 组件间共享的临时值、派生值、订阅与清理             | 可选的 `state` 模块 |
| 当前选择、文档、命令、历史、持久化、业务校验和渲染 | 宿主应用            |

普通页面可以只用控件回调。几个视图需要共享状态时，使用 `signal` 保存值、`computed` 声明读取的来源、`batch` 合并同步通知。状态模块可以独立导入，无需 DOM、CSS 或全局应用实例。

```js
import { signal, computed, batch, createScope } from 'mors-ui-js/state'
import { numberInput } from 'mors-ui-js/standard'

const scope = createScope()
const width = signal(6)
const depth = signal(4)
const area = computed([width, depth], (w, d) => w * d)
const output = document.createElement('output')
const input = scope.own(numberInput({ label: '宽度', value: width.get(), onChange: width.set }))
width.subscribe(input.setValue, { signal: scope.signal })
area.subscribe(
  (m) => {
    output.value = m + ' m²'
  },
  { signal: scope.signal, immediate: true },
)
document.body.append(input, output)
batch(() => {
  width.set(8)
  depth.set(5)
})
// 宿主卸载时调用 scope.destroy()，再移除 DOM。
```

- `get()` 总是读取当前值。订阅按 `Object.is` 判断变化，对象和数组用新引用更新。派生函数应保持纯计算。最外层同步批次结束时通知订阅者，批次不回滚已执行的写入。
- `subscribe(fn)` 返回取消函数。默认从下次变化开始通知，`immediate` 首次调用的两个参数都是当前值。订阅也可以绑定到任意 `AbortSignal`。
- `scope.own(resource)` 接受清理函数或带 `destroy()` 的对象，返回传入的资源。销毁时先中止订阅和绑定到同一信号的事件，再逆序释放资源。重复销毁安全，销毁后登记的资源立即释放。某项清理失败时会继续释放其他资源，最后汇总异常。
- 控件负责自己创建的资源。工作台和分栏内由宿主传入的面板仍由宿主管理。移动标签或临时移出 DOM 保留状态，永久卸载时主动销毁。SSR 环境在客户端挂载后创建 DOM 控件。

## 编辑如何进入宿主历史

1. 控件保存本次编辑的起始值。数值、滑杆与向量使用同一个编辑流程，`onEdit` 标出开始、更新、提交或取消。
2. 属性表单从已提交的各目标分别推导候选值，沿属性路径复制，保留未修改的引用。整组选中对象通过校验后，`onChange` 才交给宿主预览。
3. 编辑成功后，宿主用一次 `onMutation` 保存前后快照。独立字段用 `onCommit`。同一动作只选一个入口写历史。
4. 取消时恢复原始预览。切换选区用 `setTargets`，写入其他顶层字段用 `setValue`。宿主要执行撤销或重做时先调用 `cancelEdit()`，再同步快照。

[多对象示例](http://127.0.0.1:4173/#propertyForm) 演示这一分工。两个物体的尺寸实时刷新，撤销栈只存在于示例中。业务命令、三维坐标换算和构件生成可在同一层接入。

## 外观与布局

颜色和尺寸沿 DOM 继承。局部主题在面板根节点覆盖 `--mors-accent`、`--mors-pane`、`--mors-ink`、`--mors-dim`、`--mors-line`、`--mors-mixed` 和 `--mors-error`。属性名宽度由 `--mors-label-width` 控制。向量的多值轴同时有虚线与读屏说明。

工作台用 `getLayout()` 输出请求的尺寸和折叠状态，宿主决定如何保存。窗口变窄只限制当前显示尺寸。拖动取消会恢复原始请求值。使用 `setLayout()` 恢复时会先结束旧的分隔条手势。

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

## 可配置工作区

- 标准层提供语言默认值和按容器生效的主题变量。语言变化由宿主在视图创建边界处理，颜色和尺寸通过 CSS 继承即时更新。组件业务数据与主题、语言互相独立。
- 曲线字段管理有序路径、切线与编辑会话。宿主持有提交后的路径、单位和约束，决定如何转为几何。预览与编辑器共享路径解释规则。
- 自由布局用分割树记录比例，用标签组记录顺序和当前面板。浮窗是同一工作区的独立位置记录。布局层复用标准标签、分隔条和菜单。持久化、历史、窗口级快捷键和面板内容由宿主管理。
- 布局持久化只需要稳定 ID 和可序列化的快照。UI 测试覆盖三种浏览器内核的同一组场景。自动化扫描之外，仍需在目标设备验证屏幕阅读器、缩放和真实触控。
