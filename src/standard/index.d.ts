/** Controls are native DOM elements. setValue writes silently, callbacks report user edits. */
export type Size = 'compact' | 'regular' | 'large'
export type Child = Node | string
export interface Base {
  label?: string
  title?: string
  size?: Size
  disabled?: boolean
}
export interface Writable<T> {
  setValue(value: T): void
}
export interface ValueControl<T> extends Writable<T> {
  getValue(): T
}
export interface Editable {
  cancelEdit(): void
  destroy(): void
}
export interface Edit<T> {
  source: 'input' | 'step' | 'drag' | 'range'
  phase: 'begin' | 'update' | 'commit' | 'cancel'
  initialValue: T
  value: T
}
export interface Field<T, C = HTMLInputElement> extends Base {
  value?: T
  onChange?: (value: T, control: C) => void
  onCommit?: (value: T, control: C) => void
}
export interface ButtonState {
  label: string
  icon?: string
  title?: string
}
export interface ButtonOptions extends Base {
  content?: Child
  on?: ButtonState
  off?: ButtonState
  tone?: 'primary' | 'secondary' | 'plain' | 'quiet' | 'danger'
  icon?: string
  iconOnly?: boolean
  busy?: boolean
  pressed?: boolean
  onClick?: (event: MouseEvent) => void
  onChange?: (pressed: boolean, control: HTMLButtonElement) => void
}
export function button(
  options: ButtonOptions & { on: ButtonState; off: ButtonState },
): HTMLButtonElement & Writable<boolean>
export function button(options?: ButtonOptions): HTMLButtonElement
export function icon(name: string): SVGSVGElement
export function bindToggle<E extends HTMLElement>(
  el: E,
  onChange?: (pressed: boolean, control: E) => void,
): E
export interface NumericOptions extends Field<number> {
  radix?: 'dec' | 'hex' | 'bin'
  percent?: boolean
  min?: number
  max?: number
  step?: number
  precision?: number
  axis?: string
  suffix?: string
  hint?: string
  inline?: boolean
  dragLabel?: HTMLElement
  onEdit?: (event: Edit<number>) => void
  onCancel?: () => void
  onGrab?: () => void
}
export interface TextEdit {
  onEdit?: (event: Edit<string>) => void
  onCancel?: () => void
}
export function input(
  options: NumericOptions & { type: 'number'; scrub?: true },
): HTMLInputElement & Editable & ValueControl<number>
export function input(
  options: NumericOptions & { type: 'number'; scrub: boolean },
): HTMLInputElement & ValueControl<number>
export function input(
  options?: Field<string> &
    TextEdit & {
      type?: string
      placeholder?: string
      min?: number | string
      max?: number | string
      step?: number
    },
): HTMLInputElement & Editable & ValueControl<string>
export function textarea(
  options?: Field<string, HTMLTextAreaElement> & TextEdit & { rows?: number; placeholder?: string },
): HTMLTextAreaElement & Editable & ValueControl<string>
export function numberInput(options?: NumericOptions): HTMLSpanElement & ValueControl<number> & Editable
export function bindNumber(
  field: HTMLInputElement,
  options?: NumericOptions & { host?: HTMLElement },
): HTMLElement & ValueControl<number> & Editable
export function toggle(options?: Field<boolean>): HTMLLabelElement & ValueControl<boolean>
export function check(
  options?: Field<boolean> & { radio?: boolean; name?: string },
): HTMLLabelElement & ValueControl<boolean>
export type Choice<T> =
  (NoInfer<T> & string) | { label: string; value: T; disabled?: boolean; icon?: string }
export interface Choices<T, E> extends Field<T, E> {
  options: Choice<T>[]
}
export function select(
  options: Choices<string, HTMLSelectElement>,
): HTMLSelectElement & ValueControl<string>
export function radioGroup<T = string>(
  options: Choices<T, HTMLInputElement> & { name?: string },
): HTMLDivElement & ValueControl<T | undefined>
export function segment<T = string>(
  options: Choices<T, HTMLButtonElement>,
): HTMLDivElement & ValueControl<T | undefined>
export function combobox<T = string>(
  options: Choices<T, HTMLInputElement> & { placeholder?: string; empty?: string; freeText?: false },
): HTMLDivElement & ValueControl<T | undefined> & Editable & { setOptions(options: Choice<T>[]): void }
export function combobox(
  options: Choices<string, HTMLInputElement> & { placeholder?: string; empty?: string; freeText: true },
): HTMLDivElement &
  ValueControl<string | undefined> &
  Editable & { setOptions(options: Choice<string>[]): void }
