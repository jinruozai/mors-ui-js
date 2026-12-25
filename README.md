# Mors UI JS

**为网站、游戏界面和引擎编辑器设计的 JavaScript 组件库。** 原生 ES 模块，零运行时依赖，附 TypeScript 声明。每个组件返回真实 DOM 节点。

[English](./README.en.md) · [组件索引](./docs/api.md) · [旧版组件对照](./docs/coverage.md) · [扩展指南](./docs/architecture.md) · [贡献指南](./CONTRIBUTING.md) · [MIT](./LICENSE)

![Mors UI JS 的交互文档，展示标准树、场景树和文件树](./docs/preview.png)

## 运行交互文档

使用 Node.js 22 或更新版本。预览服务器只用到 Node 内置模块。

```sh
git clone https://github.com/jinruozai/mors-ui-js.git
cd mors-ui-js
npm run dev
```

打开 [127.0.0.1:4173](http://127.0.0.1:4173/)。按 `/` 搜索组件。首页的「树视图」「场景树」「文件树」共享一个树控件。试试过滤、展开、键盘导航，或者点场景树右边的眼睛。页面使用 ES 模块，请通过 HTTP 访问。

试试[多对象编辑](http://127.0.0.1:4173/#propertyForm)。拖动 X 调整两组尺寸，按 Esc 取消，或输入 8 后撤销。示例使用独立的 [状态与生命周期 API](./docs/architecture.md#状态与生命周期) 连接预览和控件。

[建筑立面示例](http://127.0.0.1:4173/examples/architecture.html) 把场景树、检查器、视口和工作区接在同一份文档上。按住 ⌘ 或 Ctrl 单击西厢和正厅，修改 X，再试试撤销。可查看[宿主代码](examples/architecture.js)和[库的职责边界](docs/architecture.md)。

[曲线工作台](http://127.0.0.1:4173/examples/design.html) 可以拖动屋面控制点、更换轮廓、浮动面板、切换主题和中英文。查看[工作台截图](./docs/design.png)和[曲线与布局接入](docs/api.md#多点曲线与停靠布局)。

## 组件画廊

[基础 UI 组件](http://127.0.0.1:4173/examples/studio.html)按标准、游戏和编辑器分类。卡片右上角的函数名直达用法和示例代码。切换到[组合预览](http://127.0.0.1:4173/examples/studio.html#editor)，可以体验完整界面，再切回原来的分类。

![Mors UI JS 组件画廊，展示按钮、开关、透镜标签和滑杆](./docs/gallery.png)

## 在自己的项目里使用

从 GitHub 安装。生产项目建议用已验证的完整提交 SHA 锁定依赖，并提交锁文件。升级前查看[变更记录](./CHANGELOG.md)。

```sh
npm install "git+https://github.com/jinruozai/mors-ui-js.git#<commit-sha>"
```

在支持 CSS 导入的构建工具中使用下面的示例。只用标准控件时，加载标准样式即可。

```js
import { panel, slider, toggle } from 'mors-ui-js/standard'
import 'mors-ui-js/standard.css'

const volume = slider({
  label: '主音量',
  value: 65,
  unit: '%',
  onChange(value) {
    console.log('预览', value)
  },
  onCommit(value) {
    console.log('保存', value)
  },
})

document.body.append(panel([toggle({ label: '环境音效', value: true }), volume], { gap: 12 }))

volume.setValue(80) // 外部同步，不重复触发回调
```

直接使用原生 HTML 时，将 `src/` 放在站点中，保留目录结构。

```html
<link rel="stylesheet" href="./src/style.css" />
<script type="module">
  import { button } from './src/standard/index.js'
  document.body.append(button({ label: '开始探索', icon: 'star', tone: 'primary' }))
</script>
```

## 三个入口

| 入口                  | 可复用组件                                                                    | 代码与参数                            |
| --------------------- | ----------------------------------------------------------------------------- | ------------------------------------- |
| `mors-ui-js/standard` | 57 个标准组件，覆盖输入、复合字段、树、列表、表格、布局、浮层和反馈           | [类型声明](./src/standard/index.d.ts) |
| `mors-ui-js/game`     | 5 个游戏组件，包括透镜标签、摇杆、技能冷却、状态条、滑动确认                  | [类型声明](./src/game/index.d.ts)     |
| `mors-ui-js/editor`   | 33 个编辑器组件，覆盖场景、文件、属性、日志、动画、节点图、数据网格和停靠布局 | [类型声明](./src/editor/index.d.ts)   |

根入口导出标准组件和 `standard`、`game`、`editor` 三个命名空间。整套样式用 `mors-ui-js/style.css`。分开加载时，先加载 `standard.css`，再按需加载 `game.css` 或 `editor.css`。所有组件都可通过 CSS 自定义属性调整视觉参数。

### 从树视图到场景树

树负责层级线、展开、焦点与选择。应用提供稳定的 ID、图标、行操作和数据。场景树增加显隐控制，文件树提供文件夹和文件图标。

```js
import { input, stack } from 'mors-ui-js/standard'
import { sceneTree } from 'mors-ui-js/editor'
import 'mors-ui-js/style.css'

const scene = sceneTree({
  label: '场景',
  items: [
    {
      id: 'world',
      label: 'World',
      selectable: false,
      children: [
        { id: 'moon', label: 'Moon' },
        { id: 'crystal', label: 'Crystal' },
      ],
    },
  ],
  expanded: ['world'],
  value: 'moon',
  onChange: (id) => console.log('选中', id),
  onVisibilityChange: (id, visible) => console.log(id, visible),
})

const filter = input({ type: 'search', label: '筛选', onChange: (q) => scene.setFilter(q) })
document.body.append(stack([filter, scene]))
```

### 组合示例

![Mors 编辑器，使用固定分区和共享场景视口](./docs/composition.png)

[Mors 编辑器](http://127.0.0.1:4173/examples/studio.html#editor)让场景和道具表共用主视图。左栏放层级、片段与文件，右栏显示所选对象的属性。底部切换输出、动画、状态机、性能和场景历史。拖动分隔条调整大小，双击复位。主视图右上角可切换各区显隐和专注模式。

36px 顶栏中间的[运行控件](./examples/run-bar.js)可预览整个项目或当前片段，支持暂停、重启、停止和独立窗口。切到游戏输入后可用方向键移动角色，游戏相机会隐藏网格并重置视角。预览使用示例动画数据，无需引擎运行时。右侧语言选项切换顶栏、项目菜单、主要面板标题和搜索提示。

[工作区源码](./examples/workbench.js)使用 [workbench](http://127.0.0.1:4173/#workbench) 管理三个固定区域，使用 [viewport](http://127.0.0.1:4173/#viewport) 处理平移和缩放。图形、属性、动画和表格数据由示例持有。性能面板仅在可见时采样浏览器帧间隔。

| 本地页面                                                                                                                                                                                         | 适合查看                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [文档](http://127.0.0.1:4173/)                                                                                                                                                                   | 95 个可交互的组件示例、代码复制和参数类型                                                                                                                                                                                                                             |
| [声音设置](http://127.0.0.1:4173/examples/settings.html)                                                                                                                                         | 独立使用标准控件，处理草稿、取消和应用                                                                                                                                                                                                                                |
| [基础 UI 组件](http://127.0.0.1:4173/examples/studio.html)                                                                                                                                       | 95 个组件，按[标准](http://127.0.0.1:4173/examples/studio.html#standard)、[游戏](http://127.0.0.1:4173/examples/studio.html#game)和[编辑器](http://127.0.0.1:4173/examples/studio.html#editor-components)筛选。样式变体与扩展示例单列，点击卡片右上角的函数名打开用法 |
| [组合预览](http://127.0.0.1:4173/examples/studio.html#editor)                                                                                                                                    | Mors 编辑器、[星屿巡游](http://127.0.0.1:4173/examples/studio.html#expedition)和[声音设置](http://127.0.0.1:4173/examples/studio.html#settings)。点击左上角 MORS 菜单可切换预览或返回组件库                                                                           |
| [场景编辑](http://127.0.0.1:4173/examples/studio.html#editor) · [动画时间轴](http://127.0.0.1:4173/examples/studio.html#animation) · [状态机](http://127.0.0.1:4173/examples/studio.html#states) | 示例工程中的撤销、关键帧编辑与状态转换                                                                                                                                                                                                                                |

[道具表源码](./examples/sheet.js)演示表格与属性面板共用一份数据，支持双击编辑、矩形粘贴、撤销、重做和逐项审阅。示例的变更保存在当前页面。

![道具表](./docs/sheet.png)

![动画面板](./docs/animation.png)

### 从节点画布到状态机

![使用共享节点画布、片段列表和属性表单的动画状态机](./docs/states.png)

[节点画布](http://127.0.0.1:4173/#graphCanvas)提供框选、成组移动、端口连线、平移、缩放和小地图。可以单独使用节点、端口、连线、选区和小地图，也可以直接配置[状态图](http://127.0.0.1:4173/#stateGraph)、[动画混合树](http://127.0.0.1:4173/#blendTree)、[着色器图](http://127.0.0.1:4173/#shaderGraph)或[行为树](http://127.0.0.1:4173/#behaviorTree)。

```js
import { stateGraph } from 'mors-ui-js/editor'
import 'mors-ui-js/style.css'

const view = stateGraph({
  nodes: [
    { id: 'idle', label: '待机', x: 0.24, y: 0.45 },
    { id: 'run', label: '奔跑', x: 0.76, y: 0.45 },
  ],
  edges: [
    ['idle', 'run'],
    ['run', 'idle'],
  ],
  controls: true,
  onChange: (id) => console.log('切换状态', id),
})
document.body.append(view)
```

完整示例在[动画工作区](./examples/studio.js)。引擎可调用 `view.setValue(id)` 同步状态，用 `view.setProgress(fraction)` 更新播放进度。卸载时调用 `view.destroy()`。[节点编辑指南](./docs/graphs.md)介绍坐标、连线校验、受控更新和性能边界。

## 设计与边界

- 控件保留柔和的玻璃边缘与短时反馈。通过 `--mors-accent`、`--mors-pane`、`--mors-s` 等变量调整主题。支持 `prefers-reduced-motion`。
- 树默认在展开时创建子行。长列表和树可开启 `virtual: true`，配合固定的 `rowHeight` 使用。树还支持多选、异步加载和拖放。
- 运行环境为现代浏览器，使用原生 DOM、Pointer Events、CSS `:has()` 和 `color-mix()`。引擎集成需要可用的 Web 视图。整套浏览器测试运行于 Chromium、Firefox 和 WebKit。曲线工作台、设置与建筑立面示例包含 axe-core 自动扫描。
- 文件树展示应用传入的数据。项目读写、资源解析、播放时钟和持久化由宿主负责。完整画廊中的特效和工程操作也包含示例专用代码。对外 API 以独立模块导出和类型声明为准。

## 开发

```sh
npm ci
npx playwright install chromium firefox webkit
npm run verify
```

测试包含 TypeScript 调用检查和真实浏览器交互。可通过 `CHROME_PATH` 指向已安装的 Chrome。开发流程和新增控件的约定见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 网站控件

[原生 HTML 示例](./examples/web.html) 直接使用 `mors-ui-js/standard.css` 和标准组件类。
从 `mors-ui-js/standard` 导入 confirmAction，传入 message、accept、cancel 三个纯文本参数和可选的 destructive。
仅显式确认返回 true，关闭或 Esc 返回 false。
