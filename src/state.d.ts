export interface Readable<T> {
  get(): T
  subscribe(
    callback: (value: T, previous: T) => void,
    options?: { immediate?: boolean; signal?: AbortSignal },
  ): () => void
}
export interface Signal<T> extends Readable<T> {
  set(value: T): void
}
export function signal<T>(value: T): Signal<T>
export function computed<T extends readonly unknown[], R>(
  sources: readonly [...{ [K in keyof T]: Readable<T[K]> }],
  project: (...values: T) => R,
): Readable<R>
export function batch<T>(write: () => T): T
export function createScope(): {
  readonly signal: AbortSignal
  own<T extends (() => void) | { destroy(): void }>(resource: T): T
  destroy(): void
}