export function tagInput(
  options?: Base & {
    value?: string[]
    max?: number
    maxLength?: number
    placeholder?: string
    onChange?: (tags: string[]) => void
    onCommit?: (tags: string[]) => void
  },
): HTMLDivElement & ValueControl<string[]>
export interface SliderOptions extends NumericOptions {
  unit?: string
  orientation?: 'vertical' | 'horizontal'
  boxed?: boolean
}
export function slider(options?: SliderOptions): HTMLDivElement & ValueControl<number> & Editable
export interface VectorOptions extends Base {
  layout?: 'row' | 'column'
  onComponentChange?: (index: number, value: number) => void
  onComponentEdit?: (index: number, event: Edit<number>) => void
  value?: number[]
  labels?: string[]
  linked?: boolean
  min?: number
  max?: number
  step?: number
  precision?: number
  bounds?: Array<{ min?: number; max?: number; precision?: number; step?: number }>
  onChange?: (value: number[], index: number) => void
  onCommit?: (value: number[], index: number) => void
  onEdit?: (event: Edit<number[]> & { index: number; linked: boolean }) => void
  onCancel?: () => void
}
export function vectorInput(
  options?: VectorOptions,
): HTMLDivElement & ValueControl<number[]> & Editable & { setMixed(flags: readonly boolean[]): void }
export interface Continuous<T> extends Base {
  value?: T
  onChange?: (value: T) => void
  onCommit?: (value: T) => void
}
export function rangeSlider(
  options?: Continuous<[number, number]> & { min?: number; max?: number; step?: number; unit?: string },
): HTMLDivElement & ValueControl<[number, number]> & Editable
export type ColorOptions<T> = Field<T> & {
  inline?: boolean
  onCancel?: () => void
  alpha?: boolean
  favorites?: string[]
  onFavoritesChange?: (colors: string[]) => void
}
export function colorInput(
  options?: ColorOptions<string> & { valueKind?: 'hex' },
): HTMLDivElement & Editable & ValueControl<string>
export function colorInput(
  options: ColorOptions<number> & { valueKind: 'argb' },
): HTMLDivElement & Editable & ValueControl<number>
export function colorInput(
  options: ColorOptions<number[]> & { valueKind: 'vector'; valueScale?: 1 | 255 },
): HTMLDivElement & Editable & ValueControl<number[]>
export function progress(
  options?: Base & { value?: number; shape?: 'circle' | 'linear'; indeterminate?: boolean },
): HTMLDivElement &
  Writable<number> & { getValue(): number | undefined; setIndeterminate(value: boolean): void }
export function paintProgress(el: HTMLElement, value: number): void
export function paintRange(
  el: HTMLInputElement,
  value: number | string,
  unit?: string,
  out?: Element | null,
): void
export interface Layout {
  gap?: number
  wrap?: boolean
  label?: string
}
export function row(children: Child[], options?: Layout): HTMLDivElement
export const stack: typeof row
export const panel: typeof row
export const toolbar: typeof row
export function disclosure(options: {
  label: string
  children?: Child[]
  open?: boolean
  onChange?: (open: boolean) => void
}): HTMLDetailsElement
export function dialog(options: {
  label: string
  content: Child
  actions?: Child[]
  closeLabel?: string
  onClose?: (result: string) => void
}): HTMLDialogElement
export function split(
  first: HTMLElement,
  second: HTMLElement,
  options?: Continuous<number> & { min?: number; max?: number; vertical?: boolean },
): HTMLDivElement & Editable & ValueControl<number>
export interface TabItem<T = string> {
  label: string
  icon?: string
  value: T
  content: Child | (() => Child)
  closable?: boolean
  disabled?: boolean
}
export interface TabOptions<T> extends Base {
  items: TabItem<T>[]
  value?: T
  closable?: boolean
  onChange?: (value: T | undefined) => void
  onClose?: (id: T) => boolean | void
  onReorder?: (ids: T[]) => void
  onContextMenu?: (item: TabItem<T>, event: MouseEvent) => void
  onAdd?: () => TabItem<T> | undefined
}
export function tabs<T = string>(
  options: TabOptions<T>,
): HTMLDivElement &
  Editable &
  ValueControl<T | undefined> & {
    add(item: TabItem<T>): void
    close(id: T): void
    move(from: number, to: number): void
  }

