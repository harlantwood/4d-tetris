import { compile } from 'watr'
import watUrl from '../tmp/phase.wat?url'
type Engine = WebAssembly.Exports & {
  __wasm_call_ctors(): void
  blood_alloc(bytes: number, alignment: number): number
  memory: WebAssembly.Memory
  phase_reset(ptr: number, length: number, seed: number): void
  phase_preview(kind: number, i: number): number
  phase_step(ptr: number, length: number, action: number): number
}

export type Point = { x: number; y: number; z: number; w: number }
export const colors = [
  '#000000',
  '#00e5ff',
  '#ff8525',
  '#8843ff',
  '#ff328b',
  '#316bff',
  '#13efab',
  '#ffce32',
  '#e7ecff',
]

// The pit view colors settled cubes by height, floor first, as Blockout did.
export const layers = [
  '#ff3b4e',
  '#ff8a2b',
  '#ffd23a',
  '#4fdc5b',
  '#35d6f2',
  '#3f78ff',
  '#8f55ff',
  '#e04ff0',
  '#ff8fc0',
  '#e7ecff',
]

export async function loadGame() {
  const wat = await fetch(watUrl).then((response) => response.text())
  const module = await WebAssembly.compile(new Uint8Array(compile(wat)))
  const engine = (await WebAssembly.instantiate(module)).exports as Engine
  engine.__wasm_call_ctors()
  const length = 294
  const ptr = engine.blood_alloc(length * 4, 16)
  if (!ptr) throw Error('Could not allocate board')
  const s = new Int32Array(engine.memory.buffer, ptr, length)
  return {
    preview: engine.phase_preview,
    board: s.subarray(0, 270),
    get active(): Point[] {
      return Array.from({ length: s[293] }, (_, i) => {
        const j = 270 + i * 4
        return { x: s[j], y: s[j + 1], z: s[j + 2], w: s[j + 3] }
      })
    },
    get kind() {
      return s[286]
    },
    get next() {
      return s[287]
    },
    get score() {
      return s[288]
    },
    get planes() {
      return s[289]
    },
    get level() {
      return 1 + Math.floor(s[289] / 3)
    },
    get over() {
      return !!s[290]
    },
    get distance() {
      return s[291]
    },
    reset() {
      engine.phase_reset(ptr, length, crypto.getRandomValues(new Uint16Array(1))[0])
    },
    step(action: number) {
      return engine.phase_step(ptr, length, action)
    },
  }
}
export type Game = Awaited<ReturnType<typeof loadGame>>
