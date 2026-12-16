import type { Base, Writable, ValueControl } from '../standard/index.js'
export function slide(
  options?: Base & {
    icon?: string
    tone?: 'danger'
    done?: string
    onConfirm?: (button: HTMLButtonElement) => void
  },
): HTMLButtonElement
export function lensTabs<T = string>(options: {
  label: string
  items: Array<{ label: string; value: T; icon?: string }>
  value?: T
  onChange?: (value: T, button: HTMLButtonElement) => void
}): HTMLDivElement & ValueControl<T>
export function meter(options: {
  label: string
  icon?: string
  value?: number
  max?: number
}): HTMLDivElement & Writable<number>
export function ability(options: {
  label: string
  icon?: string
  cooldown?: number
  onUse?: (button: HTMLButtonElement) => void
}): HTMLButtonElement & { reset(): void }
export function joystick(options?: {
  label?: string
  deadZone?: number
  onChange?: (axes: [number, number]) => void
}): HTMLDivElement & Writable<[number, number]>
