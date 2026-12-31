import { execFileSync } from 'node:child_process'
import wabt from 'wabt'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Rust also distributes wasm-ld, even on Macs without Homebrew's lld.
if (
  !process.env.BLOOD_WASM_LD &&
  !process.env.PATH.split(':').some((dir) => existsSync(join(dir, 'wasm-ld')))
) {
  const rust = (...args) => execFileSync('rustc', args, { encoding: 'utf8' }).trim()
  try {
    const host = rust('-vV').match(/^host: (.+)$/m)[1]
    const linker = join(rust('--print', 'sysroot'), 'lib/rustlib', host, 'bin/gcc-ld/wasm-ld')
    if (existsSync(linker)) process.env.BLOOD_WASM_LD = linker
  } catch {
    // Let Blood report how to install the missing linker.
  }
}
mkdirSync('tmp', { recursive: true })
execFileSync(
  'blood',
  [
    'build',
    'phase',
    '--target',
    'wasm32-unknown-unknown',
    '--emit',
    'cdylib',
    '--opt',
    's',
    '-o',
    'tmp/phase.wasm',
  ],
  { stdio: 'inherit' },
)

// Blood ships a native frontend. Publish its program as WebAssembly text so
// the browser can assemble the final module without a native compiler.
const toolkit = await wabt()
const program = toolkit.readWasm(new Uint8Array(readFileSync('tmp/phase.wasm')), {
  readDebugNames: false,
})
const wat = program.toText({ foldExprs: false, inlineExport: false })
writeFileSync(
  'tmp/phase.wat',
  wat
    .split('\n')
    .map((line) => line.trim())
    .join('\n'),
)
program.destroy()
