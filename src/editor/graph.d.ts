import type { Point } from './index.js'
import type { Child } from '../standard/index.js'
export interface GraphPort {
  id: string
  label?: string
  direction: 'in' | 'out'
  side?: 'left' | 'right' | 'top' | 'bottom'
  offset?: number
  color?: string
  type?: string
  disabled?: boolean
}
export interface GraphPosition extends Point {
  id: string
}
export interface GraphNode extends GraphPosition {
  label: string
  width?: number
  height?: number
  color?: string
  icon?: string
  locked?: boolean
  revision?: number | string
  content?: Child
  ports?: GraphPort[]
}
export interface GraphLink {
  from: string
  to: string
  fromPort: string
  toPort: string
}
export interface GraphEdge {
  id: string
  from: string
  to: string
  fromPort?: string
  toPort?: string
  selectable?: boolean
  dashed?: boolean
  arrow?: boolean
  label?: string
  color?: string
}
export interface GraphViewport extends Point {
  width: number
  height: number
  zoom: number
}
type Camera = Partial<Pick<GraphViewport, 'x' | 'y' | 'zoom'>>
export interface GraphData {
  nodes: GraphNode[]
  edges?: GraphEdge[]
}
export function graphConnection(opt?: { arrow?: boolean; interactive?: boolean }): SVGGElement & {
  setEndpoints(
    x: number,
    y: number,
    endX: number,
    endY: number,
    opt?: { bend?: number; offset?: number; vertical?: boolean; returning?: boolean; dashed?: boolean },
  ): void
}
export const transitionLink: typeof graphConnection
export function graphPort(opt: GraphPort & { onClick?: (e: MouseEvent) => void }): HTMLButtonElement
export function graphNode(
  opt: Omit<GraphNode, 'x' | 'y'> &
    Partial<Point> & { selected?: boolean; face?: HTMLElement; onClick?: (e: MouseEvent) => void },
): HTMLDivElement & {
  face: HTMLElement
  setPosition(x: number, y: number): void
  setSelected(next: boolean): void
}
type Geometry = GraphPosition & { width?: number; height?: number; locked?: boolean; color?: string }
export function graphSelection(opt?: { value?: string[] }): HTMLDivElement & {
  box(start: Point, end: Point, nodes: Iterable<Geometry>, base?: string[]): string[]
  hide(): void
  setSelection(ids: string[], mark?: (id: string, selected: boolean) => void): void
  getSelection(): string[]
  has(id: string): boolean
}
export function graphMinimap(opt?: {
  label?: string
  onNavigate?: (center: Point) => void
}): HTMLDivElement & {
  setGraph(nodes: Geometry[], viewport: GraphViewport): void
  setViewport(viewport: GraphViewport): void
  destroy(): void
}
interface CommonOptions {
  label?: string
  controls?: boolean
  minimap?: boolean
  multi?: boolean
  readOnly?: boolean
  height?: number
  onChange?: (id: string) => void
  onSelectionChange?: (ids: string[]) => void
  onMoveStart?: (id: string) => void
  onMoveEnd?: (changes: GraphPosition[]) => void
  onEdgeChange?: (id: string | null) => void
  onConnect?: (edge: GraphLink) => void
  canConnect?: (edge: GraphLink) => boolean
  onDisconnect?: (id: string) => void
  onConnectionChange?: (active: boolean, id: string | null) => void
  onViewportChange?: (view: GraphViewport) => void
}
export interface GraphOptions extends CommonOptions, GraphData {
  viewport?: Camera
  fitOnResize?: boolean
  autoSide?: boolean
  selected?: string[]
  selection?: ReturnType<typeof graphSelection>
  renderNode?: (node: GraphNode) => HTMLElement
  constrain?: (id: string, next: Point) => Point
  onResize?: (width: number, height: number) => void
}
export interface GraphView extends HTMLDivElement {
  getViewport(): GraphViewport
  setViewport(next: Camera): void
  fit(): void
  zoomBy(factor: number, x?: number, y?: number): void
  toWorld(x: number, y: number, rect?: DOMRect): Point
  measure(): void
  getNode(id: string): ReturnType<typeof graphNode> | undefined
  getEdge(id: string): ReturnType<typeof graphConnection> | undefined
  getPosition(id: string): Point | undefined
  getSelection(): string[]
  setSelection(ids: string[]): void
  getEdgeSelection(): string | null
  selectEdge(id: string | null): void
  beginConnection(id?: string, portId?: string): void
  cancel(): void
  isConnecting(): boolean
  isDragging(): boolean
  destroy(): void
}
export interface GraphCanvas extends GraphView {
  setGraph(data: GraphData): void
}
export function graphCanvas(opt?: GraphOptions): GraphCanvas
export interface StateData {
  nodes: Array<
    GraphPosition & {
      label: string
      size?: { width: number; height: number }
      detail?: string
      color?: string
      icon?: string
    }
  >
  edges?: Array<[string, string] | GraphEdge>
  entry?: { id: string; label: string; to: string }
  extent?: number
}
export function stateGraph(
  opt: StateData &
    CommonOptions & {
      value?: string
      onMove?: (id: string, point: Point) => void
      onStart?: () => void
    },
): GraphView & {
  setData(next: StateData): void
  getStatePosition(id: string): Point | undefined
  setValue(id: string): void
  getValue(): string | undefined
  setProgress(fraction: number): void
  showTransition(id: string | null, duration?: number): void
}
export type FlowOptions = Omit<GraphOptions, 'onConnect' | 'onDisconnect'> & {
  onEdgesChange?: (edges: GraphEdge[]) => void
}
export function blendTree(opt: FlowOptions): GraphCanvas & { getEdges(): GraphEdge[] }
export const behaviorTree: typeof blendTree
export const shaderGraph: typeof blendTree