export interface TreeItem {
  /** Unique across this tree, including collapsed branches. */
  id: string
  label: string
  title?: string
  icon?: string
  selectable?: boolean
  hasChildren?: boolean
  children?: TreeItem[]
}
export interface TreeOptions<T extends TreeItem = TreeItem> {
  virtual?: boolean
  height?: number
  rowHeight?: number
  multi?: boolean
  selected?: string[]
  relationshipLines?: 'all' | 'selected' | 'none'
  onSelectionChange?: (ids: string[]) => void
  loadChildren?: (item: T, signal: AbortSignal) => T[] | Promise<T[]>
  onLoadError?: (error: unknown, item: T) => void
  onDrop?: (target: T, position: 'inside' | 'before' | 'after', source: T) => void
  canDrop?: (target: T, position: 'inside' | 'before' | 'after', source: T) => boolean
  items: T[]
  label?: string
  size?: Size
  value?: string
  expanded?: string[]
  empty?: string
  onChange?: (id: string, item: T) => void
  onToggle?: (id: string, expanded: boolean, item: T) => void
  matches?: (item: T, query: string) => boolean
  renderLabel?: (item: T) => Child
  renderIcon?: (item: T) => Child | null
  renderAction?: (item: T) => Node | null
}
export interface TreeElement<T extends TreeItem = TreeItem> extends HTMLDivElement {
  setValue(id: string | null): boolean
  getValue(): string | null | undefined
  setItems(items: T[]): void
  setFilter(query: string): void
  setSelection(ids: string[]): boolean
  getSelection(): string[]
  destroy(): void
  getExpanded(): string[]
  setExpanded(ids: string[]): void
  reveal(id: string, options?: { focus?: boolean }): boolean
  refresh(id: string): void
}
export function tree<T extends TreeItem = TreeItem>(options: TreeOptions<T>): TreeElement<T>

export function bindToolbar<T extends HTMLElement>(node: T, label?: string): T
export interface TextOptions extends Base {
  text: Child
  tone?: string
  weight?: string | number
  align?: string
}
export function text(options: TextOptions): HTMLSpanElement
export function badge(options: TextOptions): HTMLSpanElement
export function tag(
  options: TextOptions & { color?: string; onRemove?: (el: HTMLSpanElement) => void },
): HTMLSpanElement
export function kbd(key: string): HTMLElement
export function spinner(options?: Base): HTMLSpanElement
export function divider(options?: { label?: string; vertical?: boolean }): HTMLDivElement
export function image(options: {
  src: string
  alt?: string
  fit?: string
  width?: number
  height?: number
}): HTMLImageElement
export interface Notice {
  label?: string
  content?: Child
  tone?: 'success' | 'info' | 'warning' | 'error'
  onClose?: () => void
}
export function banner(options: Notice): HTMLDivElement
export function toast(
  message: Child,
  options?: { tone?: Notice['tone']; duration?: number; parent?: HTMLElement },
): HTMLDivElement & { close(): void }
export interface ScrollOptions {
  label?: string
  maxHeight?: number | string
  axis?: 'x' | 'y' | 'both'
  padded?: boolean
}
export function scrollArea(children: Child[], options?: ScrollOptions): HTMLDivElement
export const view: typeof scrollArea
export type Layer = { content: Child } & Partial<
  Record<'left' | 'right' | 'top' | 'bottom' | 'width' | 'height', number | string>
