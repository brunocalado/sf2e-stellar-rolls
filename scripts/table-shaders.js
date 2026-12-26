/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float clouds(vec3 p) { return noise(p) * .55 + noise(p * 2.1) * .28 + noise(p * 4.3) * .17; }`;

/** The mood of the whole room: uGood and uBad flash gold and red after a critical. */
const ROOM_UNIFORMS = "uniform float uTime, uIn, uGood, uBad;";

export const planeVertex = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

export const screenVertex = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export const roomFragment = `
precision highp float;
varying vec2 vUv;
uniform float uAspect;
${ROOM_UNIFORMS}${NOISE}
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  vec3 c = mix(vec3(.004, .012, .018), vec3(.015, .10, .115), smoothstep(.75, .0, length(p * vec2(.55, 1.) - vec2(0., -.22))));
  vec3 haze = mix(mix(vec3(.02, .22, .22), vec3(.32, .22, .05), uGood), vec3(.32, .02, .03), uBad);
  c += haze * smoothstep(.55, .0, abs(p.y + .12)) * .32 * clouds(vec3(p * 3., uTime * .12));
  gl_FragColor = vec4(c * uIn, 1.);
}`;

/**
 * The map lies down and turns into lines of light. At uIn 0 it is the untouched picture, so the
 * table grows out of the screen the player was looking at.
 * @param {number} pads  How many characters stand on the table
 */
export const mapFragment = pads => `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform vec2 uFit, uPads[${pads}];
uniform float uPadOn[${pads}], uAspect, uDim;
${ROOM_UNIFORMS}
vec3 mapAt(vec2 u) { return texture2D(uMap, .5 + (u - .5) * uFit).rgb; }
float light(vec2 u) { return dot(mapAt(u), vec3(.33)); }
void main() {
  vec2 e = vec2(.0016, .0024);
  vec3 map = mapAt(vUv);
  float edges = abs(light(vUv + vec2(e.x, 0.)) - light(vUv - vec2(e.x, 0.))) + abs(light(vUv + vec2(0., e.y)) - light(vUv - vec2(0., e.y)));
  vec2 q = (vUv - .5) * vec2(uAspect, 1.);
  vec3 tint = mix(mix(vec3(.12, .95, .86), vec3(1., .80, .36), uGood), vec3(1., .18, .2), uBad);
  float sweep = exp(-pow((length(q) - fract(uTime * .16) * 1.5) * 9., 2.));
  vec3 c = map * .16 + tint * (edges * 1.5 + dot(map, vec3(.05))) + tint * sweep * (.10 + edges * 1.8);
  for (int i = 0; i < ${pads}; i++) {
    vec2 o = (vUv - uPads[i]) * vec2(uAspect, 1.);
    float d = length(o) * 22., a = atan(o.y, o.x) + uTime * .7 * (mod(float(i), 2.) * 2. - 1.);
    c += tint * uPadOn[i] * (exp(-pow((d - 2.) * 9., 2.)) * .75 + exp(-pow((d - 2.5) * 12., 2.)) * step(.0, sin(a * 6.)) * .8 + exp(-d * d * .5) * .16);
  }
  float border = smoothstep(.0, .05, vUv.x) * smoothstep(1., .95, vUv.x) * smoothstep(0., .05, vUv.y) * smoothstep(1., .95, vUv.y);
  c *= mix(1., border, uIn) * (1. - uDim * .72);
  gl_FragColor = vec4(mix(map, c, smoothstep(.1, .8, uIn)), 1.);
}`;

/** A portrait as a hologram. A success makes it solid, a critical failure eats it away. */
export const portraitFragment = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPortrait;
uniform vec3 uColor;
uniform float uTime, uSeed, uOn, uHot, uSolid, uFail, uBroken, uGlitch;
${NOISE}
void main() {
  float band = floor(vUv.y * 26. + uSeed * 9.), tick = floor(uTime * 9.);
  float jump = (hash(vec2(band, tick + uSeed)) - .5) * step(.62, hash(vec2(band + 4., tick))) * uGlitch;
  vec3 picture = .8 * texture2D(uPortrait, vUv + vec2(jump * .3 + sin(vUv.y * 60. + uTime * 5.) * .0016, 0.)).rgb;
  vec3 hologram = uColor * (pow(dot(picture, vec3(.3, .59, .11)), .8) * 1.05 + .06) + picture * .22;
  vec3 c = mix(hologram, picture * 1.04, uSolid * .92);
  c *= mix(.72 + .28 * sin(vUv.y * 330. - uTime * 7.), 1., uSolid * .85);
  c += uColor * exp(-pow((vUv.y - fract(uTime * .22 + uSeed)) * 24., 2.)) * .30;

  float grain = noise(vec3(vUv * vec2(16., 22.), uSeed * 7.)) * .72 + hash(floor(vUv * vec2(90., 126.))) * .28;
  float cut = max((1. - uOn) * 1.25 + (vUv.y - .5) * .35 * (1. - uOn), uBroken * .8);
  float alpha = smoothstep(cut - .02, cut + .05, grain + .02);
  c += uColor * smoothstep(.10, .0, abs(grain - cut)) * step(.02, cut) * alpha * 1.5;
  c *= 1. - uFail * .42 * (.8 + .2 * sin(uTime * 7.));

  vec2 q = abs(vUv - .5);
  float soft = smoothstep(.5, .44, q.x) * smoothstep(.5, .45, q.y);
  vec2 corner = step(vec2(.43, .455), q);
  float bracket = corner.x * corner.y * max(step(.488, q.x), step(.4915, q.y));
  float a = alpha * soft * mix(.9, 1., uSolid) * mix(smoothstep(.0, .16, vUv.y), 1., uSolid);
  c += uColor * bracket * 1.5;
  a = max(a, bracket * uOn);
  if (a < .004) discard;
  gl_FragColor = vec4(min(c, vec3(1.05)), a);
}`;

