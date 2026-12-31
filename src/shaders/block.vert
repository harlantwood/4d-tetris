varying vec3 P, N, tint;
varying float depth;
void main() {
  P = position;
  N = normalize(normal);
  tint = instanceColor;
  vec4 v = instanceMatrix * vec4(position,1.);
  depth = v.y;
  gl_Position = projectionMatrix * modelViewMatrix * v;
}
