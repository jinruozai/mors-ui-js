import type {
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
export function gradientInput(options?: Continuous<Gradient> & { max?: number }): HTMLDivElement
export function curveInput(
  options?: Continuous<Curve> & { presets?: Record<string, Curve> },
): HTMLDivElement
export function anchorPicker(
  options?: Base & { value?: number; onChange?: (index: number, point: [number, number]) => void },
): HTMLDivElement
export type PropertyValue = number | string | boolean | number[]
export type Values = Record<string, PropertyValue>
export type PropertySpec = { label: string } & (
  | ({ kind: 'number' } & NumericOptions)
  | ({ kind: 'slider' } & SliderOptions)
  | ({ kind: 'vector' } & VectorOptions)
  | ({ kind: 'toggle' } & Field<boolean>)
  | ({ kind: 'text' | 'color'; placeholder?: string } & Field<string>)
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
  groups: Array<{ label: string; open?: boolean; fields: Array<PropertySpec & { key: string }> }>
  value?: Values
  onChange?: (key: string, value: PropertyValue, current: Values) => void
  onCommit?: (key: string, value: PropertyValue, current: Values) => void
}
export function inspector(
  options: InspectorOptions,
): HTMLDivElement & Writable<Values> & { setFilter(query: string): void }
export function consolePanel(options?: {
  label?: string
  limit?: number
  levels?: string[]
  clearLabel?: string
}): HTMLDivElement & { log(message: string, level?: string): void; clear(): void }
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
export function stateGraph(options: {
  label?: string
  nodes: Array<Point & { id: string; label: string }>
  edges?: Array<[string, string]>
  value?: string
  onChange?: (id: string) => void
  onMove?: (id: string, point: Point) => void
}): HTMLDivElement & ValueControl<string>
