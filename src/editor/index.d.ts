import type {
  Child,
  Edit,
  Editable,
  PathOptions,
  ArrayOptions,
  ColorOptions,
  enumInput,
  dictInput,
  structInput,
  KeyPath,
  ListItem,
  TreeItem,
  TreeOptions,
  TreeElement,
  Continuous,
  Base,
  Writable,
  ValueControl,
  NumericOptions,
  VectorOptions,
  SliderOptions,
  Field,
} from '../standard/index.js'
export interface SceneItem extends TreeItem {
  visible?: boolean
  hideAction?: boolean
  children?: SceneItem[]
}
export interface SceneOptions<T extends SceneItem = SceneItem> extends TreeOptions<T> {
  onVisibilityChange?: (id: string, visible: boolean, item: T) => void
  visibilityLabel?: (label: string, visible: boolean) => string
}
export function sceneTree<T extends SceneItem = SceneItem>(
  options: SceneOptions<T>,
): TreeElement<T> & { setVisible(id: string, visible: boolean): void }
export function fileTree<T extends TreeItem = TreeItem>(options: TreeOptions<T>): TreeElement<T>
export interface Gradient {
  stops: Array<{ pos: number; color: string }>
}
export type Curve = [number, number, number, number]
export function gradientInput(
  options?: Continuous<Gradient> & { max?: number; alpha?: boolean },
): HTMLDivElement & Editable & ValueControl<Gradient>
export function curveInput(
  options?: Continuous<Curve> & {
    xMin?: number
    xMax?: number
    yMin?: number
    yMax?: number
    presets?: Record<string, Curve>
  },
): HTMLDivElement & Editable & ValueControl<Curve>
export function anchorPicker(
  options?: Base & {
    value?: number
    onChange?: (index: number, point: [number, number]) => void
    onCommit?: (index: number, point: [number, number]) => void
  },
): HTMLDivElement & ValueControl<number>
export type PropertyValue =
  number | string | boolean | PropertyValue[] | { [name: string]: PropertyValue } | Gradient
export type Values = Record<string, PropertyValue>
export type PropertySpec = {
  search?: string
  label: string
  defaultValue?: PropertyValue
  validate?: (v: PropertyValue, targets: Values[]) => string | void
  path?: KeyPath
} & (
  | ({ kind: 'flags' } & Parameters<typeof enumInput>[0])
  | ({ kind: 'resource' } & Parameters<typeof resourceField>[0])
  | ({ kind: 'path' } & PathOptions)
  | ({ kind: 'filePath' } & NonNullable<Parameters<typeof filePathInput>[0]>)
  | ({ kind: 'array' } & ArrayOptions<PropertyValue>)
  | ({ kind: 'struct' } & Parameters<typeof structInput<Values>>[0])
  | ({ kind: 'dict' } & NonNullable<Parameters<typeof dictInput<PropertyValue>>[0]>)
  | ({ kind: 'code' } & NonNullable<Parameters<typeof codeInput>[0]>)
  | ({ kind: 'curve' } & NonNullable<Parameters<typeof curveInput>[0]>)
  | ({ kind: 'curveEditor' } & CurveEditorOptions)
  | ({ kind: 'gradient' } & NonNullable<Parameters<typeof gradientInput>[0]>)
  | ({ kind: 'anchor' } & NonNullable<Parameters<typeof anchorPicker>[0]>)
  | ({ kind: 'number'; dragMode?: 'absolute' | 'relative' } & NumericOptions)
  | ({ kind: 'slider'; dragMode?: 'absolute' | 'relative' } & SliderOptions)
  | ({ kind: 'vector'; dragMode?: 'absolute' | 'relative' } & VectorOptions)
  | ({ kind: 'toggle' } & Field<boolean>)
  | ({ kind: 'text'; placeholder?: string } & Field<string>)
  | ({ kind: 'color'; valueKind?: 'hex' } & ColorOptions<string>)
  | ({ kind: 'color'; valueKind: 'argb' } & ColorOptions<number>)
  | ({ kind: 'color'; valueKind: 'vector'; valueScale?: 1 | 255 } & ColorOptions<number[]>)
  | ({ kind: 'select'; options: Array<string | { value: string; label: string }> } & Field<
      string,
      HTMLSelectElement
    >)
  | {
      kind: 'custom'
      value?: PropertyValue
      render: (options: Continuous<PropertyValue>) => HTMLElement & Writable<PropertyValue>
    }
)
export function propertyField(options: PropertySpec): HTMLElement & Writable<PropertyValue>
export interface InspectorOptions {
  defaults?: Values
  targets?: Values[]
  onError?: (key: string, message: string) => void
  onMutation?: (e: {
    key: string
    path: KeyPath
    value: PropertyValue
    targets: Values[]
    previous: Values[]
  }) => void
  groups: Array<{
    label: string
    open?: boolean
    collapsible?: boolean
    subtitle?: string
    fields: Array<PropertySpec & { key: string; visibleWhen?: (target: Values) => boolean }>
  }>
  value?: Values
  onChange?: (key: string, value: PropertyValue, current: Values, targets: Values[]) => void
  onCommit?: (key: string, value: PropertyValue, current: Values) => void
}
export const inspector: typeof propertyForm
export function consolePanel(options?: {
  label?: string
  limit?: number
  levels?: string[]
  host?: HTMLElement
  output?: HTMLElement
  filters?: HTMLButtonElement[]
  merge?: HTMLButtonElement
  search?: HTMLInputElement
  clearButton?: HTMLButtonElement
  renderRow?: (entry: { level: string; message: string; count: number; time: string }) => HTMLElement
  empty?: (hasMessages: boolean) => HTMLElement
  onRender?: (last: Element | null) => void
  clearLabel?: string
}): HTMLDivElement & {
  log(message: string, level?: string): void
  clear(): void
  setFilter(text: string): void
}
export function timeline(options: {
  label?: string
  duration: number
  value?: number
  step?: number
  tracks: Array<{ label: string; keys: number[] }>
  onChange?: (seconds: number) => void
  onKeyChange?: (track: number, index: number, seconds: number, keys: number[]) => void
}): HTMLDivElement & ValueControl<number>
export interface Point {
  x: number
  y: number
}
export * from './graph.js'
export function timelineTrack(opt: {
  label: string
  duration: number
  keys?: number[]
  step?: number
  selected?: number
  levels?: number[]
  host?: HTMLElement
  readOnly?: boolean
  keyLabel?: (i: number, time: number) => string
  getTime?: () => number
  onSelect?: (index: number) => void
  onSeek?: (time: number) => void
  onPreview?: (index: number, time: number) => void
  onCommit?: (index: number, time: number, keys: number[], initial: number) => void
  onEnd?: () => void
  onInsert?: (time: number) => void
}): HTMLElement & { getKeys(): number[]; cancelDrag(): void }
export function propertyForm(options: InspectorOptions): HTMLDivElement &
  Writable<Partial<Values>> & {
    destroy(): void
    cancelEdit(): void
    setTargets(next: Values[]): void
    getTargets(): Values[]
    setFilter(query: string): void
  }
