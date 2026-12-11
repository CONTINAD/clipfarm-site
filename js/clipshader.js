// GLSL for the clip screens in the tunnel: a 4x4 atlas of real clips (see CREDITS.md).
export const clipVert = /* glsl */`
attribute float aSeed;
uniform float uFogNear;
uniform float uFogFar;
varying vec2 vUv;
varying float vSeed;
varying float vFog;
varying float vFacing;
void main(){
  vUv = uv;
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vFog = pow(smoothstep(uFogNear, uFogFar, -mv.z), 1.5);
  vec3 n = normalize(mat3(modelViewMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));
  vFacing = clamp(dot(n, normalize(-mv.xyz)), 0.0, 1.0);
  gl_Position = projectionMatrix * mv;
}`;

export const clipFrag = /* glsl */`
precision highp float;
uniform sampler2D uAtlas;
uniform vec3 uFog;
varying vec2 vUv;
varying float vSeed;
varying float vFog;
varying float vFacing;
float h1(float n){ return fract(sin(n) * 43758.5453); }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 P = (vUv - 0.5) * vec2(0.82, 1.5);
  float edge = sdBox(P, vec2(0.41, 0.75), 0.085);
  if (edge > 0.0) discard;
  float tile = floor(vSeed);
  vec2 cell = vec2(mod(tile, 4.0), floor(tile / 4.0));
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 st = (cell + mix(vec2(0.015), vec2(0.985), uv)) / 4.0;
  vec3 col = texture2D(uAtlas, vec2(st.x, 1.0 - st.y)).rgb;
  // near screens: punchier, like a lit phone; far ones settle into the fog
  col = mix(col, clamp((col - 0.5) * 1.14 + 0.52, 0.0, 1.0), 1.0 - vFog);
  col += 0.05 * smoothstep(0.3, 0.0, abs(vUv.x + vUv.y * 0.6 - 0.9));
  col *= 0.88 + 0.12 * vFacing;
  col = mix(col, uFog, vFog);
  gl_FragColor = vec4(col, 1.0);
}`;
