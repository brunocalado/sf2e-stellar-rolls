/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DynamicDrawUsage, EffectComposer, Float32BufferAttribute,
  HalfFloatType, IcosahedronGeometry, LinearSRGBColorSpace, Matrix4, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry,
  Points, Quaternion, RenderPass, Scene, ShaderMaterial, UnrealBloomPass, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget
} from "./lib/three.min.js";
import { PORTRAIT_RATIO } from "./constants.js";
import * as shaders from "./table-shaders.js";

/** Everything is laid out on a stage of this size, in the middle of the window. */
const WIDTH = 1600;
const HEIGHT = 900;

const LIGHT = new Vector3(0.2, 0.95, 0.86);
const FRONT = new Vector3(0, 0, 1);
const DEGREE_COLORS = [new Vector3(1, 0.16, 0.2), new Vector3(0.5, 0.58, 0.7), new Vector3(0.35, 1, 0.66), new Vector3(1, 0.78, 0.3)];
const SPARKS = 2400;

const clamp = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
const slowDown = x => 1 - (1 - clamp(x)) ** 3;
const either = () => Math.random() - 0.5;

function texture(source) {
  const map = new CanvasTexture(source);
  map.colorSpace = NoColorSpace;
  map.anisotropy = 4;
  return map;
}

/** A d20 whose opposite faces add up to 21, and the turn that brings each number to the front. */
function buildDie() {
  const sheet = document.createElement("canvas");
  sheet.width = 1280;
  sheet.height = 1024;
  const context = sheet.getContext("2d");
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "700 96px 'Chakra Petch', sans-serif";
  for (let n = 1; n <= 20; n++) {
    const x = ((n - 1) % 5) * 256 + 128;
    const y = Math.floor((n - 1) / 5) * 256 + 128;
    context.fillText(n, x, y + 6);
    if (n === 6 || n === 9) context.fillRect(x - 24, y + 50, 48, 8);
  }

  const geometry = new IcosahedronGeometry(1, 0);
  const positions = geometry.attributes.position;
  const triangles = Array.from({ length: 20 }, (_, i) => [0, 1, 2].map(k => new Vector3().fromBufferAttribute(positions, i * 3 + k)));
  const normals = triangles.map(([a, b, c]) => a.clone().add(b).add(c).normalize());
  const numbers = Array(20).fill(0);
  const order = [20, 8, 14, 2, 17, 5, 11, 3, 12, 15];
  for (let i = 0; i < 20; i++) {
    if (numbers[i]) continue;
    numbers[i] = order.shift();
    numbers[normals.findIndex(n => n.dot(normals[i]) < -0.99)] = 21 - numbers[i];
  }

  const uv = [];
  const corner = [];
  const normal = [];
  const turns = [];
  triangles.forEach((triangle, i) => {
    const front = normals[i];
    const centre = triangle[0].clone().add(triangle[1]).add(triangle[2]).divideScalar(3);
    const up = triangle[0].clone().sub(centre).normalize();
    const right = up.clone().cross(front).normalize();
    const cell = numbers[i] - 1;
    triangle.forEach((point, j) => {
      const d = point.clone().sub(centre);
      uv.push(((cell % 5) + 0.5 + d.dot(right) * 0.72) / 5, 1 - (Math.floor(cell / 5) + 0.5 - d.dot(up) * 0.72) / 4);
      corner.push(+(j === 0), +(j === 1), +(j === 2));
      normal.push(front.x, front.y, front.z);
    });
    turns[numbers[i]] = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, front)).invert();
  });
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("corner", new Float32BufferAttribute(corner, 3));
  return { geometry, turns, numbers: texture(sheet) };
}

/**
 * The 3D part of the table: the map lying down, one hologram and one d20 per character. It knows
 * nothing about Foundry, and nothing about a result beyond what it is told to show.
 */