export interface Resource extends ListItem {
  folder?: boolean
  path?: string
  size?: number
  thumbnail?: string
}
export interface BrowserOptions<T extends Resource> extends Base {
  draggable?: boolean
  entries: T[]
  selected?: string[]
  multi?: boolean
  toolbar?: boolean
  empty?: string
  sort?: 'source' | 'size' | 'name'
  view?: 'grid' | 'list'
  renderPreview?: (item: T) => Node
  onChange?: (id: string, item: T, ids: string[]) => void
  onOpen?: (item: T) => void
  onDrop?: (data: DataTransfer, item?: T) => void
  onView?: (mode: 'list' | 'grid') => void
}
export function collectionBrowser<T extends Resource>(
  opt: BrowserOptions<T>,
): HTMLDivElement & {
  getSelection(): string[]
  setSelection(ids: string[]): void
  setEntries(items: T[]): void
  getVisible(): T[]
  setFilter(query: string): void
}
export const fileBrowser: typeof collectionBrowser
export function resourceImagePreview(item: Resource): HTMLImageElement | SVGSVGElement
export function resourceField<T extends Resource>(
  opt: Base & {
    items: T[]
    value?: string
    accept?: (item: T) => boolean
    renderPreview?: (item: T) => Node
    onChange?: (id: string) => void
    onCommit?: (id: string) => void
  },
): HTMLButtonElement & Editable & ValueControl<string | undefined>
export interface PreviewLease {
  node: Node
  dispose?(): void
}
export function filePathInput(
  opt?: PathOptions & {
    preview?: (path: string) => Node | PreviewLease
    actions?: { label: string; icon?: string; run: (path: string) => void }[]
  },
): HTMLDivElement & ValueControl<string> & Editable
export function codeInput(
  opt?: Base & {
    value?: string
    rows?: number
    readOnly?: boolean
    onChange?: (v: string) => void
    onCommit?: (v: string) => void
  },
): HTMLDivElement & ValueControl<string> & Editable
export type GridColumn<T> = {
  [K in keyof T]: {
    label: string
    key: K
    readOnly?: boolean
    width?: number
    parse?: (text: string) => T[K] | undefined
  }
}[keyof T]
export interface GridEdit<T> {
  row: number
  key: keyof T
  previous: T[keyof T]
  value: T[keyof T]
}
export function dataGrid<T extends object>(opt: {
  label?: string
  rows: T[]
  columns: GridColumn<T>[]
  onSelectionChange?: (row: number, col: number, range: [number, number, number, number]) => void
  height?: number
  readOnly?: boolean
  onChange?: (next: T[], edits: GridEdit<T>[]) => void
  onCommit?: (next: T[], edits: GridEdit<T>[]) => void
}): HTMLDivElement & {
  setRows(rows: T[]): void
  getRows(): T[]
  select(row: number, col: number, extend?: boolean): void
  destroy(): void
}
export interface DockPair {
  groups: [string[], string[]]
  active: (string | undefined)[]
  ratio: number
}
export type DockGroup = { tabs: string[]; active: string }
export type DockNode = DockGroup | { axis: 'x' | 'y'; ratio: number; first: DockNode; second: DockNode }
export type DockBounds = { x: number; y: number; width: number; height: number }
export interface DockState {
  root: DockNode
  floating: (DockBounds & { id: string })[]
}
export function dockLayout(opt: {
  panes: { id: string; label: string; side?: 0 | 1; content: Child }[]
  label?: string
  vertical?: boolean
  value?: number
  layout?: DockState | DockPair
  onChange?: (value: DockState) => void
}): HTMLDivElement &
  Editable & {
    move(id: string, to: string | 0 | 1, where?: 'left' | 'right' | 'top' | 'bottom' | 'center'): void
    floatPane(id: string, bounds?: Partial<DockBounds>): void
    getLayout(): DockState
    setLayout(layout: DockState | DockPair): void
  }