>
export function absolute(
  children: Layer[],
  options?: { label?: string; height?: number | string },
): HTMLDivElement
export interface Crumb {
  label: string
  icon?: string
}
export function breadcrumbs<T extends Crumb>(options: {
  items: T[]
  label?: string
  onChange?: (item: T, i: number) => void
}): HTMLDivElement
export interface Series {
  label: string
  values: number[]
  color?: string
}
export function seriesChart(options: {
  series: Series[]
  label?: string
  min?: number
  max?: number
  limit?: number
}): SVGSVGElement & Writable<Series[]>
export interface SurfaceOptions {
  anchor: HTMLElement
  label?: string
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom'
  point?: { x: number; y: number }
  matchWidth?: boolean
  onClose?: () => void
}
export type Surface = HTMLDivElement & { close(restore?: boolean): void; reposition(): void }
export function popover(
  options: SurfaceOptions & { content: Child; role?: string; escape?: boolean },
): Surface
export function tooltip(
  anchor: HTMLElement,
  options: { text: string; delay?: number; side?: 'top' | 'bottom' },
): () => void
export function drawer(
  options: Parameters<typeof dialog>[0] & { side?: 'left' | 'right' },
): HTMLDialogElement
export interface MenuItem extends Crumb {
  disabled?: boolean
  checked?: boolean
  keywords?: string
  shortcut?: string
  onClick?: (item: MenuItem) => void
}
export interface MenuOptions<T extends MenuItem> extends SurfaceOptions {
  items: T[]
  search?: boolean
  placeholder?: string
  empty?: string
  onSelect?: (item: T) => void
}
export function menu<T extends MenuItem>(options: MenuOptions<T>): Surface
export const quickPick: typeof menu
export function contextMenu<T extends MenuItem>(
  anchor: HTMLElement,
  options: Omit<MenuOptions<T>, 'anchor'> | ((e: MouseEvent) => Omit<MenuOptions<T>, 'anchor'> | void),
): () => void
export function menuButton<T extends MenuItem>(
  options: ButtonOptions & {
    items: T[] | (() => T[])
    search?: boolean
    align?: SurfaceOptions['align']
    onSelect?: (item: T) => void
  },
): HTMLButtonElement & Editable
export type MenuOption<T> = MenuItem & { value: T }
export function choiceMenu<T>(
  options: Field<T, HTMLButtonElement> & {
    options: MenuOption<T>[]
    placeholder?: string
    search?: boolean
    align?: SurfaceOptions['align']
  },
): HTMLButtonElement &
  Editable &
  ValueControl<T | undefined> & { setOptions(items: MenuOption<T>[]): void }
export interface ListItem {
  id: string
  label: string
  icon?: string
  disabled?: boolean
}
export interface ListOptions<T extends ListItem> extends Base {
  draggable?: boolean
  items: T[]
  value?: string
  selected?: string[]
  multi?: boolean
  virtual?: boolean
  rowHeight?: number
  height?: number
  render?: (item: T, index: number) => Child
  onChange?: (id: string, item: T, ids: string[]) => void
}
export function list<T extends ListItem>(
  options: ListOptions<T>,
): HTMLDivElement & {
  setItems(items: T[]): void
  setSelection(ids: string[]): void
  getSelection(): string[]
  destroy(): void
}
export interface TableColumn<T> {
  key: keyof T
  label: string
  render?: (row: T) => Child
  sortable?: boolean
}
export function table<T>(options: {
  rows: T[]
  columns: TableColumn<T>[]
  label?: string
  onSort?: (key: keyof T, dir: number) => void
}): HTMLDivElement & { setRows(rows: T[]): void }
export function enumInput(
  options: Base & {
    value?: number
    options: { label: string; value: number; disabled?: boolean }[]
    onChange?: (value: number) => void
    onCommit?: (value: number) => void
  },
): HTMLDivElement & ValueControl<number>
export function fileInput(
  options?: Base & {
    accept?: string
    multiple?: boolean
    prompt?: string
    value?: File[]
    onChange?: (files: File[]) => void
    onReject?: (files: File[]) => void
  },
): HTMLLabelElement & ValueControl<File[]>
export interface PathOptions extends Field<string> {
  mode?: 'file' | 'folder'
  placeholder?: string
  readDrop?: (data: DataTransfer) => string | undefined
  onError?: (error: unknown) => void
  onBrowse?: (
    path: string,
    mode: 'file' | 'folder',
    signal: AbortSignal,
  ) => string | undefined | Promise<string | undefined>
}
export function pathInput(options?: PathOptions): HTMLDivElement & Editable & ValueControl<string>
export type KeyPath = (string | number)[]
export interface CollectionField<T> extends Base {
  value?: T
  onChange?: (value: T, path: KeyPath) => void
  onCommit?: (value: T, path: KeyPath) => void
}
export type Write<T> = (value: T, path?: KeyPath) => void
export interface ArrayOptions<T> extends CollectionField<T[]> {
  itemKey?: (item: T) => string | number
  items?: T[]
  max?: number
  addLabel?: string
  createItem?: () => T
  renderItem?: (value: T, write: Write<T>, index: number) => HTMLElement
}
export function arrayEditor<T = string>(
  options?: ArrayOptions<T>,
): HTMLDivElement &
  ValueControl<T[]> &
  Editable & {
    insert(v: T): void
    remove(i: number): void
    move(i: number, to: number): void
    moveByKey(key: string | number, to: number): void
    removeByKey(key: string | number): void
  }
