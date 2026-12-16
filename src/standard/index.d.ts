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
export interface Edit<T> {
  phase: 'begin' | 'update' | 'commit' | 'cancel'
  initialValue: T
  value: T
}
export interface Field<T, C = HTMLInputElement> extends Base {
  value?: T
  onChange?: (value: T, control: C) => void
  onCommit?: (value: T, control: C) => void
}
export interface ButtonOptions extends Base {
  tone?: 'primary' | 'secondary' | 'quiet' | 'danger'
  icon?: string
  iconOnly?: boolean
  busy?: boolean
  pressed?: boolean
  onClick?: (event: MouseEvent) => void
  onChange?: (pressed: boolean, control: HTMLButtonElement) => void
}
export function button(options?: ButtonOptions): HTMLButtonElement
export function icon(name: string): SVGSVGElement
export function bindToggle<E extends HTMLElement>(
  el: E,
  onChange?: (pressed: boolean, control: E) => void,
): E
export interface NumericOptions extends Field<number> {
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
export function input(options: NumericOptions & { type: 'number'; scrub?: boolean }): HTMLInputElement
export function input(
  options?: Field<string> & {
    type?: string
    placeholder?: string
    min?: number
    max?: number
    step?: number
  },
): HTMLInputElement
export function textarea(
  options?: Field<string, HTMLTextAreaElement> & { rows?: number; placeholder?: string },
): HTMLTextAreaElement
export function numberInput(options?: NumericOptions): HTMLSpanElement & Writable<number>
export function bindNumber(
  field: HTMLInputElement,
  options?: NumericOptions & { host?: HTMLElement },
): HTMLElement & Writable<number>
export function toggle(options?: Field<boolean>): HTMLLabelElement & Writable<boolean>
export function check(options?: Field<boolean> & { radio?: boolean; name?: string }): HTMLLabelElement
export type Choice<T> = string | { label: string; value: T; disabled?: boolean; icon?: string }
export interface Choices<T, E> extends Field<T, E> {
  options: Choice<T>[]
}
export function select(options: Choices<string, HTMLSelectElement>): HTMLSelectElement
export function radioGroup<T = string>(
  options: Choices<T, HTMLInputElement> & { name?: string },
): HTMLDivElement
export function segment<T = string>(options: Choices<T, HTMLButtonElement>): HTMLDivElement
export function combobox<T = string>(
  options: Choices<T, HTMLInputElement> & { placeholder?: string; empty?: string },
): HTMLDivElement & { destroy(): void }
export function tagInput(
  options?: Base & {
    value?: string[]
    max?: number
    maxLength?: number
    placeholder?: string
    onChange?: (tags: string[]) => void
  },
): HTMLDivElement
export interface SliderOptions extends NumericOptions {
  unit?: string
  orientation?: 'vertical' | 'horizontal'
  boxed?: boolean
}
export function slider(options?: SliderOptions): HTMLDivElement & Writable<number>
export interface VectorOptions extends Base {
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
  onEdit?: (event: Edit<number[]> & { index: number }) => void
  onCancel?: () => void
}
export function vectorInput(options?: VectorOptions): HTMLDivElement & Writable<number[]>
export interface Continuous<T> extends Base {
  value?: T
  onChange?: (value: T) => void
  onCommit?: (value: T) => void
}
export function rangeSlider(
  options?: Continuous<[number, number]> & { min?: number; max?: number; step?: number; unit?: string },
): HTMLDivElement
export function colorInput(options?: Field<string>): HTMLLabelElement & Writable<string>
export function progress(options?: Base & { value?: number }): HTMLDivElement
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
): HTMLDivElement & ValueControl<number>
export function tabs<T = string>(
  options: Base & {
    items: Array<{ label: string; value: T; icon?: string; content: Child | (() => Child) }>
    value?: T
    onChange?: (value: T) => void
  },
): HTMLDivElement & ValueControl<T>

export interface TreeItem {
  /** Unique across this tree, including collapsed branches. */
  id: string
  label: string
  title?: string
  icon?: string
  selectable?: boolean
  children?: TreeItem[]
}
export interface TreeOptions<T extends TreeItem = TreeItem> {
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
  getExpanded(): string[]
  setExpanded(ids: string[]): void
  reveal(id: string, options?: { focus?: boolean }): boolean
  refresh(id: string): void
}
export function tree<T extends TreeItem = TreeItem>(options: TreeOptions<T>): TreeElement<T>