export function changeReview<T extends { label: string; before: unknown; after: unknown }>(opt: {
  changes: T[]
  onApply?: (changes: T[]) => void
}): HTMLDivElement
export function keyframe(opt: {
  label: string
  time?: number
  level?: number
  selected?: boolean
  index?: number
}): HTMLButtonElement & { setPosition(time: number, level?: number): void }
export function stateNode(opt: {
  label: string
  content?: Child[]
  x?: number
  y?: number | string
  selected?: boolean
}): HTMLButtonElement
export interface ClipItem<T> {
  id: T
  label: string
  duration: number
  icon?: string
  color?: string
}
export function clipList<T = string>(opt: {
  items: ClipItem<T>[]
  value?: T
  onChange?: (id: T) => void
}): HTMLDivElement & Writable<T> & { setItems(items: ClipItem<T>[]): void }
export type WorkbenchEdge = 'left' | 'right' | 'bottom'
export interface WorkbenchLayout {
  sizes: Record<WorkbenchEdge, number>
  collapsed: WorkbenchEdge[]
}
export function workbench(options: {
  main: HTMLElement
  left?: HTMLElement
  right?: HTMLElement
  bottom?: HTMLElement
  sizes?: Partial<WorkbenchLayout['sizes']>
  minimum?: Partial<Record<WorkbenchEdge | 'mainWidth' | 'mainHeight', number>>
  preferredSide?: 'left' | 'right'
  collapsed?: WorkbenchEdge[]
  labels?: Partial<Record<WorkbenchEdge, string>>
  onLayoutChange?: (layout: WorkbenchLayout) => void
}): HTMLDivElement & {
  measure(): void
  cancelEdit(): void
  getLayout(): WorkbenchLayout
  setLayout(layout: { sizes?: Partial<WorkbenchLayout['sizes']>; collapsed?: WorkbenchEdge[] }): void
  setCollapsed(edge: WorkbenchEdge, hidden: boolean): void
  isCollapsed(edge: WorkbenchEdge): boolean
  toggle(edge: WorkbenchEdge): void
  reset(): void
  destroy(): void
}
export interface Camera extends Point {
  zoom: number
}
export function viewport(options: {
  content: HTMLElement
  host?: HTMLElement
  label?: string
  controls?: boolean | HTMLElement
  minZoom?: number
  maxZoom?: number
  onChange?: (view: Camera) => void
}): HTMLElement & {
  getViewport(): Camera
  setViewport(view: Partial<Camera>): void
  zoomBy(factor: number, x?: number, y?: number): void
  reset(): void
  destroy(): void
}

export type CurvePoint = {
  x: number
  y: number
  segment?: 'line' | 'bezier' | 'step'
  in?: [number, number]
  out?: [number, number]
}
export interface CurveEditorOptions extends Continuous<CurvePoint[]> {
  xMin?: number
  xMax?: number
  yMin?: number
  yMax?: number
  step?: number
  grid?: number
  snap?: boolean
  linked?: boolean
  onEdit?: (event: Edit<CurvePoint[]>) => void
  onCancel?: () => void
}
export function curveEditor(options?: CurveEditorOptions): HTMLDivElement &
  Editable &
  ValueControl<CurvePoint[]> & {
    getOptions(): { snap: boolean; linked: boolean }
    getSelection(): number
    selectPoint(index: number): void
  }
export function curvePath(
  points: readonly CurvePoint[],
  map?: (x: number, y: number) => [number, number],
): string
