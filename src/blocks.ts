import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { colors } from './engine'

// Local face coordinates give each bevel a second, inset glint. Use display
// colors directly here and in the matching 2D preview.
export function blocks(max: number, mirrored: boolean) {
  const material = new T.ShaderMaterial({
    uniforms: { mirror: { value: mirrored } },
    vertexShader: `
      varying vec3 P, N, tint;
      varying float depth;
      void main() {
        P = position;
        N = normalize(normal);
        tint = instanceColor;
        vec4 v = instanceMatrix * vec4(position,1.);
        depth = v.y;
        gl_Position = projectionMatrix * modelViewMatrix * v;
      }`,
    fragmentShader: `
      varying vec3 P, N, tint;
      varying float depth;
      uniform bool mirror;
      void main() {
        vec3 n=normalize(N);
        vec3 a=abs(n);
        vec2 uv = a.y>max(a.x,a.z) ? vec2(P.x,-P.z) : (a.x>a.z ? vec2(-P.z,P.y) : P.xy);
        float edge=max(abs(uv.x),abs(uv.y));
        float corner=length(max(abs(uv)-.35,0.));
        float d=max(edge-.35,corner);
        float top=max(n.y,0.);
        float front=max(n.z,0.);
        float side=max(n.x,0.);
        float k=.32+.38*front+.65*top+.14*side;
        vec3 col=tint*k;
        col*=.94+.28*uv.y+.13*uv.x;
        col+=tint*(.24*pow(abs(uv.y)*2.,3.)+.15*pow(abs(uv.x)*2.,4.));
        col=mix(col,vec3(1.),.22*top+.04*front);
        col+=.12*tint*smoothstep(.22,.25,uv.y-.23*uv.x);
        col+=.14*exp(-abs(d-.065)*110.)*(tint+vec3(.3));
        col+=.2*tint*smoothstep(.065,.115,d);
        vec3 r=reflect(normalize(vec3(-.44,-.38,-.88)),n);
        float bevel=1.-pow(max(a.x,max(a.y,a.z)),65.);
        float shine=.25+.68*pow(abs(r.y),4.)+.36*pow(max(0.,r.x),8.);
        col=mix(col,vec3(1.),bevel*shine);
        col+=.14*pow(max(0.,uv.y*2.),6.);
        col+=vec3(.07,.08,.14)*smoothstep(.0,.45,-uv.y);
        float alpha=mirror ? .21*pow(max(0.,1.-(depth+5.)/1.45),1.6) : 1.;
        gl_FragColor=vec4(col,alpha);
      }`,
    transparent: mirrored,
    depthWrite: !mirrored,
  })
  const geometry = new RoundedBoxGeometry(0.974, 0.974, 0.974, 2, 0.079)
  const mesh = new T.InstancedMesh(geometry, material, max)
  mesh.frustumCulled = false
  mesh.setColorAt(0, new T.Color())
  const matrix = new T.Matrix4()
  const palette = colors.map((color) => new T.Color(color).convertLinearToSRGB())
  function add(x: number, y: number, z: number, kind: number) {
    matrix.makeTranslation(x - 1, y - 4.5, z - 1)
    mesh.setMatrixAt(mesh.count, matrix)
    mesh.setColorAt(mesh.count++, palette[kind])
  }
  function update() {
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  mesh.count = 0
  return { mesh, add, update }
}
