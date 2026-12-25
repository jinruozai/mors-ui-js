# 组件索引

在项目中运行 `npm run dev`，打开[交互文档](http://127.0.0.1:4173/)。本文使用以下导入方式。类型声明是完整的参数表。

```js
import * as MorsUI from 'mors-ui-js'
import { game, editor } from 'mors-ui-js'
import 'mors-ui-js/style.css'
```

状态订阅、派生值、同步批处理和作用域由 [state](../src/state.d.ts) 提供，详见[状态与生命周期](./architecture.md#状态与生命周期)。

## 标准控件

文本框、文本域、选择框、开关、复选框、单选组、分段选择与标签输入提供 `getValue()` 和静默的 `setValue(next)`。离散选择可以在 `onCommit` 中写入最终值。直接绑定裸数字输入框时使用 `scrub: false`，按需交给 `bindNumber` 接管。

[标准 API](../src/standard/index.d.ts) · [游戏 API](../src/game/index.d.ts) · [编辑器 API](../src/editor/index.d.ts)

| 目的                   | 创建函数                          | 主要参数                                                                              |
| ---------------------- | --------------------------------- | ------------------------------------------------------------------------------------- |
| 执行动作               | `button`                          | `label`、`tone`、`icon`、`iconOnly`、`disabled`、`busy`、`onClick`                    |
| 切换选中               | `button`                          | 传入 `pressed: true` 或 `false` 开启切换，`onChange` 接收布尔值                       |
| 文本、搜索、数值输入   | `input`                           | `type`、`placeholder`、`value`、`min`、`max`、`step`、`onChange`                      |
| 多行输入               | `textarea`                        | `rows`、`value`、`placeholder`、`onChange`                                            |
| 下拉、单选组、分段选择 | `select`、`radioGroup`、`segment` | `options`、`value`、`onChange`。选项可传字符串或 `{label, value}`，原生下拉返回字符串 |
| 开关、复选框           | `toggle`、`check`                 | `label`、`value`、`onChange`                                                          |
| 滑杆                   | `slider`                          | `min`、`max`、`step`、`value`、`unit`、`orientation`、`boxed`、`onChange`、`onCommit` |
| 进度                   | `progress`                        | `value` 在 0 到 100 之间，用 `setValue(n)` 更新，`setIndeterminate(true)` 进入等待态  |
| 滑动确认               | `game.slide`                      | `label`、`done`、`onConfirm`。拖到 90% 后松手确认，键盘可用空格或回车                 |
| 横排、纵排、面板       | `row`、`stack`、`panel`           | 第一个参数是子节点数组，第二个参数可传 `gap`、`wrap`、`label`                         |

表单回调接收新值和触发控件。业务页面自己管理数据、持久化和异步操作。加载、选中、禁用采用 `aria-busy`、`aria-pressed`、原生 `disabled`。进入加载态时同时禁用重复提交。

## 从基础库组合检查器

开关、单值滑杆和向量分别由 `toggle`、`slider` 和 `vectorInput` 创建。尺寸通过 `size` 控制。属性行通过 `onChange` 更新预览，`onCommit` 写入撤销历史。外部选择变化时，用控件节点的 `setValue(value)` 同步显示，不触发修改回调。

```js
const visible = MorsUI.toggle({ label: '可见', size: 'compact', value: true })
const angle = MorsUI.slider({
  label: '旋转',
  size: 'compact',
  min: -180,
  max: 180,
  value: 0,
  step: 1,
  unit: '°',
  boxed: true,
})
const position = MorsUI.vectorInput({
  label: '位置',
  value: [0, 0],
  size: 'compact',
  step: 1,
  precision: 2,
})
document.querySelector('#settings').append(MorsUI.stack([position, angle, visible]))
position.setValue([18.5, -6])
```

- 滑杆默认横向，`orientation: 'vertical'` 切换为纵向。数值默认行内显示，`boxed: true` 显示为输入框，两种都能横拖。
- 画廊开关在通用开关上保留透镜动效。检查器用紧凑样式。进入「组件参数」可以独立预览标准、紧凑和大号尺寸。
- 独立数值用 `numberInput`，设置 `inline: true` 可放在预览画面或工具栏。传入 `dragLabel` 指向额外的标题节点，标题也能起拖。原生 `input({ type: 'number' })` 默认启用拖动，传 `scrub: false` 可关闭。

## 数值编辑

在「数值」里试用浮点数、联动向量和双端滑杆，在「编辑器」里拖动检查器、2D 预览左下角的坐标或缩放值。位置按像素调节，允许两位小数。动画中的时间和帧号可以拖动定位，时长可单独调整。

```js
const gain = MorsUI.numberInput({
  label: '增益',
  min: -24,
  max: 12,
  value: 0,
  step: 0.1,
  precision: 2,
  suffix: 'dB',
  size: 'compact',
  onChange: (value) => preview(value),
  onCommit: (value) => save(value),
})
document.querySelector('#settings').append(gain)
```

- 鼠标移到数字、轴名或单位上会变成左右调节光标。水平移动达到 3 px 开始拖动，向右增加，向左减少。每像素对应一个 `step`。Shift 放大 10 倍，Ctrl 或 ⌘ 缩小到十分之一。
- 单击选中数字。Enter 或失焦提交，Esc 恢复。上下方向键按步长微调。整数用 `precision: 0`，需要细调小数时留足精度。例如步长为 0.01 时，三位小数可以保留 0.001 的微调。
- `onChange(value, input)` 更新预览，取消拖动时也会通知恢复。用 `onCommit(value, input)` 写入历史。需要跟踪拖动边界时，`onEdit({ phase, initialValue, value })` 提供 `begin / update / commit / cancel`。每次拖动只在松手时提交一次，回到起点按取消处理。不要在两个提交回调里重复写历史。
- `numberInput` 返回包含原生输入框的容器。给已有数字框增加拖动时，调用 `MorsUI.bindNumber(input, { step: 0.01, precision: 3 })`。保留原有 `input` 和 `change` 监听器，范围从原生 `min`、`max` 读取。
- `suffix` 只负责显示。示例中 `value: 50, suffix: '%'` 表示 50%。数值框的 `label` 用于读屏，外部标题由面板布局决定。

## 复合控件

`vectorInput` 的 `setMixed([true, false, true])` 在 X 和 Z 轴下方显示多值标记，同时为读屏提供提示。调用 `setMixed([])` 清除标记。两种操作都保留原值且不触发修改回调。属性表自动按轴计算多值状态。

| 函数                   | 示例参数                                                                  | 操作和返回值                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vectorInput`          | `{ value: [1, 1.5, 2], linked: true, step: .01, precision: 2 }`           | 默认轴名 X、Y、Z、W，可传 `labels` 和逐轴 `bounds`。省略 `linked` 隐藏联动开关。联动以编辑开始时的比例计算，起始轴为零时使用相同增量。回调接收数组和轴索引    |
| `rangeSlider`          | `{ value: [20, 78], min: 0, max: 100, unit: ' m' }`                       | 双端不交叉，支持轨道点击、拖动、方向键和 Home / End。返回升序数值对                                                                                           |
| `combobox`             | `{ options: ['Node2D', 'Sprite2D'], value: 'Sprite2D' }`                  | 输入过滤，上下键和回车选择，Esc 或失焦恢复。也接受 `{label,value}` 选项，返回选项值                                                                           |
| `tagInput`             | `{ value: ['Player'], max: 12 }`                                          | 回车或逗号添加，自动去重，输入为空时退格移除末项。返回字符串数组                                                                                              |
| `editor.gradientInput` | `{ value: { stops: [{pos:0,color:'#71e1ec'},{pos:1,color:'#ffbad6'}] } }` | 单击色带插入，拖动或输入百分比定位，色块改色，至少保留两个色标。返回按位置排序的 `{stops}`，位置为 0 到 1，颜色为六位十六进制 RGB，启用 `alpha` 可传八位 RGBA |
| `editor.curveInput`    | `{ value: [.34, .06, .58, .92] }`                                         | 三次贝塞尔曲线，拖动控制点或用方向键调整，返回归一化的 `[x1,y1,x2,y2]`。可传 `presets` 名称到控制点数组的映射                                                 |
| `editor.anchorPicker`  | `{ value: 4 }`                                                            | 九宫格从左上到右下依次为 0 至 8。回调接收索引和归一化 `[x,y]`                                                                                                 |

在「组件参数」中，渐变、曲线、区间、标签和锚点可直接修改预览，代码跟随更新。复制的表达式包含初始值，项目的数据绑定和持久化由调用方提供。

## 样式约定

- `button` 默认使用弱亮边的 `secondary`。主操作用 `primary`，需要纯色背景和细边框的普通操作用 `plain`，无边框的工具按钮用 `quiet`，清空或删除用 `danger`。
- `size` 独立设置密度。按钮与单行输入使用 `compact` 30px、`regular` 40px、`large` 48px。触屏把后两档调整为 44px 和 52px。滑杆轨道、图标和开关有各自的视觉尺寸。
- 只显示图标时仍要提供 `label`。内置图标有 `star`、`check`、`right`、`add`、`close`、`search`、`reload`、`save`、`play`、`pause`、`remove`。其他图标可传页面内的 SVG symbol ID。
- 在面板父级覆盖 `--mors-accent`、`--mors-pane`、`--mors-line`、`--mors-rim` 或 `--mors-s`、`--mors-m`、`--mors-l`。布局间距优先使用 4px 的倍数。
- 主要动作使用柔光边缘。输入框聚焦时原位提亮，工具栏用轻量按钮。滑动和切换使用短暂的位移和回弹，静止的通用控件无需持续刷新。

## 树和导航

- `tree({ items, expanded, value, label, onChange, onToggle })` 返回树根节点。每一项有唯一字符串 `id` 和 `label`，还可提供 `children`、`selectable`、`icon` 和 `title`。分支设为 `selectable: false` 后点击标题即可展开。默认可选分支通过箭头展开。
- `setValue(id)` 静默选择，`getValue()` 读取选中 ID。调用 `reveal(id, {focus: true})` 展开并定位。如果筛选条件隐藏了目标，先调用 `setFilter('')`。清除过滤会恢复之前的展开状态。
- `setItems(items)` 替换数据并保留仍存在的 ID。`setExpanded(ids)` 和 `getExpanded()` 管理展开状态。`refresh(id)` 重新生成单行的展示内容。层级变化请用 `setItems`。
- `renderIcon(item)` 接受内置图标名称或节点。`renderLabel(item)` 可返回文本或节点。`renderAction(item)` 返回独立操作区。每次渲染都应返回新的节点。
- ↑ ↓ 移动焦点，← 收起或回到父项，→ 展开或进入子项，Home / End 跳至首尾，Enter 或空格选中。焦点和选择分离。输入名称前缀可在可见行中查找。
- `tabs` 的内容可以是节点或首次选中时调用的函数。`disclosure` 通过原生 details 折叠。`toolbar` 提供方向键切换。`split` 的值是第一块面板占用的百分比，双击分隔条恢复初始比例。`dialog` 返回原生对话框，插入文档后再调用 `showModal()`。
- `colorInput` 默认显示色块和可编辑色值，`inline: true` 直接嵌入取色面板。HEX、RGB、HSL 只改变编辑方式。`valueKind` 决定输出格式，`hex` 使用 #RRGGBB 或 #RRGGBBAA，`argb` 为无符号整数，`vector` 按 `valueScale` 输出 RGB 或 RGBA。传入 `alpha: true` 开启透明度。支持屏幕取色的浏览器会显示吸管。
- `favorites` 初始化收藏色，点击加号收藏，右键或 Delete 移除。`onFavoritesChange` 返回更新后的颜色列表，持久化由宿主负责。卸载 `colorInput` 或 `combobox` 前调用 `destroy()` 关闭浮层。

## 游戏

| 接口            | 数据约定                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------- |
| `game.lensTabs` | 非空 `items`，每项提供 `label`、`value` 和可选图标。用左右键切换，支持 `getValue` 和 `setValue` |
| `game.joystick` | `onChange([x, y])` 返回单位圆内坐标。右和下为正。松开归零，可通过 `deadZone` 调整死区           |
| `game.ability`  | `cooldown` 使用毫秒，触发时调用 `onUse`。用 `reset()` 结束冷却                                  |
| `game.meter`    | `max` 为正数，`setValue` 同步当前值                                                             |
| `game.slide`    | 通过拖动或键盘确认，成功时调用 `onConfirm`                                                      |

## 编辑器

| 接口                                                             | 数据约定                                                                                                                                                                              |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `editor.fileTree`                                                | 沿用标准树的数据和方法，未指定图标时按分支和叶子选择文件夹或文件图标                                                                                                                  |
| `editor.sceneTree`                                               | 节点可含 `visible`。眼睛按钮触发 `onVisibilityChange(id, visible, item)`。用 `setVisible(id, visible)` 同步数据                                                                       |
| `editor.inspector`                                               | `groups[].fields` 中每个字段有唯一 `key`。复用 `propertyForm` 的字段类型、校验与多目标编辑。回调接收键、当前值、属性快照，`setValue(patch)` 只更新传入的字段，`setFilter` 过滤属性    |
| `editor.propertyField`                                           | 单行属性控件。详见[扩展指南](./architecture.md)                                                                                                                                       |
| `editor.consolePanel`                                            | `log(message, level)` 追加纯文本，`clear()` 清空。默认级别为 info、warn、error，保留最多 500 条                                                                                       |
| `editor.timeline`                                                | `duration`、`value` 和 `tracks[].keys` 使用秒，关键帧需升序且相邻至少间隔一个 `step`。外部时钟调用 `setValue(seconds)`，编辑后回调 `onKeyChange(trackIndex, keyIndex, seconds, keys)` |
| `editor.timelineTrack`                                           | 单轨可嵌入 `host`，传入 `keys`、`duration`、`step`。通过 `onPreview` 预览，`onCommit(index, time, keys, initial)` 提交，`onInsert` 响应空白处双击                                     |
| `editor.stateGraph`                                              | 状态节点中心使用 0 到 1 的 x、y 坐标。边接受 ID 对或带 ID 的对象。调用 `setData` 更新模型，`setProgress` 更新播放进度                                                                 |
| `editor.graphCanvas`                                             | 世界坐标以像素计。通过 `setGraph` 更新节点与边，`getSelection` 读取多选，`fit` 适应画布。详见[节点编辑指南](./graphs.md)                                                              |
| `editor.graphNode`、`editor.graphPort`、`editor.graphConnection` | 可独立渲染的节点、端口、SVG 连线。原 `transitionLink` 仍可用                                                                                                                          |
| `editor.graphSelection`、`editor.graphMinimap`                   | 矩形命中与选区增量更新、画布导航与视口指示                                                                                                                                            |
| `editor.blendTree`、`editor.shaderGraph`、`editor.behaviorTree`  | 共享无环图校验，内置端口类型或父节点约束。通过 `getEdges` 读取，通过 `onEdgesChange` 订阅连线变更                                                                                     |

检查器按容器宽度自动换行。向量、文件路径等复合字段优先独占一行，窄栏里的重置按钮和多值提示留在标题旁。资源网格按可用宽度换列，搜索区可单独换行。宿主只需要给容器分配宽度。

属性组可设置 `subtitle` 副标题或 `collapsible: false` 无折叠标题布局，字段的 `search` 可补充搜索别名。渐变、曲线、锚点的返回值见上方复合控件表。

### 固定工作区

```js
import { workbench, viewport } from 'mors-ui-js/editor'
import 'mors-ui-js/style.css'

const content = document.createElement('div')
content.textContent = '场景'
const scene = viewport({ content })
const panel = (text) => Object.assign(document.createElement('section'), { textContent: text })
const layout = workbench({
  main: scene,
  left: panel('层级'),
  right: panel('检查器'),
  bottom: panel('输出'),
  sizes: { left: 240, right: 300, bottom: 180 },
  preferredSide: 'right',
  labels: { left: '层级宽度', right: '检查器宽度', bottom: '输出高度' },
})
layout.style.height = '75vh'
document.body.append(layout)
```

- `main` 必填。其余三个区域可省略。父容器应有可用高度。尺寸单位为像素，`minimum` 可指定各栏最小尺寸以及 `mainWidth`、`mainHeight`。
- 调用 `toggle('right')` 或 `setCollapsed('right', true)` 控制显示。拖动、方向键或 Shift 加方向键调整分隔条，双击恢复初始尺寸。通过 `getLayout()` 和 `setLayout(snapshot)` 存取桌面布局。使用 `isCollapsed(key)` 查询实际状态，面板开关可在 `onLayoutChange` 中据此更新 `aria-pressed`。
- 工作台按容器宽度保留主区和能放下的侧栏。只能常驻一侧时优先 `preferredSide`（默认 `'right'`，也可设为 `'left'`）。首选侧宽度不足时尝试另一侧。高度不足时底栏独立切换为临时面板。最小尺寸由 `minimum` 定义，单位为 CSS 像素。
- 请在面板外保留开关。临时面板一次显示一个，按 Esc 或点击遮罩关闭。工作台自动调整布局时沿用同一个节点，优先保留正在编辑的面板。临时展开不会改写桌面折叠偏好。
- `viewport` 接受 `content` 内容层和可选的 `host`。拖动平移，滚轮围绕光标缩放。为需要自己处理拖动的子节点添加 `data-viewport-control`。使用 `controls: false` 关闭工具栏，或传入容器将工具栏放到外部。
- 视口使用 `getViewport()`、`setViewport({x,y,zoom})`、`zoomBy(factor,x,y)` 和 `reset()`。偏移和缩放锚点以视口中心为原点。卸载时分别调用 `scene.destroy()` 和 `layout.destroy()`。

## 常用扩展

- `segment`、`radioGroup`、`choiceMenu` 和没有开启自由输入的 `combobox` 在写入不存在的选项时清空选择，`getValue()` 返回 `undefined`。构造时省略值，分段和单选组默认选首个可用项。原生 `select` 延续 DOM 的空字符串语义。导航标签需要保留活动视图，`setValue` 收到未知 ID 时保持当前页。
- `choiceMenu.setOptions(items)` 保留仍在列表内的值，关闭旧菜单并更新标签。用户选择触发一次 `onChange` 和一次 `onCommit`。同步值和选项列表不会触发回调。选项值需唯一。
- `menuButton`、`choiceMenu`、`resourceField` 和 `combobox` 可用 `cancelEdit()` 关闭当前浮层。宿主永久卸载时调用 `destroy()`，也可以交给 `createScope().own(control)` 管理。
- `pathInput` 和 `filePathInput` 调用 `onBrowse(path, mode, signal)`。可同步或异步返回路径。返回 `undefined` 或抛出 `AbortError` 代表取消。当前请求失败时保留已有值并调用 `onError(error)`，未提供回调则写入错误控制台。
- 发起下一次浏览、手动输入、换值、取消或销毁会中止未完成请求的 `AbortSignal`。宿主可将信号传给支持取消的操作。忽略信号的系统选择器可能继续运行，控件会丢弃过期结果和异常。已完成的请求不会收到事后取消。
- `progress` 的 `setIndeterminate(true)` 暂停显示百分比，此时 `getValue()` 返回 `undefined`。`setIndeterminate(false)` 恢复上次百分比，默认 0。`setValue(n)` 和原有 `paintProgress(el, n)` 会立即切回确定态并更新读屏信息。

- `button` 的 `on`、`off` 各传一组 `{label, icon, title}`，用 `pressed` 设初值。自定义内容可传 `content`，图标按钮仍需可读的标签。
- `numberInput({ value: 0.72, percent: true })` 显示 72%，读取、提交和编辑事件保持比率单位。整数可用 `radix: 'hex'` 或 `'bin'`。向量的 `layout: 'column'` 适合窄栏。
- `choiceMenu` 保留选项的原始类型。它和 `combobox` 都能用 `setOptions` 更新选项。自由输入字符串可用 `combobox({ freeText: true, options: [] })`。
- `menu`、`quickPick` 和 `popover` 需要已挂载的 `anchor`。使用 `close(false)` 关闭并保留当前焦点。浮层的 `align` 按锚点文字方向解释 `start` 和 `end`。可见视口缩放或移动时会重新定位，边缘至少留 8px。根节点的 `--mors-safe-top`、`--mors-safe-right`、`--mors-safe-bottom`、`--mors-safe-left` 默认使用系统安全区，宿主可用非负 `px` 值覆盖。卸载时调用 `contextMenu` 和 `tooltip` 返回的解绑函数。
- `tabs` 支持延迟创建、`closable`、`onClose`、`onAdd`、`onContextMenu` 和 `onReorder`。启用 `onReorder` 后可拖动排序，`onClose` 返回 false 可以阻止关闭。标签值必须唯一。左右键、Home 和 End 自动跳过禁用项，Delete 关闭当前可关闭的标签。切换时取消旧内容的活动编辑，保留其节点。关闭或销毁时调用工厂返回节点的 `destroy()`，直接传入的节点由调用方释放。
- `arrayInput` 复用 `arrayEditor`。可传 `itemKey: item => item.id`，然后使用 `moveByKey(id, index)`、`removeByKey(id)`。数组、字典和结构体的 `onChange(value, path)` 提供当前值和本次操作的字段路径。

## 大型树和列表

```js
const assets = MorsUI.tree({
  items: [{ id: 'root', label: '资源', hasChildren: true }],
  virtual: true,
  height: 240,
  rowHeight: 32,
  multi: true,
  relationshipLines: 'selected',
  async loadChildren(item, signal) {
    const url = '/assets?parent=' + encodeURIComponent(item.id)
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error(response.statusText)
    return response.json()
  },
  onSelectionChange: (ids) => console.log(ids),
  onDrop: (target, position, source) => console.log(source.id, position, target.id),
})
document.body.append(assets)
```

示例的资源接口由接入方提供，返回树节点数组。未加载的分支传 `hasChildren: true` 并省略 `children`。筛选只检索已加载的数据。替换数据或调用 `destroy()` 会取消待处理的加载。拖放位置是 `before`、`inside` 或 `after`，`canDrop` 可限制目标，应用更新数据后调用 `setItems`。

`multi` 开启 Ctrl / ⌘ 多选和 Shift 范围选择。`getSelection()` 读取所有选中 ID，`setSelection(ids)` 静默同步。虚拟树和列表只渲染视口及两侧缓冲行，仍为已提供的数据维护索引。永久卸载时调用 `destroy()` 清理观察器。

## 编辑器组合

```js
const form = editor.propertyForm({
  targets: [{ stats: { hp: 40 } }, { stats: { hp: 80 } }],
  defaults: { stats: { hp: 100 } },
  groups: [
    {
      label: '角色',
      fields: [
        {
          key: 'hp',
          path: ['stats', 'hp'],
          kind: 'number',
          label: '生命值',
          min: 0,
          max: 100,
          validate: (v) => (v < 1 ? '生命值至少为 1' : ''),
        },
      ],
    },
  ],
  onMutation: ({ path, previous, targets }) => console.log(path, previous, targets),
})
document.body.append(form)
```

### 多选与编辑事件

- [多对象属性示例](http://127.0.0.1:4173/#propertyForm) 中，拖动 X 可以同时调整主厅与东厢的宽度。输入 8 后，两者变为 `[8, 4, 3]` 与 `[8, 7, 5]`。点击联动后，各自按原始比例调整。起始轴为零时改用相同增量。
- 数值、滑杆和向量字段默认使用 `dragMode: 'absolute'`。配置 `'relative'` 后，拖动数值框或它的拖动标签，将第一个目标的实际增量分别应用到所有目标，逐个限制范围。直接输入、方向键与原生滑杆轨道仍设绝对值。
- `onEdit` 的 `source` 为 `input`、`step`、`drag` 或 `range`。原有只处理数值拖动的监听器可按 `source === 'drag'` 过滤。向量还包含 `index` 和当前 `linked`。
- 表单的 `onChange(key, value, first, targets)` 最后一个参数是完整预览快照。预览取消时可用同一回调恢复画面。提交变化时 `onMutation({ key, path, value, previous, targets })` 提供完整前后快照。请保持快照只读。
- `setTargets([])` 暂停交互。切换目标或销毁会取消正在进行的编辑。外部同步用 `setValue(patch)` 浅合并顶层属性，其他属性的拖动继续。自定义字段须实现 `setValue`，涉及连续编辑或外部资源时还应提供 `cancelEdit` 和 `destroy`。
- 数组、结构和字典的内置叶子按子路径编辑。集合增删、重排和改键会在各自的数据上重放。普通数组按位置对应，设置 `itemKey` 的数组要求键和顺序一致。无法定位目标时整次编辑回滚。自定义控件写入整个字段时，所有目标接收同一新值。
- 显式传入 `targets` 或调用 `setTargets` 时只显示共同字段，缺省值可由字段 `value` 提供。不同轴数的向量不合并编辑。`setTargets([])` 清空选择。用 `visibleWhen: target => target.lit === true` 这类纯函数控制字段可见性，提交后对所有目标求值，全部满足才显示。搜索会临时展开命中组，清除搜索后恢复原有折叠状态。

- `propertyField` 按 `kind` 分派控件。复合字段可用 `array / dict / struct / flags / curve / gradient / anchor / path / filePath / code / resource`，领域控件可以使用 `custom` 和 `render`。未指定 `path` 时按点号拆分 `key`，含点号的原始键传 `path: [key]`。
- `fileBrowser` 复用 `collectionBrowser`，使用 `entries`、`setEntries`、`setFilter` 和 `onOpen` 接入项目。`resourceField` 支持路径拖入和 `accept` 过滤。`filePathInput` 的 `preview` 可返回 `{ node, dispose }`，换图时释放前一份资源，永久卸载时调用 `destroy()`。销毁会终止路径操作和拖放，最后一份预览只释放一次。
- `dataGrid` 双击、Enter 或 F2 编辑，Esc 取消，按 Shift 扩选。复制和粘贴用制表符及换行分隔。列可配置 `readOnly` 和 `parse`，解析返回 undefined 会跳过该格。一次粘贴触发一次 `onCommit(rows, edits)`，每项包含 `row, key, previous, value`。卸载时调用 `destroy()`。
- `dockLayout` 用 `getLayout()` 和 `setLayout(snapshot)` 保存、恢复分区树与浮窗布局。面板 ID 需唯一且匹配。`changeReview` 只把勾选的变更交给 `onApply`。
- [旧版入口对照](./coverage.md)列出 59 个用途对应的公开接口。[数据编辑器](../examples/sheet.js)演示组合控件和应用历史如何协作。

## 多点曲线与停靠布局

[曲线工作台](../examples/design.html) 用同一份点数据驱动剖线和立面。换成三维视口时，宿主继续接收这些点，自行计算曲面和采样精度。

```js
import { curveEditor, curvePath, dockLayout } from 'mors-ui-js/editor'
import 'mors-ui-js/style.css'

const preview = document.createElement('pre')
const points = [
  { x: 0, y: 0.8, segment: 'bezier', out: [0.2, -0.3] },
  { x: 0.6, y: 0.3, in: [-0.2, 0], segment: 'line' },
  { x: 1, y: 0.45 },
]
function draw(value) {
  preview.textContent = curvePath(value, (x, y) => [x * 100, (1 - y) * 100])
}
const curve = curveEditor({ value: points, grid: 0.05, snap: true, onChange: draw })
draw(points)
const dock = dockLayout({
  panes: [
    { id: 'profile', label: '剖面', content: curve },
    { id: 'preview', label: '预览', side: 1, content: preview },
  ],
})
document.body.append(dock)
```

### 曲线

- 只需编辑固定起止点的缓动函数时使用 `curveInput`。任意多点路径使用 `curveEditor`，检查器里的字段类型为 `kind: 'curveEditor'`。
- 至少两个点，顺序就是路径顺序，允许折返。每个点的 `segment` 控制通向下一点的线段，可取 `line`（默认）、`step`（先横后竖）、`bezier`。相对向量 `out`、`in` 分别从起点、终点指向三次贝塞尔控制柄。缺省控制柄沿水平方向取两点横向间距的三分之一。
- `xMin/xMax/yMin/yMax` 默认范围为 0 至 1，Y 轴向上，锚点和控制柄都需要位于范围内。圆点选锚点，菱形选切线，坐标栏显示当前选中位置的绝对值。两侧均为贝塞尔段时，`linked` 允许拖动一侧并镜像另一侧。边界处限制柄长。
- 加号或 Insert 在当前段中点分割，选中末点时分割最后一段。双击画布在当前段自由插入。Delete 或垃圾桶按钮删除选中点。方向键按 `step` 微调，Shift 加速十倍。开启 `snap` 时以最小值为原点，按 `grid` 吸附，Alt 临时关闭。直接输入坐标可精确定位。
- `getSelection()` 读取点下标，`selectPoint(index)` 切换到该点。`getOptions()` 读取吸附和联动开关。`onChange` 更新预览，Esc 取消时回传初值，`onCommit` 适合写历史。`curvePath(points, map?)` 返回 SVG 路径数据。
- `--mors-curve-height` 控制绘图区高度。切换选区可调用 `setValue`，永久移除时调用 `destroy()`。

### 停靠

- `workbench` 保留固定的主视口与边栏。`dockLayout` 支持递归分区。拖标签到目标区边缘拆分，拖到中央合并。同组拖动标签可排序。右上角菜单支持键盘操作、排序、合并、拆分和浮动。
- 浮窗位于当前 Dock 容器内，至少保留一个停靠面板。拖动标题栏移动，拖到标签栏停靠，右下角调整宽高。聚焦标题或缩放柄后可用方向键，Shift 加速。Esc 取消拖动。浮窗上的停靠菜单可指定目标组。
- `move(id, targetId, where)` 通过目标组内任一面板 ID 寻址。`where` 取 `left/right/top/bottom/center`，默认居中合并。`floatPane(id, { x, y, width, height })` 使用相对工作区的像素坐标。通过 `--mors-dock-height` 设置工作区高度。
- `getLayout()` 和 `onChange` 现在输出树形 `DockState`。分支的 `axis` 为 `x` 或 `y`，`ratio` 是前区百分比，范围 12 到 88。叶子的 `tabs` 按顺序保存面板 ID。浮窗从底到顶排序。内容节点由宿主持有，布局只存 ID 和位置。
- 旧的 `side`、`vertical`、`move(id, 0 | 1)` 仍可用。构造参数 `layout` 与 `setLayout()` 同时接受新格式与旧双栏 `DockPair`。直接读取旧 `groups` 的调用方需改为遍历 `root`。恢复前检查面板 ID 完整且不重复，非法快照会抛错并保留当前布局。销毁 Dock 后，宿主仍负责释放自己传入的内容节点。

```js
dock.setLayout({
  root: {
    axis: 'x',
    ratio: 38,
    first: { tabs: ['profile'], active: 'profile' },
    second: { tabs: ['preview'], active: 'preview' },
  },
  floating: [],
})
```

## 主题与语言

```js
import { setTheme, setLocale, getLocale } from 'mors-ui-js/standard'
setTheme(document.documentElement, 'jade', { '--mors-accent': '#91eed4' })
setLocale('en-US', { snap: 'Snap to grid' })
console.log(getLocale())
```

主题支持 `violet`（默认暮紫）、`jade`（松青）和 `contrast`（高对比）。也可直接设置 `data-mors-theme`。局部容器可以独立换肤。使用 `setTheme` 时传入的变量覆盖会在下次调用时清理，原有内联值会恢复。常用变量见 [theme.css](../src/standard/theme.css)。锚定浮层继承最近的局部主题，`confirmAction({ anchor, ... })` 可使用触发按钮的主题并在关闭后恢复焦点。

语言按当前模块实例统一配置，默认中文。`en` 和 `en-*` 使用英文，其余回退中文。第二个参数可覆盖 `MessageKey` 中的文案。创建组件前设置语言。切换语言时保存宿主数据，取消编辑并释放旧视图，按新语言重新挂载。示例保留了布局、曲线、当前点、联动和吸附设置。业务标题及数值单位由宿主翻译。