export class TableScene {
  #renderer;
  #composer;
  #bloom;
  #scene = new Scene();
  #room = new Scene();
  #roomTarget = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  #camera = new PerspectiveCamera(50, 1, 1, 60000);
  #plane = new PlaneGeometry(1, 1);
  #die;
  #floor;
  #sparks;
  #nextSpark = 0;
  #rings = [];
  #glow;
  #cards;
  #textures = [];

  #calm;
  #onLand;
  #uniforms = {
    uTime: { value: 0 }, uIn: { value: 0 }, uGood: { value: 0 }, uBad: { value: 0 }, uAspect: { value: 1 }, uDim: { value: 0 },
    uFit: { value: new Vector2(1, 1) }, uMap: { value: null }
  };

  #time = 0;
  #last = null;
  #frame = 0;
  #closing = null;
  #closed = null;
  /** The character whose check is being prepared here, and where on the stage its die waits. */
  #lead = null;
  /** 0 while someone prepares a check and the holograms make room for it, 1 when they stand large. */
  #spread;
  #good = 0;
  #bad = 0;
  #shake = 0;
  #view = { width: WIDTH, height: HEIGHT, scale: 1 };
  #quality = 1;
  #pace = { seconds: 0, frames: 0, slow: 0 };

  /**
   * @param {object} options
   * @param {HTMLCanvasElement} options.canvas
   * @param {HTMLCanvasElement} options.map
   * @param {{portrait: HTMLCanvasElement, label: HTMLElement}[]} options.cards
   * @param {boolean} options.calm        No travel, no particles, no shaking
   * @param {boolean} options.preparing   A check opens as soon as the table is ready
   * @param {(index: number) => void} options.onLand
   * @throws When the browser has no graphics card to draw with
   */
  constructor({ canvas, map, cards, calm, preparing, onLand }) {
    // Without a graphics card this would run at one or two frames per second.
    this.#renderer = new WebGLRenderer({ canvas, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
    this.#renderer.outputColorSpace = LinearSRGBColorSpace;
    this.#calm = calm;
    this.#onLand = onLand;
    this.#spread = preparing ? 0 : 1;
    this.#composer = new EffectComposer(this.#renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }));
    this.#composer.addPass(new RenderPass(this.#scene, this.#camera));
    this.#bloom = new UnrealBloomPass(new Vector2(4, 4), 0, 0.5, 0.88);
    this.#composer.addPass(this.#bloom);

    this.#uniforms.uMap.value = this.#texture(map);
    this.#die = buildDie();
    this.#textures.push(this.#die.numbers);
    this.#buildRoom(cards.length);
    this.#buildEffects();
    this.#cards = cards.map((card, index) => this.#buildCard(card, index));
    this.resize();
    this.#frame = requestAnimationFrame(this.#tick);
  }

  /* ---------------------------------------- */
  /*  What the table is told                  */
  /* ---------------------------------------- */

  /** @param {{x: number, y: number}} point  Where the die waits, in window pixels */
  prepare(index, point) {
    const { scale } = this.#view;
    this.#lead = { index, x: (point.x - window.innerWidth / 2) / scale, y: (window.innerHeight / 2 - point.y) / scale };
    this.#cards[index].leading = true;
  }

  release() {
    this.#lead = null;
  }

  /**
   * @param {number} index
   * @param {object} result
   * @param {number|null} result.face    Null leaves the die blank
   * @param {number|null} result.degree  0 to 3, or null when it isn't known or isn't to be told
   * @param {boolean} [instant]
   */
  roll(index, { face, degree }, instant = false) {
    const duration = instant ? 0 : this.#calm ? 0.35 : 1.55;
    this.#cards[index].roll = { face, degree, start: this.#time, duration, landed: null, instant };
  }

  reset(index) {
    this.#cards[index].roll = null;
  }

  /** @returns {Promise<void>} Resolves when the map is back where it came from */
  close() {
    this.#closing ??= this.#time;
    return new Promise(resolve => { this.#closed = resolve; });
  }

  destroy() {
    cancelAnimationFrame(this.#frame);
    for (const scene of [this.#scene, this.#room]) {
      scene.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
    }
    for (const map of this.#textures) map.dispose();
    this.#roomTarget.dispose();
    for (const pass of this.#composer.passes) pass.dispose();
    this.#composer.dispose();
    this.#renderer.dispose();
    // A browser keeps few contexts, and drops the oldest one when it runs out: Foundry's own.
    this.#renderer.forceContextLoss();
    this.#closed?.();
  }

  resize() {
    const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
    const width = window.innerWidth / scale;
    const height = window.innerHeight / scale;
    this.#view = { width, height, scale };

    const ratio = Math.min(window.devicePixelRatio, 1.5) * this.#quality;
    this.#renderer.setPixelRatio(ratio);
    this.#renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.#composer.setPixelRatio(ratio);
    this.#composer.setSize(window.innerWidth, window.innerHeight);
    // The room is a soft haze: half the size looks the same and costs a quarter.
    this.#roomTarget.setSize(Math.ceil(window.innerWidth * ratio / 2), Math.ceil(window.innerHeight * ratio / 2));
    this.#sparks.material.uniforms.uPixel.value = ratio * scale * 1.3;

    const distance = height * 1.2;
    this.#camera.aspect = width / height;
    this.#camera.fov = 2 * Math.atan(height / 2 / distance) * 180 / Math.PI;
    this.#camera.far = distance * 12;
    this.#camera.position.z = distance;
    this.#camera.updateProjectionMatrix();

    const { image } = this.#uniforms.uMap.value;
    const crop = (width / height) / (image.width / image.height);
    this.#uniforms.uFit.value.set(Math.min(1, crop), Math.min(1, 1 / crop));
    this.#uniforms.uAspect.value = width / height;
    this.#layOut();
  }

  /* ---------------------------------------- */
  /*  Building                                */
  /* ---------------------------------------- */

  #texture(source) {
    const map = texture(source);
    this.#textures.push(map);
    return map;
  }

  #light(fragmentShader, uniforms, order) {
    const mesh = new Mesh(this.#plane, new ShaderMaterial({
      vertexShader: shaders.planeVertex, fragmentShader, uniforms,
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending
    }));
    mesh.renderOrder = order;
    this.#scene.add(mesh);
    return mesh;
  }

  #beam(pillar, order) {
    return this.#light(shaders.beamFragment, {
      uTime: this.#uniforms.uTime, uPower: { value: 0 }, uPillar: { value: pillar }, uColor: { value: LIGHT.clone() }
    }, order);
  }

  #buildRoom(count) {
    const whole = new PlaneGeometry(2, 2);
    const cover = (fragmentShader, uniforms) => {
      const mesh = new Mesh(whole, new ShaderMaterial({
        vertexShader: shaders.screenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false
      }));
      mesh.frustumCulled = false;
      return mesh;
    };
    this.#room.add(cover(shaders.roomFragment, this.#uniforms));
    const back = cover("varying vec2 vUv; uniform sampler2D uRoom; void main() { gl_FragColor = vec4(texture2D(uRoom, vUv).rgb, 1.); }",
      { uRoom: { value: this.#roomTarget.texture } });
    back.renderOrder = -10;

    this.#floor = new Mesh(this.#plane, new ShaderMaterial({
      vertexShader: shaders.planeVertex,
      fragmentShader: shaders.mapFragment(count),
      uniforms: {
        ...this.#uniforms,
        uPads: { value: Array.from({ length: count }, () => new Vector2(9, 9)) },
        uPadOn: { value: Array(count).fill(0) }
      },
      depthWrite: false
    }));
    this.#floor.renderOrder = -5;
    this.#scene.add(back, this.#floor);
    this.#glow = this.#beam(0, 1);
  }

  #buildEffects() {
    const geometry = new BufferGeometry();
    for (const name of ["position", "velocity", "tone", "life"]) {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(SPARKS * 3), 3).setUsage(DynamicDrawUsage));
    }
    for (let i = 0; i < SPARKS; i++) geometry.attributes.life.setXYZ(i, -99, 1, 0);
    this.#sparks = new Points(geometry, new ShaderMaterial({
      vertexShader: shaders.sparkVertex, fragmentShader: shaders.sparkFragment,
      uniforms: { uTime: this.#uniforms.uTime, uPixel: { value: 1 } },
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending
    }));
    this.#sparks.frustumCulled = false;
    this.#sparks.renderOrder = 20;
    this.#scene.add(this.#sparks);

    for (let i = 0; i < 8; i++) {
      const mesh = this.#light(shaders.ringFragment, { uGrow: { value: 1 }, uColor: { value: new Vector3() } }, 15);
      mesh.visible = false;
      this.#rings.push({ mesh, start: -9, duration: 1, size: 1 });
    }
  }

  #buildCard({ portrait, label }, index) {
    const color = LIGHT.clone();
    const image = new Mesh(this.#plane, new ShaderMaterial({
      vertexShader: shaders.planeVertex, fragmentShader: shaders.portraitFragment, transparent: true, depthWrite: false,
      uniforms: {
        uPortrait: { value: this.#texture(portrait) }, uTime: this.#uniforms.uTime, uColor: { value: color },
        uSeed: { value: index * 0.37 + 0.11 }, uOn: { value: 0 }, uHot: { value: 0 },
        uSolid: { value: 0 }, uFail: { value: 0 }, uBroken: { value: 0 }, uGlitch: { value: 0 }
      }
    }));
    image.renderOrder = 5;
    const die = new Mesh(this.#die.geometry, new ShaderMaterial({
      vertexShader: shaders.dieVertex, fragmentShader: shaders.dieFragment, transparent: true,
      uniforms: {
        uNumbers: { value: this.#die.numbers }, uColor: { value: color }, uHot: { value: 0 }, uShow: { value: 1 }, uPick: { value: 0 }
      }
    }));
    die.renderOrder = 10;
    this.#scene.add(image, die);
    return {
      index, label, color, image, die,
      cone: this.#beam(0, 2), pillar: this.#beam(1, 3),
      axis: new Vector3(either(), 1, either()).normalize(),
      small: null, large: null, floorY: 0,
      roll: null, leading: false, lead: 0
    };
  }

  /** Each character has two places: small, above a check being prepared, and large. */
  #layOut() {
    const count = this.#cards.length;
    const width = Math.min(WIDTH * 0.8 / count, HEIGHT * 0.43 / PORTRAIT_RATIO);
    const gap = Math.min(width * 0.22, (WIDTH * 0.94 - width * count) / Math.max(count - 1, 1));
    const step = Math.min(236, WIDTH * 0.94 / count);
    this.#cards.forEach((card, i) => {
      const k = i - (count - 1) / 2;
      const turn = Math.min(0.13, 0.5 / count);
      card.small = { x: k * step, y: 232, z: -60 - Math.min(k * k * 14, 90), width: Math.min(140, step * 0.7), turn: -k * turn };
      card.large = { x: k * (width + gap), y: HEIGHT * 0.05, z: -Math.min(k * k * 32, 200), width, turn: -k * turn };
    });
  }

  /* ---------------------------------------- */
  /*  Effects                                 */
  /* ---------------------------------------- */

  #burst(count, make) {
    if (this.#calm) return;
    const { position, velocity, tone, life } = this.#sparks.geometry.attributes;
    for (let i = 0; i < count; i++) {
      const spark = make();
      const slot = this.#nextSpark++ % SPARKS;
      position.setXYZ(slot, ...spark.from);
      velocity.setXYZ(slot, ...spark.velocity);
      tone.setXYZ(slot, ...spark.color);
      life.setXYZ(slot, this.#time + (spark.delay ?? 0), spark.life, spark.fall ?? 0);
    }
    for (const attribute of [position, velocity, tone, life]) attribute.needsUpdate = true;
  }

  #ring(at, size, color, { delay = 0, duration = 1.1, flat = false } = {}) {
    if (this.#calm) return;
    const ring = this.#rings.shift();
    this.#rings.push(ring);
    Object.assign(ring, { start: this.#time + delay, duration, size });
    ring.mesh.position.copy(at);
    ring.mesh.rotation.x = flat ? -1.25 : 0;
    ring.mesh.material.uniforms.uColor.value.copy(color);
  }

  #land(card, place) {
    card.roll.landed = this.#time;
    this.#onLand(card.index);
    if (card.roll.instant) return;

    const { degree } = card.roll;
    const color = degree === null ? LIGHT : DEGREE_COLORS[degree];
    const { x, y, z, width } = place;
    const height = width * PORTRAIT_RATIO;
    const die = new Vector3(x, y - height / 2, z + width * 0.21);
    if (degree === null || degree >= 2) this.#ring(die, width * (degree === 3 ? 4.2 : 2), color);
    if (degree === 3) {
      this.#good = 1;
      this.#ring(new Vector3(x, y, z), width * 6, color, { delay: 0.18, duration: 1.7 });
      this.#ring(new Vector3(x, card.floorY, z), width * 5, color, { delay: 0.1, duration: 1.8, flat: true });
    }
    if (degree >= 2) {
      this.#burst(degree === 3 ? 420 : 90, () => ({
        from: [x + either() * width * 0.9, card.floorY + Math.random() * height * 0.5, z + either() * width * 0.5],
        velocity: [either() * 20, HEIGHT * (0.2 + Math.random() * (degree === 3 ? 1.2 : 0.5)), either() * 20],
        color, life: 0.8 + Math.random() * 1.6, delay: Math.random() * 0.7
      }));
    }
    if (degree === 0) {
      this.#bad = 1;
      this.#shake = this.#calm ? 0 : 1;
      this.#burst(480, () => {
        const offset = either() * width * 0.95;
        return {
          from: [x + offset, y + either() * height, z + either() * width * 0.5],
          velocity: [offset * 0.6 + either() * 90, HEIGHT * 0.12 * either(), HEIGHT * 0.3 * Math.random()],
          color: Math.random() > 0.4 ? color : LIGHT, life: 0.8 + Math.random() * 1.6, fall: HEIGHT * 0.16
        };
      });
    }
  }

  /* ---------------------------------------- */
  /*  Each frame                              */
  /* ---------------------------------------- */

  #tick = now => {
    this.#frame = requestAnimationFrame(this.#tick);
    const real = (now - (this.#last ?? now)) / 1000;
    this.#last = now;
    this.#update(Math.min(real, 0.05));
    this.#renderer.setRenderTarget(this.#roomTarget);
    this.#renderer.render(this.#room, this.#camera);
    this.#renderer.setRenderTarget(null);
    this.#composer.render();
    this.#watchPace(real);
    if (this.#closing !== null && this.#uniforms.uIn.value === 0) this.#closed?.();
  };

  /** Fewer pixels instead of fewer frames. */
  #watchPace(real) {
    const pace = this.#pace;
    if (real > 0.5) return; // the tab was in the background
    pace.seconds += real;
    pace.frames++;
    if (pace.seconds < 1) return;
    pace.slow = pace.frames / pace.seconds < 42 ? pace.slow + 1 : 0;
    pace.seconds = pace.frames = 0;
    if (pace.slow < 2 || this.#quality <= 0.5) return;
    pace.slow = 0;
    this.#quality = Math.max(0.5, this.#quality * 0.8);
    this.resize();
  }

  #update(dt) {
    const time = (this.#time += dt);
    const calm = this.#calm;
    const sway = calm ? 0 : 1;
    const closing = this.#closing === null ? 0 : (time - this.#closing) / (calm ? 0.4 : 1.2);
    const open = smooth(time / (calm ? 0.6 : 1.7)) * (1 - smooth(closing));
    const fade = 1 - smooth(closing * 2.5);

    const u = this.#uniforms;
    u.uTime.value = time;
    u.uIn.value = open;
    this.#good = Math.max(0, this.#good - dt * 0.42);
    this.#bad = Math.max(0, this.#bad - dt * 0.42);
    this.#shake = Math.max(0, this.#shake - dt * 1.5);
    u.uGood.value = smooth(this.#good * 1.6) * sway;
    u.uBad.value = smooth(this.#bad * 1.6) * sway;

    const ease = Math.min(1, dt * (calm ? 12 : 4));
    u.uDim.value = lerp(u.uDim.value, this.#lead ? 1 : 0, ease);
    // While the table opens for someone about to roll, the holograms already keep to their small places.
    if (this.#lead) this.#spread = lerp(this.#spread, 0, ease);
    else if (time > (calm ? 1.2 : 3.2)) this.#spread = lerp(this.#spread, 1, ease);

    const { width, height } = this.#view;
    const camera = this.#camera.position;
    camera.x = (Math.sin(time * 0.31) * 19 * sway + Math.sin(time * 61) * 9 * this.#shake) * open;
    camera.y = (Math.sin(time * 0.22) * 9 * sway + Math.sin(time * 53) * 7 * this.#shake) * open;
    this.#camera.lookAt(0, 0, 0);

    const tilt = 1.24 * open;
    const grow = 1 + 0.3 * open;
    this.#floor.rotation.x = -tilt;
    this.#floor.position.set(0, -HEIGHT * 0.335 * open, -HEIGHT * 0.12 * open);
    this.#floor.scale.set(width * grow, height * grow, 1);

    this.#glow.scale.set(1180, 250, 1);
    this.#glow.position.set(0, -HEIGHT / 2 + 95, -20);
    this.#glow.material.uniforms.uPower.value = u.uDim.value * 0.8 * fade;

    for (const card of this.#cards) this.#updateCard(card, { dt, ease, sway, tilt, grow, fade });

    for (const { mesh, start, duration, size } of this.#rings) {
      const t = (time - start) / duration;
      mesh.visible = t > 0 && t < 1;
      mesh.material.uniforms.uGrow.value = slowDown(t);
      mesh.scale.set(size, size, 1);
    }
    this.#bloom.strength = 0.34 * smooth(open * 1.4);
  }

  #updateCard(card, { ease, sway, tilt, grow, fade }) {
    const time = this.#time;
    const calm = this.#calm;
    const { index, roll, small, large, color } = card;
    const place = {};
    for (const key of ["x", "y", "z", "width", "turn"]) place[key] = lerp(small[key], large[key], this.#spread);
    const height = place.width * PORTRAIT_RATIO;
    const size = place.width * 0.21;

    const appear = clamp((time - (calm ? 0.3 : 1.1) - index * 0.12) / (calm ? 0.4 : 0.95));
    const visible = smooth((appear - 0.45) * 2) * fade;
    const since = roll?.landed == null ? -1 : time - roll.landed;
    const landed = since >= 0;
    const degree = roll?.degree ?? null;
    const settle = !landed ? 0 : roll.instant ? 1 : smooth(since / (degree === 0 ? 1.1 : 0.5));
    const flash = landed && !roll.instant ? Math.exp(-since * 1.4) : roll && !landed ? 0.5 : 0;

    color.copy(LIGHT);
    if (landed && degree !== null) color.lerp(DEGREE_COLORS[degree], settle);

    // The hologram
    let swell = 1;
    let drop = 0;
    if (landed && !calm) {
      if (degree === 3) swell = 1 + 0.13 * settle;
      if (degree === 2 && !roll.instant) swell = 1 + 0.1 * Math.sin(Math.PI * clamp(since / 0.5));
      if (degree === 1) { swell = 1 - 0.07 * settle; drop = 11 * settle; }
    }
    const { image, die, cone, pillar } = card;
    image.position.set(place.x, place.y - drop + Math.sin(time * 0.9 + index * 1.7) * 4.5 * sway, place.z);
    image.rotation.y = place.turn;
    image.scale.set(place.width * 1.1 * swell, height * 1.1 * swell, 1);
    const p = image.material.uniforms;
    const failed = degree !== null && degree < 2;
    p.uOn.value = smooth(appear) * fade;
    p.uHot.value = flash;
    p.uSolid.value = failed ? 0 : settle;
    p.uFail.value = failed ? settle : 0;
    p.uBroken.value = degree === 0 ? settle : 0;
    p.uGlitch.value = sway * (landed && degree === 0 ? 0.25 + flash : 0.1 + (landed && degree === 1 ? 0.35 * flash : 0));

    // The light under it
    const floor = this.#floor.position;
    const along = (floor.z - place.z) / Math.sin(Math.max(tilt, 0.01));
    card.floorY = floor.y + along * Math.cos(tilt);
    const pads = this.#floor.material.uniforms;
    pads.uPads.value[index].set(place.x / (this.#view.width * grow) + 0.5, along / (this.#view.height * grow) + 0.5);
    pads.uPadOn.value[index] = visible * (landed && failed ? 0.35 : 1);
    const top = place.y + height / 2;
    cone.position.set(place.x, (card.floorY + top) / 2, place.z - 4);
    cone.scale.set(place.width * 1.25, top - card.floorY, 1);
    cone.material.uniforms.uPower.value = visible * (landed && failed ? 0.4 : 1.1);
    cone.material.uniforms.uColor.value.copy(color);
    pillar.visible = landed && degree === 3 && !roll.instant && !calm && since < 4;
    pillar.position.set(place.x, card.floorY + HEIGHT * 0.65, place.z + 6);
    pillar.scale.set(place.width * 1.7, HEIGHT * 1.3, 1);
    pillar.material.uniforms.uPower.value = smooth(since / 0.25) * Math.exp(-since * 1.1);
    pillar.material.uniforms.uColor.value.copy(color);

    // The die: beside its character, or in the ring of the check being prepared
    const lead = this.#lead?.index === index ? this.#lead : null;
    if (lead) card.point = lead;
    card.lead = lerp(card.lead, lead ? 1 : 0, ease);
    die.position.set(place.x, place.y - height / 2, place.z + size);
    let radius = size * visible;
    if (card.lead > 0.001) {
      die.position.lerp(new Vector3(card.point.x, card.point.y, 60), card.lead);
      radius = lerp(radius, 62, card.lead);
    }
    const turns = this.#die.turns;
    const idle = time * (lead ? 1.3 : 0.8) * sway + index;
    if (!roll) die.quaternion.setFromAxisAngle(card.axis, idle).multiply(turns[20]);
    else {
      const t = roll.duration ? clamp((time - roll.start) / roll.duration) : 1;
      die.quaternion.setFromAxisAngle(card.axis, calm ? 0 : (1 - slowDown(t)) * 21).multiply(turns[roll.face ?? 20]);
      if (!calm && t < 1) {
        const hop = Math.sin(Math.PI * Math.min(1, t * 1.18));
        die.position.y += Math.max(0, hop) * height * 0.62;
        die.position.z += Math.max(0, hop) * size * 2.4;
        radius *= 1 + Math.max(0, hop) * 0.35;
      }
      if (t >= 1 && !landed) this.#land(card, place);
    }
    // Turned to whoever looks, or the dice at the sides would show the number beside theirs.
    die.quaternion.premultiply(new Quaternion().setFromUnitVectors(FRONT, this.#camera.position.clone().sub(die.position).normalize()));
    die.scale.setScalar(Math.max(radius, 0.001));
    die.visible = radius > 0.5;
    const d = die.material.uniforms;
    d.uShow.value = roll && roll.face === null ? 0 : 1;
    d.uPick.value = settle;
    d.uHot.value = lead ? 0.35 + 0.35 * Math.sin(time * 4) * sway : flash;

    // The words under it, in stage pixels
    const at = new Vector3(place.x, place.y - height / 2, place.z).project(this.#camera);
    const x = WIDTH / 2 + at.x * this.#view.width / 2;
    const y = HEIGHT / 2 - at.y * this.#view.height / 2 + size * 1.25;
    card.label.style.transform = `translate(${x}px, ${y}px) translateX(-50%) scale(${lerp(0.86, 1, this.#spread)})`;
    card.label.style.opacity = visible;
  }
}
