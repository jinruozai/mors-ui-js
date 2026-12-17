# 从 Mors 编辑器迁移

下表按旧画廊的 59 个入口整理，包含内置面板注册的 26 项。每行给出完成该用途的公开接口。图标按钮、状态按钮、日期输入等由参数组合。新版采用原生 DOM、显式回调和静默赋值，旧引擎的响应式绑定、图标注册、资源系统和历史需要由宿主适配。

在仓库中执行 `npm run dev` 后，表里的链接可以打开交互示例。参数定义见[标准组件](../src/standard/index.d.ts)和[编辑器组件](../src/editor/index.d.ts)。

| 旧入口          | 用途           | 新版入口                                                       | 接入提示                                                      |
| --------------- | -------------- | -------------------------------------------------------------- | ------------------------------------------------------------- |
| `absolute`      | 绝对布局       | [`standard.absolute`](http://127.0.0.1:4173/#absolute)         | 子项传 content 和坐标，数值按像素处理。                       |
| `hbox`          | 横排           | [`standard.row`](http://127.0.0.1:4173/#row)                   | children 按传入顺序排列，支持 wrap 和 gap。                   |
| `vbox`          | 纵排           | [`standard.stack`](http://127.0.0.1:4173/#stack)               | 用 gap 设置子项间距。                                         |
| `badge`         | 徽标           | [`standard.badge`](http://127.0.0.1:4173/#badge)               | text 传数量或状态，tone 传语义色。                            |
| `button`        | 按钮           | [`standard.button`](http://127.0.0.1:4173/#button)             | 用 tone 和 size 控制层级与密度。                              |
| `divider`       | 分隔线         | [`standard.divider`](http://127.0.0.1:4173/#divider)           | 支持 label 与 vertical。                                      |
| `icon`          | 图标           | [`standard.icon`](http://127.0.0.1:4173/#icon)                 | 传入库内图标名或页面中的 SVG symbol ID。                      |
| `iconButton`    | 图标按钮       | [`standard.button`](http://127.0.0.1:4173/#button)             | 传 iconOnly、icon 和可读的 label。                            |
| `kbd`           | 快捷键提示     | [`standard.kbd`](http://127.0.0.1:4173/#kbd)                   | 传入单个键名或组合键字符串。                                  |
| `popover`       | 锚定浮层       | [`standard.popover`](http://127.0.0.1:4173/#popover)           | 传 anchor 与 content。返回的浮层可调用 close。                |
| `spinner`       | 加载指示器     | [`standard.spinner`](http://127.0.0.1:4173/#spinner)           | 用 size 设置尺寸，label 描述进行中的操作。                    |
| `stateButton`   | 状态按钮       | [`standard.button`](http://127.0.0.1:4173/#button)             | 传 on、off 两套图标和标签，pressed 指定初始状态。             |
| `tag`           | 标签           | [`standard.tag`](http://127.0.0.1:4173/#tag)                   | color 指定颜色，onRemove 处理移除。                           |
| `tooltip`       | 悬浮提示       | [`standard.tooltip`](http://127.0.0.1:4173/#tooltip)           | 绑定到已有节点，返回解绑函数。                                |
| `checkbox`      | 复选框         | [`standard.check`](http://127.0.0.1:4173/#check)               | 传入布尔值，onChange 返回勾选状态。                           |
| `colorInput`    | 颜色输入       | [`standard.colorInput`](http://127.0.0.1:4173/#colorInput)     | 支持 alpha、收藏色和 hex、argb、vector 三种输出。             |
| `combobox`      | 可搜索选择     | [`standard.combobox`](http://127.0.0.1:4173/#combobox)         | 支持 freeText 和 setOptions。                                 |
| `dateInput`     | 日期输入       | [`standard.input`](http://127.0.0.1:4173/#input)               | 传 type 为 date，min、max 接受日期字符串。                    |
| `enumInput`     | 位标志多选     | [`standard.enumInput`](http://127.0.0.1:4173/#enumInput)       | 选项值使用独立的位掩码。                                      |
| `input`         | 文本输入       | [`standard.input`](http://127.0.0.1:4173/#input)               | 原生单行文本、搜索、日期和数字等类型。                        |
| `numberInput`   | 数值输入       | [`standard.numberInput`](http://127.0.0.1:4173/#numberInput)   | radix 支持 hex、bin。percent 将比率显示为百分数。             |
| `radio`         | 单选组         | [`standard.radioGroup`](http://127.0.0.1:4173/#radioGroup)     | options 描述互斥选项，可传 name。                             |
| `rangeSlider`   | 双端滑杆       | [`standard.rangeSlider`](http://127.0.0.1:4173/#rangeSlider)   | value 为升序数值对。                                          |
| `segmented`     | 分段选择       | [`standard.segment`](http://127.0.0.1:4173/#segment)           | 用 options 定义选项，value 指定当前项。                       |
| `select`        | 下拉选择       | [`standard.select`](http://127.0.0.1:4173/#select)             | 原生控件返回字符串。自绘菜单、复杂值和动态更新用 choiceMenu。 |
| `slider`        | 滑杆           | [`standard.slider`](http://127.0.0.1:4173/#slider)             | 支持 orientation 和可拖动读数。                               |
| `switch`        | 开关           | [`standard.toggle`](http://127.0.0.1:4173/#toggle)             | 用 value 设置初值，setValue 静默同步。                        |
| `tab`           | 标签栏         | [`standard.tabs`](http://127.0.0.1:4173/#tabs)                 | 通过 closable、onAdd、onReorder 和 onContextMenu 扩展。       |
| `tagInput`      | 标签输入       | [`standard.tagInput`](http://127.0.0.1:4173/#tagInput)         | value 传字符串数组，支持 max 和 maxLength。                   |
| `textarea`      | 多行文本       | [`standard.textarea`](http://127.0.0.1:4173/#textarea)         | rows 指定可见行数。                                           |
| `vectorInput`   | 向量坐标       | [`standard.vectorInput`](http://127.0.0.1:4173/#vectorInput)   | layout 可取 column。onComponentChange 跟踪分量。              |
| `arrayEditor`   | 通用数组编辑器 | [`standard.arrayEditor`](http://127.0.0.1:4173/#arrayEditor)   | 传 itemKey 和 renderItem。支持按键移动与移除。                |
| `arrayInput`    | 数组字段       | [`standard.arrayInput`](http://127.0.0.1:4173/#arrayInput)     | 沿用数组编辑器，默认按元素类型分派。                          |
| `codeInput`     | 代码输入       | [`editor.codeInput`](http://127.0.0.1:4173/#codeInput)         | 多行输入、行号、基础高亮。                                    |
| `curveInput`    | 曲线编辑       | [`editor.curveInput`](http://127.0.0.1:4173/#curveInput)       | xMin、xMax、yMin、yMax 约束控制点。                           |
| `fileInput`     | 文件输入       | [`standard.fileInput`](http://127.0.0.1:4173/#fileInput)       | 多选、拖放、accept 过滤，返回 File 数组。                     |
| `filePathInput` | 文件路径与预览 | [`editor.filePathInput`](http://127.0.0.1:4173/#filePathInput) | 支持预览节点、释放回调和项目操作。                            |
| `gradientInput` | 渐变编辑       | [`editor.gradientInput`](http://127.0.0.1:4173/#gradientInput) | 色标位置在 0 到 1，支持 RGB 和 RGBA。                         |
| `pathInput`     | 路径输入       | [`standard.pathInput`](http://127.0.0.1:4173/#pathInput)       | 宿主通过 onBrowse 选择文件或目录。                            |
| `propertyForm`  | 属性表单       | [`editor.propertyForm`](http://127.0.0.1:4173/#propertyForm)   | 支持多目标、深层路径、默认值和校验。                          |
| `structInput`   | 结构体字段     | [`standard.structInput`](http://127.0.0.1:4173/#structInput)   | 嵌套编辑，自定义渲染可用 fields。                             |
| `card`          | 卡片           | [`standard.panel`](http://127.0.0.1:4173/#panel)               | 标题和正文作为子节点传入。                                    |
| `propRow`       | 属性行         | [`editor.propertyField`](http://127.0.0.1:4173/#propertyField) | 选择 kind 或自定义 render。                                   |
| `scrollArea`    | 滚动区         | [`standard.scrollArea`](http://127.0.0.1:4173/#scrollArea)     | 传 maxHeight 和 axis。                                        |
| `section`       | 可折叠分组     | [`standard.disclosure`](http://127.0.0.1:4173/#disclosure)     | 对应原生 details 与 summary。                                 |
| `tabPanel`      | 标签面板       | [`standard.tabs`](http://127.0.0.1:4173/#tabs)                 | content 可传首次激活时才创建的函数。                          |
| `view`          | 视图容器       | [`standard.view`](http://127.0.0.1:4173/#view)                 | 可约束高度和滚动方向。                                        |
| `breadcrumbs`   | 面包屑         | [`standard.breadcrumbs`](http://127.0.0.1:4173/#breadcrumbs)   | 每一段提供 label，可选 icon。onChange 返回项目和位置。        |
| `list`          | 列表           | [`standard.list`](http://127.0.0.1:4173/#list)                 | 按稳定的字符串 id 选择，可启用虚拟滚动。                      |
| `progressBar`   | 进度条         | [`standard.progress`](http://127.0.0.1:4173/#progress)         | 值域为 0 到 100，旧值 0.68 应传 68。                          |
| `table`         | 表格           | [`standard.table`](http://127.0.0.1:4173/#table)               | 传 rows 和 columns。可编辑表格用 editor.dataGrid。            |
| `tree`          | 树视图         | [`standard.tree`](http://127.0.0.1:4173/#tree)                 | 支持虚拟滚动、异步分支、连续选择和拖放。                      |
| `image`         | 图片           | [`standard.image`](http://127.0.0.1:4173/#image)               | 支持 alt、fit、width 和 height。                              |
| `text`          | 文本           | [`standard.text`](http://127.0.0.1:4173/#text)                 | 使用 text、size、weight 和 align。                            |
| `banner`        | 横幅通知       | [`standard.banner`](http://127.0.0.1:4173/#banner)             | 传入 label 和 content，onClose 可选。                         |
| `drawer`        | 侧边抽屉       | [`standard.drawer`](http://127.0.0.1:4173/#drawer)             | 可选择左侧或右侧，沿用 dialog 的打开方式。                    |
| `menu`          | 菜单           | [`standard.menu`](http://127.0.0.1:4173/#menu)                 | 支持键盘选择，另有 menuButton、contextMenu、quickPick。       |
| `modal`         | 模态框         | [`standard.dialog`](http://127.0.0.1:4173/#dialog)             | 挂入文档后调用 showModal()。                                  |
| `toast`         | 短时消息       | [`standard.toast`](http://127.0.0.1:4173/#toast)               | 按需指定持续时间和挂载节点。                                  |

## 旧画廊之外的编辑器需求

| 场景       | 用到的接口                                                                                       | 宿主负责                     |
| ---------- | ------------------------------------------------------------------------------------------------ | ---------------------------- |
| 资源和文件 | `collectionBrowser`、`fileBrowser`、`resourceField`、`resourceImagePreview`                      | 枚举资源、授权、缩略图和写入 |
| 表格编辑   | `dataGrid`、`changeReview`                                                                       | 列定义、解析规则、历史和保存 |
| 结构化数据 | `dictInput`、`structInput`、`arrayEditor`、`propertyForm`                                        | 字段定义和校验规则           |
| 快速选择   | `choiceMenu`、`quickPick`、`contextMenu`                                                         | 选项、命令和可用性           |
| 监控与停靠 | `seriesChart`、`consolePanel`、`dockLayout`                                                      | 采样数据、面板内容和布局存储 |
| 动画编辑   | `clipList`、`timeline`、`timelineTrack`、`stateGraph`、`keyframe`、`stateNode`、`transitionLink` | 资源、时钟、插值与播放规则   |

节点编辑的通用图元与画布、混合树、着色器图和行为树见[节点编辑指南](./graphs.md)。

表格采用固定行高。停靠布局提供两个可调比例的标签区，可组合嵌套，单次快照只记录当前层。代码输入适合片段编辑和轻量高亮。文件预览使用宿主提供的路径和节点。具体组合可直接查看[数据编辑器](../examples/sheet.js)和[场景、动画工作区](../examples/studio.js)。