export const arrayInput: typeof arrayEditor
export function dictInput<T = string>(
  options?: CollectionField<Record<string, T>> & {
    createValue?: () => T
    renderValue?: (value: T, write: Write<T>) => HTMLElement
  },
): HTMLDivElement & ValueControl<Record<string, T>> & Editable
export function structInput<T extends object>(
  options: CollectionField<T> & {
    fields?: {
      [K in keyof T]: { key: K; label?: string; render?: (v: T[K], write: Write<T[K]>) => HTMLElement }
    }[keyof T][]
  },
): HTMLDivElement & ValueControl<T> & Editable

export function confirmAction(options: {
  anchor?: HTMLElement
  message: string
  accept: string
  cancel: string
  destructive?: boolean
}): Promise<boolean>
export * from '../state.js'

export type MessageKey =
  | 'leftPanel'
  | 'rightPanel'
  | 'bottomPanel'
  | 'slide'
  | 'done'
  | 'removeName'
  | 'close'
  | 'path'
  | 'trend'
  | 'number'
  | 'numericSuffix'
  | 'scrub'
  | 'mixed'
  | 'link'
  | 'range'
  | 'upper'
  | 'lower'
  | 'addTag'
  | 'options'
  | 'noMatches'
  | 'search'
  | 'choose'
  | 'color'
  | 'spectrum'
  | 'hue'
  | 'opacity'
  | 'hex'
  | 'colorMode'
  | 'favorite'
  | 'sample'
  | 'sampleError'
  | 'removeTip'
  | 'closeName'
  | 'file'
  | 'dropFile'
  | 'browse'
  | 'add'
  | 'item'
  | 'up'
  | 'down'
  | 'delete'
  | 'key'
  | 'graph'
  | 'zoomOut'
  | 'zoomIn'
  | 'fit'
  | 'mini'
  | 'canvas'
  | 'mismatch'
  | 'resetName'
  | 'topLeft'
  | 'top'
  | 'topRight'
  | 'left'
  | 'center'
  | 'right'
  | 'bottomLeft'
  | 'bottom'
  | 'bottomRight'
  | 'anchor'
  | 'controlPoint'
  | 'easing'
  | 'stopColor'
  | 'deleteStop'
  | 'addStop'
  | 'stopPosition'
  | 'gradient'
  | 'states'
  | 'resource'
  | 'searchAssets'
  | 'view'
  | 'list'
  | 'grid'
  | 'sortSize'
  | 'browseTools'
  | 'selectAsset'
  | 'code'
  | 'dataGrid'
  | 'apply'
  | 'in'
  | 'out'
  | 'map'
  | 'viewport'
  | 'sceneOut'
  | 'sceneIn'
  | 'resetView'
  | 'viewZoom'
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'smooth'
  | 'files'
  | 'scene'
  | 'hideName'
  | 'showName'
  | 'clear'
  | 'output'
  | 'timeline'
  | 'joystick'
  | 'loading'
  | 'tree'
  | 'empty'
  | 'favorites'
  | 'resize'
  | 'addTab'
  | 'curve'
  | 'snap'
  | 'addPoint'
  | 'deletePoint'
  | 'point'
  | 'incoming'
  | 'outgoing'
  | 'line'
  | 'step'
  | 'bezier'
  | 'segment'
  | 'coordinate'
  | 'linkTangents'
  | 'dock'
  | 'panel'
  | 'float'
  | 'return'
  | 'move'
  | 'dockLeft'
  | 'dockRight'
  | 'dockTop'
  | 'dockBottom'
  | 'merge'
  | 'previous'
  | 'next'
  | 'width'
  | 'height'
export function setLocale(locale: string, labels?: Partial<Record<MessageKey, string>>): void
export function getLocale(): string
export type Theme = 'violet' | 'jade' | 'contrast'
export function setTheme(
  root: HTMLElement,
  theme: Theme,
  overrides?: Record<`--mors-${string}`, string>,
): void
