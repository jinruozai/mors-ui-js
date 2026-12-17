# 节点编辑

先运行 `npm run dev`。打开[节点画布](http://127.0.0.1:4173/#graphCanvas)试用控件，打开[状态机工作区](http://127.0.0.1:4173/examples/studio.html#states)查看组合效果。

## 选择组件

| 场景                               | 入口           | 应用负责                       |
| ---------------------------------- | -------------- | ------------------------------ |
| 自定义拓扑、允许环路、接入引擎历史 | `graphCanvas`  | 节点和边的数据、校验及提交     |
| 动画状态机                         | `stateGraph`   | 播放、初始状态、切换规则和历史 |
| 动画姿态混合                       | `blendTree`    | 姿态数据、权重、采样           |
| 材质节点                           | `shaderGraph`  | 端口类型、着色器生成与预览     |
| AI 行为树                          | `behaviorTree` | 行为逻辑、求值顺序与运行状态   |

后面三种组件维护可编辑的边集合。它们共用 `graphCanvas` 和同一套无环图校验。业务运行时和文件读写由宿主提供。具体签名见[公共类型](../src/editor/graph.d.ts)。

## 受控画布

节点 ID 和边 ID 分别使用唯一、稳定的非空字符串。坐标表示节点中心，尺寸单位为世界坐标中的像素。以下示例允许反向连接，用户可以选中连线按 Delete 删除。

```js
import { graphCanvas } from 'mors-ui-js/editor'
import 'mors-ui-js/style.css'

const nodes = [
  { id: 'a', label: '输入', x: 90, y: 80 },
  { id: 'b', label: '输出', x: 330, y: 140 },
]
let edges = [{ id: 'initial', from: 'a', to: 'b' }]
let serial = 0

const view = graphCanvas({
  nodes,
  edges,
  controls: true,
  fitOnResize: true,
  height: 280,
  onMoveEnd(changes) {
    for (const point of changes)
      Object.assign(
        nodes.find((n) => n.id === point.id),
        point,
      )
  },
  onConnect(link) {
    edges = [...edges, { id: String(++serial), ...link }]
    view.setGraph({ nodes, edges })
  },
  onDisconnect(id) {
    edges = edges.filter((edge) => edge.id !== id)
    view.setGraph({ nodes, edges })
  },
})
document.body.append(view)
```

- 画布保留拖动后的位置，不修改传入的节点对象。用 `onMoveEnd` 将一次拖动的所有位置写入业务数据，再调用 `setGraph` 时传入最新位置。调用 `setGraph` 会取消正在进行的手势。
- 省略 `onConnect` 时端口只展示。设置 `readOnly: true` 仍可选择、平移和缩放。使用 `locked` 固定单个节点，使用端口的 `disabled` 禁止从该端口建立新连接。
- 用 `getViewport()` 保存平移和缩放，用 `setViewport({ x, y, zoom })` 恢复。屏幕坐标等于世界坐标乘以缩放比例后加上平移量。用 `toWorld(event.clientX, event.clientY)` 将指针位置转换为世界坐标。需要保留手动视口时关闭 `fitOnResize`。
- 卸载时调用 `view.destroy()` 取消活动拖动、定时器和尺寸观察。

## 独立图元

| 入口                                                      | 如何扩展                                                                                                                                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [graphNode](http://127.0.0.1:4173/#graphNode)             | 可传图标、颜色、尺寸、自定义内容和端口。画布中的 `renderNode(node)` 可返回带有标准输入、下拉框和按钮的容器。为自定义交互区域设置 `data-graph-control` 可保留其手势。自定义内容变更时递增 `revision` 触发重建 |
| [graphPort](http://127.0.0.1:4173/#graphPort)             | 每个端口定义本节点内唯一的 `id`、`direction`、可选的 `side`、`offset`、`type` 和颜色。同一侧默认均分，指定 `offset` 时取 0 到 1                                                                              |
| [graphConnection](http://127.0.0.1:4173/#graphConnection) | 返回 SVG 分组。调用 `setEndpoints` 更新贝塞尔曲线和箭头。兼容原有 `transitionLink`                                                                                                                           |
| [graphSelection](http://127.0.0.1:4173/#graphSelection)   | `box` 显示矩形并返回命中的 ID，`setSelection` 提交选区，`hide` 收起矩形。可通过 `selection` 传给画布                                                                                                         |
| [graphMinimap](http://127.0.0.1:4173/#graphMinimap)       | `setGraph(nodes, view)` 缓存节点缩略图，`setViewport(view)` 移动视口框，`onNavigate` 返回新的世界中心                                                                                                        |

## 连接与状态

默认节点有 `in` 和 `out` 端口。传入空数组可以隐藏端口。边通过 `fromPort` 和 `toPort` 指向端口，省略时选择相应方向的第一个端口。指针连线和键盘连线都会检查方向、禁用状态和 `canConnect(link)`。通用画布允许不同节点之间形成环路。交互连线会排除节点自连。

`blendTree`、`shaderGraph` 和 `behaviorTree` 在载入数据和新建连接时都检查环路，并限制每个输入端口最多接一条边。混合树将未标注类型的端口视为 `pose`。着色器图在两端均声明类型时要求类型一致。行为树默认使用上下端口，限制每个节点最多有一个父节点。应用可用 `canConnect` 增加交互约束，用 `getEdges()` 和 `onEdgesChange` 读取当前结果。

`stateGraph` 接受归一化中心坐标和可选的 `entry` 入口。使用 `getStatePosition` 和 `onMoveEnd` 读取归一化位置，`getPosition` 返回底层画布像素坐标。使用 `setData` 替换状态与过渡，`setValue` 切换当前状态，`setProgress` 传入 0 到 1 的进度，`showTransition(edgeId, ms)` 高亮过渡。可编辑过渡宜传入显式的边 ID，简单预览仍支持 `[from, to]`，其 ID 取数组下标的字符串形式。入口边保留 ID `__entry`。

## 手势与性能

- 空白处拖动框选，Shift 扩展选区。选中多个节点后可整体拖动。聚焦节点后按方向键移动，Shift 加速。Esc 取消当前手势。
- 点击或拖动端口连线。键盘聚焦两个端口后分别按 Enter 也可以完成连接。选中连线后按 Delete 或 Backspace 请求删除。
- Alt 拖动、鼠标中键拖动或触屏空白处拖动平移。Ctrl 或 ⌘ 加滚轮围绕指针缩放。画布聚焦时按 F 适应视图。
- 指针移动按动画帧合并。节点移动时只更新移动集合及其相邻边，缩放和平移改变世界层变换。开启小地图后，在移动提交时重绘节点缩略图。
- [回归测试](../tests/graph.spec.js)会检查移动 1,000 节点链中的一个内部节点时，只写入两条相邻连线的可见路径。该测试只统计路径更新范围。当前实现会为所有节点和边创建 DOM，框选遍历节点，大图仍需按实际内容和设备评估。