export const dieVertex = `
attribute vec3 corner;
varying vec3 vCorner, vNormal3, vView;
varying vec2 vUv;
void main() {
  vCorner = corner;
  vUv = uv;
  vNormal3 = normalize(normalMatrix * normal);
  vec4 q = modelViewMatrix * vec4(position, 1.);
  vView = q.xyz;
  gl_Position = projectionMatrix * q;
}`;

export const dieFragment = `
precision highp float;
varying vec3 vCorner, vNormal3, vView;
varying vec2 vUv;
uniform sampler2D uNumbers;
uniform vec3 uColor;
uniform float uHot, uShow, uPick;
void main() {
  vec3 n = normalize(vNormal3), v = normalize(-vView), sun = normalize(vec3(-.45, .75, .55));
  float rim = pow(1. - max(dot(n, v), 0.), 2.2), e = min(min(vCorner.x, vCorner.y), vCorner.z);
  vec3 c = mix(vec3(0., .07, .08), vec3(.04, .38, .38), max(dot(n, sun), 0.) * .85 + .08);
  c += pow(max(dot(n, normalize(v + sun)), 0.), 26.) * .55 + uColor * rim * .55;
  c = mix(c, uColor * (1. + uHot * .7), smoothstep(.045, .018, e)) + uColor * exp(-e * 17.) * (.22 + uHot * .35);
  // Once the die has landed, only the number that counts stays bright.
  float front = mix(1., mix(.22, 1., smoothstep(.86, .94, dot(n, v))), uPick);
  gl_FragColor = vec4(mix(min(c, vec3(1.)), vec3(1.), texture2D(uNumbers, vUv).r * uShow * front), 1.);
}`;

export const sparkVertex = `
attribute vec3 velocity, tone, life;
uniform float uTime, uPixel;
varying vec3 vTone;
varying float vAlpha;
void main() {
  float age = uTime - life.x, t = age / life.y;
  vTone = tone;
  vAlpha = t < 0. || t > 1. ? 0. : (1. - t) * (1. - t) * smoothstep(0., .10, t);
  vec3 p = position + velocity * (1. - exp(-age * 2.4)) / 2.4 + vec3(0., -life.z * age * age, 0.);
  gl_Position = vAlpha > 0. ? projectionMatrix * modelViewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.);
  gl_PointSize = uPixel * (1.5 + 3. * fract(life.x * 77. + tone.g * 9. + velocity.x * .13));
}`;

export const sparkFragment = `
precision highp float;
varying vec3 vTone;
varying float vAlpha;
void main() { gl_FragColor = vec4(vTone * 1.4, vAlpha * smoothstep(1., .1, length(gl_PointCoord - .5) * 2.)); }`;

export const ringFragment = `
precision highp float;
varying vec2 vUv;
uniform float uGrow;
uniform vec3 uColor;
void main() {
  float r = length(vUv - .5) * 2., w = .02 + .10 * uGrow;
  float g = exp(-pow((r - uGrow * .9) / w, 2.)) + .25 * exp(-pow((r - uGrow * .7) / (w * .6), 2.));
  gl_FragColor = vec4(uColor, g * .6 * pow(1. - uGrow, 1.4) * smoothstep(0., .18, uGrow) * smoothstep(1., .92, r));
}`;

/** The light that draws a hologram, and with uPillar 1 the column that marks a critical success. */
export const beamFragment = `
precision highp float;
varying vec2 vUv;
uniform float uTime, uPower, uPillar;
uniform vec3 uColor;
${NOISE}
void main() {
  float x = abs(vUv.x - .5) * 2., s = noise(vec3(vUv.x * 22., vUv.y * 2.5 - uTime * 1.4, uTime * .3));
  float cone = pow(1. - x, 1.6) * (1. - vUv.y) * .40 * (.55 + s * .8);
  float pillar = (exp(-x * x * 16.) * 1.3 + exp(-x * x * 3.) * .5) * (.65 + s * .6) * smoothstep(1., .6, vUv.y);
  gl_FragColor = vec4(uColor, mix(cone, pillar, uPillar) * uPower);
}`;
