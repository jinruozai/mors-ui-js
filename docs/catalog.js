import * as ui from '../src/standard/index.js'
import * as game from '../src/game/index.js'
import * as editor from '../src/editor/index.js'
// The same functions render the examples and provide the copyable source.
export const sections = [
  [
    'standard',
    '数据展示',
    [
      ['tree', '树视图', '按层级浏览、筛选和选择节点。试试展开分支，或用方向键移动，按 Enter 选择。'],
      [
        'progress',
        '进度条',
        '从等待切换到确定进度。也可以通过 paintProgress 更新已有节点。',
        () => {
          const bar = ui.progress({ label: '正在载入资源', value: 72 })
          return ui.stack([
            bar,
            ui.row(
              [
                ui.button({ label: '等待', tone: 'plain', onClick: () => bar.setIndeterminate(true) }),
                ui.button({ label: '继续', tone: 'plain', onClick: () => bar.setIndeterminate(false) }),
                ui.button({ label: '完成', onClick: () => bar.setValue(100) }),
              ],
              { wrap: true },
            ),
          ])
        },
      ],
      [
        'icon',
        '图标',
        '支持内置线性图标和页面内的 SVG symbol。',
        () =>
          ui.row(
            ['layers', 'cube', 'folder', 'file', 'link', 'star', 'eye'].map((name) => ui.icon(name)),
            { gap: 16 },
          ),
      ],
    ],
  ],
  [
    'standard',
    '操作与选择',
    [
      [
        'button',
        '按钮',
        '主按钮、默认次按钮、普通按钮、轻量按钮、危险按钮。预览按钮可切换状态。',
        () =>
          ui.row(
            [
              ui.button({ label: '保存', tone: 'primary', icon: 'save' }),
              ui.button({ off: { label: '预览', icon: 'play' }, on: { label: '暂停', icon: 'pause' } }),
              ui.button({ label: '重置', tone: 'plain' }),
              ui.button({ label: '取消', tone: 'quiet' }),
              ui.button({ label: '删除', tone: 'danger', icon: 'remove' }),
            ],
            { wrap: true },
          ),
      ],
      [
        'toggle',
        '开关',
        '用于立即生效的二选一设置。',
        () => ui.toggle({ label: '环境音效', value: true, onChange: console.log }),
      ],
      ['check', '复选框', '独立的布尔选项。', () => ui.check({ label: '显示辅助线', value: true })],
      [
        'radioGroup',
        '单选组',
        '从一组互斥的选项中选择一项。',
        () => ui.radioGroup({ label: '渲染质量', options: ['低', '中', '高'], value: '高' }),
      ],
      [
        'segment',
        '分段选择',
        '在少量选项之间切换，可使用左右方向键。',
        () => ui.segment({ label: '坐标空间', options: ['局部', '父级', '世界'] }),
      ],
      [
        'select',
        '下拉选择',
        '调用平台原生下拉菜单。',
        () => ui.select({ label: '输出设备', options: ['系统默认', '扬声器', '耳机'] }),
      ],
      [
        'combobox',
        '搜索选择',
        '输入关键词筛选，使用方向键和回车选中，Esc 取消。',
        () =>
          ui.combobox({
            label: '节点',
            options: ['Node2D', 'Sprite2D', 'Camera2D', 'AnimationPlayer', 'AnimationTree'],
            value: 'Sprite2D',
          }),
      ],
    ],
  ],
  [
    'standard',
    '输入与数值',
    [
      [
        'input',
        '文本输入',
        '支持普通文本、搜索和原生输入类型。',
        () => ui.input({ label: '名称', placeholder: '输入角色名' }),
      ],
      [
        'textarea',
        '多行文本',
        '用于描述、备注和长文本。',
        () => ui.textarea({ label: '备注', rows: 4, placeholder: '描述这个场景…' }),
      ],
      [
        'tagInput',
        '标签输入',
        '回车添加标签，空输入时退格删除。',
        () => ui.tagInput({ label: '分组', value: ['Hero', 'Player'] }),
      ],
      [
        'numberInput',
        '数值编辑',
        '在数字上左右拖动，单击输入。Shift 加速，Ctrl 或 ⌘ 微调，Esc 取消。',
        () =>
          ui.stack([
            ui.numberInput({
              label: '曝光',
              min: -5,
              max: 5,
              value: 1.25,
              step: 0.01,
              precision: 3,
              suffix: 'EV',
              onCommit: console.log,
            }),
            ui.numberInput({ label: '透明度', value: 0.72, percent: true, min: 0, max: 1 }),
            ui.numberInput({ label: '掩码', value: 255, radix: 'hex', suffix: 'HEX' }),
          ]),
      ],
      [
        'vectorInput',
        '向量坐标',
        '轴名和数字都可横拖。联动按钮可保持各轴比例。',
        () =>
          ui.vectorInput({
            label: '缩放',
            size: 'compact',
            value: [1, 1.5, 2],
            linked: true,
            step: 0.01,
            precision: 2,
          }),
      ],
      [
        'slider',
        '滑杆',
        '拖动滑杆、名称或读数。通过方向和数值框参数适配不同面板。',
        () =>
          ui.stack([
            ui.slider({ label: '主音量', value: 65 }),
            ui.slider({
              label: '旋转',
              size: 'compact',
              boxed: true,
              unit: '°',
              min: -180,
              max: 180,
              value: 45,
            }),
          ]),
      ],
      [
        'rangeSlider',
        '双端滑杆',
        '设定上下限。两个端点和读数都可独立调整。',
        () => ui.rangeSlider({ label: '可见距离', value: [16, 72], unit: ' m' }),
      ],
      [
        'colorInput',
        '颜色',
        '点击色块展开面板，切换 HEX、RGB 或 HSL。点加号收藏，右键或 Delete 移除。',
        () =>
          ui.colorInput({
            label: '强调色',
            value: '#b5a7ffcc',
            alpha: true,
            favorites: ['#a9dfffcc', '#efbbd3ff'],
          }),
      ],
    ],
  ],
  [
    'standard',
    '布局与浮层',
    [
      [
        'panel',
        '面板',
        '将任意 DOM 节点装入面板容器。',
        () =>
          ui.panel(
            [
              ui.toggle({ label: '环境音效', value: true }),
              ui.slider({ label: '音量', value: 72 }),
              ui.button({ label: '应用', tone: 'primary' }),
            ],
            { gap: 12 },
          ),
      ],
      [
        'row',
        '横排',
        '适合按钮组或行内表单。',
        () =>
          ui.row([ui.button({ label: '取消' }), ui.button({ label: '应用', tone: 'primary' })], {
            gap: 12,
          }),
      ],
      [
        'stack',
        '纵排',
        '通过 gap 控制子项间距。',
        () => ui.stack([ui.input({ placeholder: '名称' }), ui.textarea({ placeholder: '描述' })]),
      ],
      [
        'toolbar',
        '工具栏',
        '使用左右方向键在工具按钮之间移动焦点。',
        () =>
          ui.toolbar(
            ['play', 'pause', 'save', 'reload'].map((icon) =>
              ui.button({ icon, label: icon, iconOnly: true, tone: 'quiet' }),
            ),
            { label: '播放控制' },
          ),
      ],
      [
        'split',
        '分栏',
        '拖动分隔线，或聚焦后按方向键改变比例。',
        () => ui.split(ui.panel(['资源']), ui.panel(['预览']), { value: 40 }),
      ],
      [
        'tabs',
        '标签页',
        '可以添加、关闭和拖动标签。切换后保留已编辑的表单。',
        () =>
          ui.tabs({
            label: '设置',
            closable: true,
            onReorder: console.log,
            onAdd: () => ({
              label: '草稿',
              value: crypto.randomUUID(),
              content: () => ui.input({ label: '草稿', placeholder: '输入名称' }),
            }),
            items: [
              { label: '画面', value: 'video', content: () => ui.toggle({ label: '全屏' }) },
              { label: '声音', value: 'audio', content: () => ui.slider({ label: '音量', value: 50 }) },
            ],
          }),
      ],
      [
        'disclosure',
        '折叠面板',
        '原生 details 容器，可以嵌入任意内容。',
        () =>
          ui.disclosure({
            label: '变换',
            children: [ui.vectorInput({ value: [10, 20], label: '位置', size: 'compact' })],
          }),
      ],
      [
        'dialog',
        '对话框',
        '原生模态对话框支持键盘关闭和焦点恢复。',
        () => {
          const modal = ui.dialog({
            label: '保存设置',
            content: '设置只在当前预览中生效。',
            actions: [ui.button({ label: '确定', onClick: () => modal.close() })],
          })
          return ui.row([ui.button({ label: '打开对话框', onClick: () => modal.showModal() }), modal])
        },
      ],
    ],
  ],
  [
    'game',
    '游戏交互',
    [
      [
        'lensTabs',
        '透镜标签',
        '在底板内滑动的高光标记。支持鼠标和方向键切换。',
        () =>
          game.lensTabs({
            label: '模式',
            items: [
              { value: 'explore', label: '探索', icon: 'star' },
              { value: 'assets', label: '资源', icon: 'cube' },
              { value: 'map', label: '地图', icon: 'layers' },
              { value: 'items', label: '背包', icon: 'folder' },
            ],
          }),
      ],
      [
        'joystick',
        '虚拟摇杆',
        '拖动或使用方向键，松手回到中心。输出为单位圆内的二维向量。',
        () => game.joystick({ label: '移动', onChange: console.log }),
      ],
      [
        'ability',
        '冷却按钮',
        '点击释放，冷却中锁定重复操作。',
        () => game.ability({ label: '星闪', cooldown: 2400, onUse: () => console.log('Star') }),
      ],
      [
        'meter',
        '状态条',
        '外部通过 setValue 更新状态，控件只负责显示。',
        () => {
          const hp = game.meter({ label: '生命值', value: 72, max: 100 })
          return ui.stack([hp, ui.button({ label: '恢复', onClick: () => hp.setValue(100) })])
        },
      ],
      [
        'slide',
        '滑动确认',
        '拖动滑块完成确认，也可通过键盘触发。',
        () => game.slide({ label: '滑动进入', done: '已进入', onConfirm: () => console.log('Ready') }),
      ],
    ],
  ],
  [
    'editor',
    '层级与属性',
    [
      ['sceneTree', '场景树', '通过标准树的行操作插槽控制节点显隐。选择节点可同步预览。'],
      ['fileTree', '文件树', '文件和文件夹使用标准树的图标插槽。过滤时保留祖先路径。'],
      [
        'inspector',
        '检查器',
        '从字段描述生成属性面板，预览和提交分别回调。',
        () =>
          editor.inspector({
            groups: [
              {
                label: '变换',
                fields: [
                  { key: 'position', kind: 'vector', label: '位置', step: 1 },
                  { key: 'rotation', kind: 'slider', label: '旋转', min: -180, max: 180, unit: '°' },
                  { key: 'visible', kind: 'toggle', label: '可见' },
                ],
              },
            ],
            value: { position: [12, 24], rotation: 20, visible: true },
            onCommit: console.log,
          }),
      ],
      [
        'propertyField',
        '属性行',
        '选择标准控件，传入 render 可替换字段实现。',
        () => editor.propertyField({ label: '缩放', kind: 'vector', value: [1, 1], linked: true }),
      ],
      [
        'anchorPicker',
        '布局锚点',
        '选取九宫格锚点，返回索引和归一化坐标。',
        () => editor.anchorPicker({ value: 4, onChange: console.log }),
      ],
      [
        'gradientInput',
        '渐变编辑',
        '点击色带插入色标，拖动调整位置，点击色块修改颜色。',
        () => editor.gradientInput({ alpha: true, onCommit: console.log }),
      ],
      [
        'curveEditor',
        '多点曲线',
        '选点切换下一段的形状。双击空白插点，拖动菱形调切线，按 Alt 暂停吸附。',
        () =>
          editor.curveEditor({
            value: [
              { x: 0, y: 0.2, segment: 'bezier', out: [0.23, 0] },
              { x: 0.56, y: 0.68, segment: 'bezier', in: [-0.16, -0.24], out: [0.12, 0.18] },
              { x: 1, y: 0.85 },
            ],
          }),
      ],
      [
        'curveInput',
        '缓动曲线',
        '拖动控制点，或使用预设调整三次贝塞尔曲线。',
        () => editor.curveInput({ value: [0.32, 0.06, 0.58, 0.94], onCommit: console.log }),
      ],
      [
        'consolePanel',
        '输出台',
        '按级别过滤消息，限制保留行数。',
        () => {
          const log = editor.consolePanel({ limit: 200, clearLabel: '清空' })
          log.log('场景加载完成')
          log.log('未绑定摄像机', 'warn')
          return ui.stack([
            log,
            ui.button({ label: '写入一条消息', size: 'compact', onClick: () => log.log('已更新变换') }),
          ])
        },
      ],
    ],
  ],
  [
    'editor',
    '工作区',
    [
      [
        'workbench',
        '固定工作区',
        '拖动分隔条调整面板，双击恢复。空间不足时优先保留属性栏，点按钮可临时打开收起的面板。',
        () => {
          const panel = (text) => {
            const area = ui.stack([ui.text({ text, size: 'compact' })])
            Object.assign(area.style, {
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '8px',
              background: '#202134',
              fontSize: '12px',
            })
            return area
          }
          const main = panel('主视图')
          main.style.background = 'radial-gradient(ellipse at 50% 100%,#343265,#16182a)'
          const view = editor.workbench({
            main,
            left: panel('层级'),
            right: panel('属性'),
            preferredSide: 'right',
            bottom: panel('输出'),
            sizes: { left: 62, right: 62, bottom: 50 },
            minimum: { left: 40, right: 40, bottom: 32, mainWidth: 84, mainHeight: 66 },
          })
          view.style.height = '158px'
          const controls = ['left', 'bottom', 'right'].map((key, i) =>
            ui.button({
              label: ['左侧栏', '底部', '右侧栏'][i],
              size: 'compact',
              tone: 'quiet',
              icon: key + 'Panel',
              iconOnly: true,
              onClick: () => view.toggle(key),
            }),
          )
          main.append(ui.row(controls, { gap: 0 }))
          return view
        },
      ],
      [
        'viewport',
        '场景视口',
        '拖动背景平移，滚轮围绕指针缩放，点击百分比复位。',
        () => {
          const content = document.createElement('div')
          content.style.background = 'radial-gradient(circle,#413b73,#141529 75%)'
          const star = ui.icon('star')
          star.style.cssText =
            'width:52px;height:52px;color:#eee6ff;filter:drop-shadow(0 0 15px #b3a1ff)'
          content.append(star)
          const view = editor.viewport({ content })
          view.style.cssText = 'height:174px;width:100%;border-radius:12px'
          return view
        },
      ],
    ],
  ],
  [
    'editor',
    '节点编辑',
    [
      [
        'graphCanvas',
        '节点画布',
        '拖动节点或从空白处框选。Alt 拖动画布，Ctrl / ⌘ 滚轮缩放，F 适应视图。',
        () => {
          const nodes = [
            { id: 'clip', label: '动画片段', icon: 'layers', x: 74, y: 42, width: 110 },
            { id: 'out', label: '输出', icon: 'cube', x: 250, y: 103, width: 100 },
          ]
          let edges = [{ id: 'link', from: 'clip', to: 'out' }]
          const view = editor.graphCanvas({
            nodes,
            edges,
            controls: true,
            fitOnResize: true,
            onMoveEnd(changes) {
              for (const n of changes)
                Object.assign(
                  nodes.find((item) => item.id === n.id),
                  n,
                )
            },
            onConnect(link) {
              edges.push({ ...link, id: link.from + '-' + link.to })
              view.setGraph({ nodes, edges })
            },
            onDisconnect(id) {
              edges = edges.filter((e) => e.id !== id)
              view.setGraph({ nodes, edges })
            },
          })
          return view
        },
      ],
      [
        'graphNode',
        '图节点',
        '独立节点提供内容、颜色、自定义端口和选中状态。点击节点切换选中。',
        () => {
          let selected = true
          const node = editor.graphNode({
            id: 'pose',
            label: '混合姿态',
            icon: 'layers',
            selected,
            width: 144,
            height: 72,
            color: '#acacff',
            ports: [
              { id: 'A', direction: 'in', color: '#80daca', disabled: true },
              { id: 'B', direction: 'in', color: '#af9fff', disabled: true },
              { id: 'pose', direction: 'out', disabled: true },
            ],
            onClick() {
              selected = !selected
              node.setSelected(selected)
            },
          })
          return node
        },
      ],
      [
        'graphPort',
        '连接端口',
        '为不同数据类型定义方向、颜色和名称。点击端口选择类型。',
        () => {
          const output = document.createElement('output')
          output.textContent = '颜色 · vec4'
          const ports = [
            ['颜色 · vec4', '#a5a1ff'],
            ['法线 · vec3', '#7edac8'],
            ['粗糙度 · float', '#ffbe8f'],
          ]
          return ui.row([
            ...ports.map(([id, color]) =>
              editor.graphPort({
                id,
                direction: 'out',
                color,
                onClick: () => (output.textContent = id),
              }),
            ),
            output,
          ])
        },
      ],
      [
        'graphConnection',
        '贝塞尔连线',
        '拖动数值调节控制点。更新曲线时复用同一个 SVG 路径。',
        () => {
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
          svg.setAttribute('viewBox', '0 0 270 70')
          svg.style.width = '100%'
          const edge = editor.graphConnection({ arrow: true })
          const draw = (bend) => edge.setEndpoints(12, 56, 258, 14, { bend })
          draw(140)
          svg.append(edge)
          return ui.stack([
            svg,
            ui.slider({
              label: '曲率',
              unit: '',
              min: 0,
              max: 240,
              value: 140,
              size: 'compact',
              onChange: draw,
            }),
          ])
        },
      ],
      [
        'graphSelection',
        '框选与多选',
        '从空白处框选多个节点，按住 Shift 添加选择。拖动任意选中节点可整体移动。',
        () => {
          const area = editor.graphSelection()
          const nodes = ['日', '月', '星'].map((label, i) => ({
            id: label,
            label,
            x: 42 + i * 104,
            y: i === 1 ? 94 : 40,
            width: 72,
            height: 48,
            ports: [],
          }))
          area.setSelection(area.box({ x: 0, y: 0 }, { x: 205, y: 126 }, nodes))
          area.hide()
          return editor.graphCanvas({
            nodes,
            selection: area,
            fitOnResize: true,
            onSelectionChange: console.log,
          })
        },
      ],
      [
        'graphMinimap',
        '导航小地图',
        '点击、拖动或使用方向键移动可视区域。仅视口变化时复用节点缩略图。',
        () => {
          const view = { x: 0, y: 0, width: 300, height: 190, zoom: 1 }
          const map = editor.graphMinimap({
            onNavigate(p) {
              view.x = view.width / 2 - p.x
              view.y = view.height / 2 - p.y
              map.setViewport(view)
            },
          })
          const nodes = Array.from({ length: 15 }, (_, i) => ({
            id: String(i),
            x: 90 + (i % 5) * 180,
            y: 60 + Math.floor(i / 5) * 150 + Math.sin(i) * 32,
            color: i % 3 ? '#b3aaff' : '#81dece',
          }))
          map.setGraph(nodes, view)
          map.style.width = 'min(100%,264px)'
          map.style.height = '144px'
          return map
        },
      ],
      [
        'blendTree',
        '动画混合树',
        '拖动端口连接不同的姿态输入。选中连线后按 Delete 断开，输入端只接受一条连线。',
        () =>
          editor.blendTree({
            nodes: [
              {
                id: 'idle',
                label: '待机',
                x: 54,
                y: 32,
                width: 94,
                height: 42,
                ports: [{ id: 'pose', direction: 'out' }],
              },
              {
                id: 'run',
                label: '跑步',
                x: 54,
                y: 110,
                width: 94,
                height: 42,
                ports: [{ id: 'pose', direction: 'out' }],
              },
              {
                id: 'mix',
                label: 'Blend 2',
                icon: 'layers',
                x: 244,
                y: 71,
                width: 108,
                height: 76,
                ports: [
                  { id: 'A', direction: 'in' },
                  { id: 'B', direction: 'in' },
                ],
              },
            ],
            edges: [
              { id: 'idle-A', from: 'idle', to: 'mix', toPort: 'A' },
              { id: 'run-B', from: 'run', to: 'mix', toPort: 'B' },
            ],
            onEdgesChange: console.log,
          }),
      ],
      [
        'shaderGraph',
        '着色器图',
        '按数据类型连接同色端口。将强度接入材质的橙色输入。',
        () =>
          editor.shaderGraph({
            nodes: [
              {
                id: 'tint',
                label: '色调',
                x: 54,
                y: 32,
                width: 96,
                height: 44,
                ports: [{ id: 'rgb', direction: 'out', type: 'vec3', color: '#82e0c3' }],
              },
              {
                id: 'gain',
                label: '强度',
                x: 54,
                y: 110,
                width: 96,
                height: 44,
                ports: [{ id: 'v', direction: 'out', type: 'float', color: '#ffb578' }],
              },
              {
                id: 'result',
                label: '材质',
                icon: 'cube',
                x: 244,
                y: 71,
                width: 100,
                height: 86,
                ports: [
                  { id: 'albedo', direction: 'in', type: 'vec3', color: '#82e0c3' },
                  { id: 'power', direction: 'in', type: 'float', color: '#ffb578' },
                ],
              },
            ],
            edges: [{ id: 'tint', from: 'tint', to: 'result', toPort: 'albedo', color: '#82e0c3' }],
            onEdgesChange: console.log,
          }),
      ],
      [
        'behaviorTree',
        '行为树',
        '由上至下组织行为。每个子节点只允许一个父节点，禁止循环引用。',
        () =>
          editor.behaviorTree({
            nodes: [
              {
                id: 'pick',
                label: '选择器',
                icon: 'layers',
                x: 148,
                y: 24,
                width: 110,
                height: 44,
                ports: [{ id: 'next', direction: 'out', side: 'bottom' }],
              },
              ...['追踪', '巡逻', '等待'].map((label, i) => ({
                id: label,
                label,
                x: 44 + i * 104,
                y: 124,
                width: 82,
                height: 42,
                ports: [{ id: 'parent', direction: 'in', side: 'top' }],
              })),
            ],
            edges: ['追踪', '巡逻', '等待'].map((to) => ({ id: to, from: 'pick', to })),
            onEdgesChange: console.log,
          }),
      ],
    ],
  ],
  [
    'editor',
    '动画',
    [
      [
        'timelineTrack',
        '关键帧轨道',
        '拖动菱形或用左右方向键调整时间，Esc 取消拖动。',
        () =>
          editor.timelineTrack({
            duration: 3,
            step: 0.05,
            label: '位置 X',
            keys: [0.15, 0.85, 1.75, 2.45, 2.85],
            selected: 2,
            onCommit: console.log,
          }),
      ],
      [
        'timeline',
        '时间轴',
        '以秒为单位定位，拖动菱形编辑关键帧。',
        () =>
          editor.timeline({
            duration: 3,
            tracks: [
              { label: '位置 X', keys: [0, 0.6, 1.5, 2.7] },
              { label: '位置 Y', keys: [0.3, 1.2, 2.1, 3] },
              { label: '旋转', keys: [0, 1, 2] },
            ],
            value: 0.75,
            onKeyChange: console.log,
          }),
      ],
      [
        'stateGraph',
        '状态图',
        '点击选择，拖动节点改变布局。连接线跟随节点更新。',
        () =>
          editor.stateGraph({
            nodes: [
              { id: 'idle', label: '待机', x: 0.18, y: 0.55 },
              { id: 'run', label: '奔跑', x: 0.5, y: 0.24 },
              { id: 'jump', label: '跳跃', x: 0.81, y: 0.68 },
            ],
            edges: [
              ['idle', 'run'],
              ['run', 'jump'],
              ['idle', 'jump'],
            ],
            onMove: console.log,
          }),
      ],
    ],
  ],
  [
    'standard',
    '文本与状态',
    [
      [
        'text',
        '文本',
        '为标题、正文和说明设置字号、字重和对齐。',
        () =>
          ui.stack([
            ui.text({ text: '星屿巡游', size: 'large', weight: 600 }),
            ui.text({ text: '浮空群岛 · 第三章', size: 'compact' }),
          ]),
      ],
      [
        'image',
        '图片',
        '原生图片按需解码，支持裁剪、尺寸和替代文本。',
        () =>
          ui.image({
            src:
              'data:image/svg+xml,' +
              encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 152 86"><rect width="152" height="86" fill="#393465"/><circle cx="104" cy="32" r="17" fill="#ffe4bc"/><path d="M0 12L45 61 65 42 120 74 152 28V86H0" fill="#7972ba"/><path d="M0 37L75 78 152 49V86H0" fill="#151a37"/></svg>',
              ),
            alt: '月光下的群山',
            width: 152,
            height: 86,
          }),
      ],
      [
        'badge',
        '徽标',
        '用短文本标注状态与数量。',
        () =>
          ui.row([
            ui.badge({ text: '12' }),
            ui.badge({ text: '已连接', tone: 'success' }),
            ui.badge({ text: '待更新', tone: 'warning' }),
          ]),
      ],
      [
        'tag',
        '标签',
        '设置标签颜色，通过回调处理移除。',
        () =>
          ui.row([
            ui.tag({ text: '角色' }),
            ui.tag({ text: '环境', color: '#8ce0d3', onRemove: (el) => el.remove() }),
          ]),
      ],
      ['kbd', '快捷键', '用于展示组合键。', () => ui.row([ui.kbd('⌘'), ui.kbd('Shift'), ui.kbd('P')])],
      [
        'spinner',
        '加载指示',
        '支持三种尺寸和减少动态效果偏好。',
        () =>
          ui.row([ui.spinner({ size: 'compact' }), ui.spinner(), ui.spinner({ size: 'large' })], {
            gap: 22,
          }),
      ],
      ['divider', '分隔线', '标签可省略，支持横向与纵向分隔。', () => ui.divider({ label: '显示设置' })],
      [
        'banner',
        '横幅通知',
        '可嵌入页面的状态与操作提示。',
        () => ui.banner({ tone: 'success', label: '保存完成', content: '所有资源已同步' }),
      ],
      [
        'seriesChart',
        '序列图表',
        '同一数值范围下的多条曲线，通过 setValue 更新。',
        () =>
          ui.seriesChart({
            label: '帧耗时',
            series: [
              { label: '绘制', values: [7, 5, 8, 5, 10, 8, 13, 9, 11, 8, 9, 11, 10, 14, 9, 12] },
              { label: '布局', values: [1, 2, 4, 2, 3, 6, 3, 4, 3, 6, 4, 3, 4, 5, 3, 2] },
            ],
          }),
      ],
    ],
  ],
  [
    'standard',
    '布局与数据',
    [
      [
        'absolute',
        '绝对布局',
        '支持百分比定位与像素定位。',
        () =>
          ui.absolute(
            [
              { left: '10%', top: 6, content: ui.badge({ text: '左上' }) },
              {
                right: '10%',
                bottom: 6,
                content: ui.button({ size: 'compact', label: '下一步', icon: 'right' }),
              },
            ],
            { height: 96 },
          ),
      ],
      [
        'scrollArea',
        '滚动区',
        '限定高度与滚动方向，支持键盘滚动。',
        () =>
          ui.scrollArea(
            [
              ui.stack(
                Array.from({ length: 12 }, (_, i) =>
                  ui.text({ text: '第 ' + (i + 1) + ' 章 · 群岛航线' }),
                ),
              ),
            ],
            { maxHeight: 98 },
          ),
      ],
      [
        'view',
        '视图容器',
        '可滚动带内边距的内容区。',
        () => ui.view([ui.stack([ui.badge({ text: '预览中' }), ui.text({ text: 'Forest.scene' })])]),
      ],
      [
        'breadcrumbs',
        '面包屑',
        '点击任一级路径触发回调。',
        () =>
          ui.breadcrumbs({
            items: [{ label: '项目' }, { label: '场景' }, { label: '森林' }],
            onChange: (item) => ui.toast(item.label),
          }),
      ],
      [
        'list',
        '列表',
        '支持虚拟滚动。用 Shift 或 Ctrl / ⌘ 多选。',
        () =>
          ui.list({
            height: 128,
            virtual: true,
            multi: true,
            selected: ['1'],
            items: Array.from({ length: 10000 }, (_, i) => ({
              id: String(i),
              label: '素材 ' + String(i + 1).padStart(5, '0'),
              icon: 'cube',
            })),
          }),
      ],
      [
        'table',
        '表格',
        '按列排序，可自定义单元格内容。',
        () =>
          ui.table({
            columns: [
              { key: 'name', label: '纹理', sortable: true },
              { key: 'size', label: '大小 ↓', sortable: true },
            ],
            rows: [
              { name: 'Moon', size: '68 KB' },
              { name: 'Crystal', size: '32 KB' },
              { name: 'Aurora', size: '124 KB' },
            ],
          }),
      ],
    ],
  ],
  [
    'standard',
    '扩展输入',
    [
      [
        'choiceMenu',
        '菜单选择',
        '自绘下拉保留选项值类型。更新选项后，失效的选择会清空。',
        () =>
          ui.choiceMenu({
            label: '工作视图',
            value: 1,
            options: [
              { value: 1, label: '场景', icon: 'layers' },
              { value: 2, label: '资源', icon: 'folder' },
            ],
          }),
      ],
      [
        'enumInput',
        '位标志',
        '组合选项得到位掩码，可用于权限和图层。',
        () =>
          ui.enumInput({
            value: 3,
            label: '权限',
            options: [
              { label: '读取', value: 1 },
              { label: '写入', value: 2 },
              { label: '执行', value: 4 },
            ],
          }),
      ],
      [
        'fileInput',
        '文件输入',
        '可选择或拖入本机文件。示例只显示名称，不上传文件。',
        () =>
          ui.fileInput({
            label: '选择图片',
            accept: 'image/*',
            multiple: true,
            prompt: '选择或拖入图片',
          }),
      ],
      [
        'pathInput',
        '路径输入',
        '点击文件夹模拟异步浏览。等待时可直接输入新路径，旧请求会取消。',
        () =>
          ui.pathInput({
            label: '项目路径',
            value: 'res://',
            mode: 'folder',
            onBrowse: (path, mode, signal) =>
              new Promise((resolve) => {
                const timer = setTimeout(
                  () => resolve(path === 'res://' ? 'res://scenes/' : 'res://'),
                  800,
                )
                signal.addEventListener(
                  'abort',
                  () => {
                    clearTimeout(timer)
                    resolve(undefined)
                  },
                  { once: true },
                )
              }),
            onError: () => ui.toast('无法浏览该目录', { tone: 'error' }),
          }),
      ],
      [
        'arrayInput',
        '数组输入',
        '添加、移除或移动元素，自动根据值选择编辑控件。',
        () => ui.arrayInput({ value: ['待机', '奔跑'], createItem: () => '新动作' }),
      ],
      [
        'arrayEditor',
        '数组编辑器',
        '自定义元素编辑器和创建方式。',
        () =>
          ui.arrayEditor({
            value: [12, 24],
            createItem: () => 0,
            renderItem: (v, write, index) =>
              ui.numberInput({
                size: 'compact',
                value: v,
                label: '时间 ' + index,
                suffix: '帧',
                onChange: (n) => write(n),
              }),
          }),
      ],
      [
        'dictInput',
        '字典输入',
        '支持键名更改、值类型推断与重复键保护。',
        () => ui.dictInput({ value: { speed: 12, health: 80 }, createValue: () => 0 }),
      ],
      [
        'structInput',
        '结构体输入',
        '按字段构建嵌套对象，变更回调提供相对路径。',
        () => ui.structInput({ value: { 名称: 'Crystal', 帧率: 60, 循环: true } }),
      ],
    ],
  ],
  [
    'standard',
    '菜单与浮层',
    [
      [
        'popover',
        '锚定浮层',
        '点击外侧或按 Esc 关闭，靠近窗口边缘时自动翻转。',
        () =>
          ui.button({
            label: '图层选项',
            icon: 'layers',
            onClick: (e) =>
              ui.popover({
                anchor: e.currentTarget,
                content: ui.toggle({ label: '显示网格', value: true }),
              }),
          }),
      ],
      [
        'tooltip',
        '悬浮提示',
        '支持悬停、键盘聚焦和 Esc 关闭。',
        () => {
          const b = ui.button({ label: '星标', icon: 'star', iconOnly: true })
          ui.tooltip(b, { text: '添加到常用资源' })
          return b
        },
      ],
      [
        'menuButton',
        '菜单按钮',
        '方向键选择，Esc 关闭。卸载时调用 destroy() 释放菜单。',
        () =>
          ui.menuButton({
            label: '文件',
            icon: 'folder',
            items: [
              { label: '新建', icon: 'add', shortcut: '⌘ N' },
              { label: '保存', icon: 'save', shortcut: '⌘ S' },
            ],
            onSelect: (item) => ui.toast(item.label),
          }),
      ],
      [
        'menu',
        '操作菜单',
        '以任意节点为锚点，支持禁用项和快捷键标注。',
        () =>
          ui.button({
            label: '操作',
            icon: 'more',
            onClick: (e) =>
              ui.menu({
                anchor: e.currentTarget,
                items: [
                  { label: '复制', icon: 'copy' },
                  { label: '删除', icon: 'remove' },
                ],
                onSelect: (item) => ui.toast(item.label),
              }),
          }),
      ],
      [
        'contextMenu',
        '右键菜单',
        '在目标上右键或使用键盘菜单键。返回解除绑定函数。',
        () => {
          const b = ui.button({ label: '右键打开', icon: 'cube' })
          ui.contextMenu(b, {
            items: [{ label: '隐藏', icon: 'eyeOff' }, { label: '重命名' }],
            onSelect: (i) => ui.toast(i.label),
          })
          return b
        },
      ],
      [
        'quickPick',
        '快速选择',
        '输入关键词过滤项目，再用上下键和回车选择。',
        () =>
          ui.button({
            label: '查找节点',
            icon: 'search',
            onClick: (e) =>
              ui.quickPick({
                anchor: e.currentTarget,
                items: ['Moon', 'Crystal', 'Planet'].map((label) => ({ label, icon: 'cube' })),
                onSelect: (item) => ui.toast(item.label),
              }),
          }),
      ],
      [
        'drawer',
        '侧边抽屉',
        '使用原生模态框管理焦点与键盘关闭。',
        () => {
          const panel = ui.drawer({
            label: '偏好设置',
            content: ui.stack([
              ui.toggle({ label: '背景音乐', value: true }),
              ui.slider({ label: '音量', value: 65 }),
            ]),
          })
          return ui.row([ui.button({ label: '偏好设置', onClick: () => panel.showModal() }), panel])
        },
      ],
      [
        'toast',
        '短时提示',
        '自动回收，最多同时显示四条。',
        () =>
          ui.button({
            label: '显示提示',
            onClick: () => ui.toast('已保存当前场景', { tone: 'success' }),
          }),
      ],
    ],
  ],
  [
    'editor',
    '资源与数据',
    [
      [
        'fileBrowser',
        '文件浏览器',
        '由宿主提供文件条目，在列表与网格之间切换。支持筛选、排序和多选。',
        () =>
          editor.fileBrowser({
            view: 'grid',
            multi: true,
            entries: [
              { id: 'f', label: 'Scenes', folder: true },
              { id: 'a', label: 'Crystal.svg', size: 64, icon: 'gem' },
              { id: 'b', label: 'Moon.svg', size: 38, icon: 'moon' },
            ],
          }),
      ],
      [
        'collectionBrowser',
        '集合浏览器',
        '以相同的选择与筛选逻辑展示任意项目。',
        () =>
          editor.collectionBrowser({
            entries: [
              { id: 'a', label: 'Sprite2D', icon: 'cube' },
              { id: 'b', label: 'CanvasLayer', icon: 'layers' },
              { id: 'c', label: 'Light2D', icon: 'star' },
            ],
          }),
      ],
      [
        'resourceField',
        '资源引用',
        '按类型筛选候选资源，可拖入匹配的路径或资源 ID。',
        () =>
          editor.resourceField({
            value: 'moon',
            items: [
              { id: 'moon', label: 'Moon.svg', icon: 'moon' },
              { id: 'gem', label: 'Crystal.svg', icon: 'gem' },
            ],
          }),
      ],
      [
        'filePathInput',
        '文件路径',
        '可插入自定义预览和路径相关操作。',
        () =>
          editor.filePathInput({
            value: 'res://moon.svg',
            preview: (path) => ui.icon(path.includes('moon') ? 'moon' : 'gem'),
            actions: [{ label: '查看路径', icon: 'eye', run: (path) => ui.toast(path) }],
            onBrowse: (path) => (path.includes('moon') ? 'res://gem.svg' : 'res://moon.svg'),
          }),
      ],
      [
        'codeInput',
        '代码输入',
        '使用文本节点显示轻量语法高亮与行号。',
        () =>
          editor.codeInput({
            label: '脚本',
            value: 'const speed = 12\nfunction step(dt) {\n  return speed * dt\n}',
            rows: 4,
          }),
      ],
      [
        'dataGrid',
        '数据网格',
        '双击或按 Enter 编辑，Shift 扩选，可复制或粘贴多行制表符数据。',
        () =>
          editor.dataGrid({
            height: 128,
            columns: [
              { key: 'name', label: '角色', width: 106 },
              { key: 'hp', label: '生命', width: 82, parse: Number },
              { key: 'sp', label: '能量', width: 80, parse: Number },
            ],
            rows: [
              { name: 'Nova', hp: 120, sp: 34 },
              { name: 'Iris', hp: 92, sp: 60 },
              { name: 'Luna', hp: 70, sp: 88 },
              { name: 'Eden', hp: 93, sp: 40 },
            ],
          }),
      ],
      [
        'propertyForm',
        '多对象属性',
        '轴名下的金色虚线标出多值。拖动 X 同时增减两组尺寸，直接输入则统一设值。按 Esc 取消。',
        () => {
          const scope = ui.createScope()
          const original = [{ size: [6, 4, 3] }, { size: [9, 7, 5] }]
          const live = ui.signal(original)
          const undoStack = []
          const redoStack = []
          const form = scope.own(
            editor.propertyForm({
              targets: original,
              groups: [
                {
                  label: '尺寸 · 米',
                  collapsible: false,
                  fields: [
                    {
                      key: 'size',
                      label: '尺寸',
                      kind: 'vector',
                      dragMode: 'relative',
                      min: 0.1,
                      max: 50,
                      step: 0.1,
                      precision: 1,
                      linked: false,
                    },
                  ],
                },
              ],
              onChange(key, value, first, targets) {
                live.set(targets)
              },
              onMutation({ previous }) {
                undoStack.push(previous)
                redoStack.length = 0
                sync()
              },
            }),
          )
          const undo = ui.button({
            label: '撤销',
            size: 'compact',
            onClick: () => restore(undoStack, redoStack),
          })
          const redo = ui.button({
            label: '重做',
            size: 'compact',
            onClick: () => restore(redoStack, undoStack),
          })
          const status = ui.badge({ text: '已选 2 项' })
          function sync() {
            undo.disabled = !undoStack.length
            redo.disabled = !redoStack.length
          }
          function restore(from, to) {
            form.cancelEdit()
            to.push(form.getTargets())
            form.setTargets(from.pop())
            live.set(form.getTargets())
            sync()
          }
          sync()
          const items = ['主厅', '东厢'].map((label, i) => {
            const size = ui.text({ weight: 500 })
            const dimensions = ui.computed([live], (targets) => targets[i].size.join(' × ') + ' m')
            dimensions.subscribe((v) => (size.textContent = v), {
              signal: scope.signal,
              immediate: true,
            })
            return ui.row([ui.badge({ text: label, tone: i ? 'success' : 'default' }), size], {
              gap: 12,
            })
          })
          const bar = ui.row([status, undo, redo], { gap: 6 })
          status.style.marginRight = 'auto'
          const view = ui.panel([bar, form, ui.divider(), ...items], { gap: 10 })
          view.style.width = 'min(100%, 410px)'
          view.style.setProperty('--mors-label-width', '15%')
          view.destroy = scope.destroy
          return view
        },
      ],
      [
        'changeReview',
        '变更审阅',
        '勾选变更后批量交给宿主处理。',
        () =>
          editor.changeReview({
            changes: [
              { label: '缩放', before: 1, after: 1.5 },
              { label: '旋转', before: '0°', after: '45°' },
            ],
            onApply: (items) => ui.toast('已应用 ' + items.length + ' 项'),
          }),
      ],
      [
        'dockLayout',
        '停靠布局',
        '将页签拖到边缘分栏、中央合并，或通过右上角菜单浮动。拖动浮窗标题到标签栏可停靠。',
        () =>
          editor.dockLayout({
            panes: [
              { id: 'tree', label: '节点', content: ui.text({ text: 'World' }) },
              { id: 'files', label: '文件', content: ui.text({ text: 'res://' }) },
              { id: 'info', label: '属性', side: 1, content: ui.toggle({ label: '可见', value: true }) },
            ],
            value: 53,
          }),
      ],
      [
        'clipList',
        '动画片段',
        '与动画编辑器共用片段选择控件。',
        () =>
          editor.clipList({
            value: 'idle',
            items: [
              { id: 'idle', label: '待机', icon: 'play', duration: 3 },
              { id: 'run', label: '奔跑', icon: 'layers', duration: 1.6, color: '#82dfcd' },
            ],
          }),
      ],
    ],
  ],
]
export const titles = { standard: '标准', game: '游戏', editor: '编辑器' }
export const catalog = sections.flatMap(([area, group, items]) =>
  items.map(([id, label, intro, build]) => ({ area, group, id, label, intro, build })),
)
