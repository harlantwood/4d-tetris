import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { colors, layers } from './engine'
import fragmentShader from './shaders/block.frag?raw'
import vertexShader from './shaders/block.vert?raw'

export function blocks(max: number, mirrored: boolean) {
  const material = new T.ShaderMaterial({
    uniforms: { mirror: { value: mirrored } },
    vertexShader,
    fragmentShader,
    transparent: mirrored,
    depthWrite: !mirrored,
  })
  const geometry = new RoundedBoxGeometry(0.974, 0.974, 0.974, 2, 0.079)
  const mesh = new T.InstancedMesh(geometry, material, max)
  mesh.frustumCulled = false
  mesh.setColorAt(0, new T.Color())
  const matrix = new T.Matrix4()
  const display = (color: string) => new T.Color(color).convertLinearToSRGB()
  const palette = colors.map(display),
    heights = layers.map(display)
  function add(x: number, y: number, z: number, kind: number, byHeight = false) {
    matrix.makeTranslation(x - 1, y - 4.5, z - 1)
    mesh.setMatrixAt(mesh.count, matrix)
    mesh.setColorAt(mesh.count++, byHeight ? heights[y] : palette[kind])
  }
  function update() {
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  mesh.count = 0
  return { mesh, add, update }
}
