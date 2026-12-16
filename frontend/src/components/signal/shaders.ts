/**
 * GLSL for the SignalField (ambient background) and the hero carrier ribbon.
 * Written against three.js ShaderMaterial (GLSL1 syntax; three upgrades it on WebGL2).
 */

export const fullscreenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const fieldFragment = (octaves: number, ribbons: number) => /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec2 uRes;
uniform float uScroll;
uniform float uIntensity;
uniform float uSeed;
varying vec2 vUv;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < ${octaves}; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y - 0.5);
  float t = uTime * 0.035;
  p.y -= uScroll * 0.06;

  // Atmosphere: obsidian base, cool key light, faint amber counter-light.
  vec3 col = vec3(0.035, 0.039, 0.051);
  float key = smoothstep(1.25, 0.0, length(p - vec2(0.35 * aspect, 0.42)));
  col += vec3(0.075, 0.08, 0.095) * key;
  float counter = smoothstep(0.95, 0.0, length(p - vec2(-0.55 * aspect, -0.5 + sin(t * 0.7) * 0.05)));
  col += vec3(0.913, 0.651, 0.294) * 0.03 * counter;

  // Liquid metallic ribbons: domain-warped carriers shaded as thin tubes.
  float warp = fbm(p * 1.25 + vec2(t, -t * 0.6) + uSeed * 0.013);
  for (int i = 0; i < ${ribbons}; i++) {
    float fi = float(i);
    float freq = 1.1 + fi * 0.42;
    float phase = t * (1.6 + fi * 0.5) + fi * 1.7 + uSeed * 0.0021;
    float y0 = -0.24 + fi * 0.11 + (warp - 0.5) * 0.38;
    float wave = sin(p.x * freq + phase) * 0.12 + sin(p.x * freq * 2.3 - t * 1.3 + fi) * 0.03;
    float dwave = cos(p.x * freq + phase) * 0.12 * freq;
    float dy = p.y - (y0 + wave);
    float width = 0.01 + 0.028 * (0.5 + 0.5 * sin(p.x * 0.8 + t + fi * 2.0));
    float band = smoothstep(width, 0.0, abs(dy));
    float s = clamp(dy / width, -1.0, 1.0);
    vec3 n = normalize(vec3(-dwave * 0.35, s, sqrt(max(0.0, 1.0 - s * s))));
    vec3 l = normalize(vec3(-0.4, 0.6, 0.7));
    float diff = max(dot(n, l), 0.0);
    float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 22.0);
    vec3 metal = mix(vec3(0.27, 0.29, 0.33), vec3(0.72, 0.745, 0.78), diff) + spec * vec3(0.95, 0.93, 0.9);
    metal += spec * vec3(0.913, 0.651, 0.294) * 0.35 * step(${ribbons}.0 - 1.5, fi);
    float edge = smoothstep(1.05 * aspect, 0.15, abs(p.x));
    col = mix(col, metal * 0.5, band * 0.5 * edge * uIntensity);
  }

  // Vignette + fine animated grain.
  float vig = smoothstep(1.4, 0.2, length(p * vec2(0.85, 1.15)));
  col *= mix(0.5, 1.0, vig);
  col += (hash(vUv * uRes + fract(uTime * 0.37) * 100.0) - 0.5) * 0.03;
  gl_FragColor = vec4(col, 1.0);
}`;

export const ribbonVertex = /* glsl */ `
uniform float uTime;
uniform float uLength;
uniform float uWidth;
uniform float uAmp;
uniform float uFreqA;
uniform float uFreqB;
uniform float uTwist;
uniform float uPhase;
uniform vec2 uPointer;
uniform float uEnergy;
varying vec3 vNormal;
varying vec3 vView;
varying float vEdge;
varying float vAlong;

vec3 centerline(float x) {
  float t = uTime * 0.22;
  float near = exp(-pow((x / uLength - uPointer.x * 0.5) * 3.0, 2.0)) * uEnergy;
  float a = uAmp * (1.0 + near * 0.8);
  float y = sin(x * uFreqA + t + uPhase) * a + sin(x * uFreqB - t * 0.7 + uPhase * 1.3) * a * 0.35 + uPointer.y * near * 0.25;
  float z = cos(x * uFreqA * 0.5 + t * 0.6 + uPhase) * a * 0.8;
  return vec3(x, y, z);
}

void main() {
  float x = (uv.x - 0.5) * uLength;
  float v = uv.y - 0.5;
  vec3 c = centerline(x);
  vec3 tangent = normalize(centerline(x + 0.01) - c);
  float theta = x * uTwist + uTime * 0.18 + uPhase;
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 side = normalize(cross(tangent, up));
  vec3 across = normalize(cos(theta) * up + sin(theta) * side);
  float taper = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.82, uv.x);
  vec3 pos = c + across * v * uWidth * taper;
  vec3 n = normalize(cross(tangent, across));
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vNormal = normalize(normalMatrix * n);
  vView = normalize(-mv.xyz);
  vEdge = abs(v) * 2.0;
  vAlong = uv.x;
  gl_Position = projectionMatrix * mv;
}`;

export const ribbonFragment = /* glsl */ `
precision highp float;
uniform float uOpacity;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vView;
varying float vEdge;
varying float vAlong;

void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vView);
  float fres = pow(1.0 - abs(dot(n, v)), 2.2);
  vec3 r = reflect(-v, n);
  // Studio environment: soft horizon bands give liquid-metal reflections.
  float band = 0.5 + 0.5 * sin(r.y * 9.0 + r.x * 3.0 + uTime * 0.15);
  float sky = smoothstep(-0.2, 0.9, r.y);
  vec3 env = mix(vec3(0.06, 0.065, 0.08), vec3(0.73, 0.75, 0.78), sky * 0.75);
  env += pow(band, 14.0) * vec3(0.94, 0.93, 0.91) * 0.9;
  env += pow(max(r.x, 0.0), 10.0) * vec3(0.913, 0.651, 0.294) * 0.9;
  vec3 col = env * (0.45 + 0.55 * fres) + fres * vec3(0.72, 0.745, 0.78) * 0.35;
  float alpha = uOpacity * smoothstep(1.0, 0.82, vEdge) * smoothstep(0.0, 0.1, vAlong) * smoothstep(1.0, 0.9, vAlong);
  gl_FragColor = vec4(col, alpha);
}`;
