// From React Bits (DotGrid, TS-TW variant), cut down to what is needed here. Licence in THIRD_PARTY_NOTICES.md.
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

/** Colours, by index: the grid at rest, then violet, pink and cyan. */
const TONES = ["--border", "--color-film", "--color-show", "--color-play"];
const [VIOLET, PINK, CYAN] = [1, 2, 3];
/** The more a dot is moved, the further it goes along the colours: flat rings, without shades between them. */
const toneOf = (energy: number) => (energy > 0.36 ? CYAN : energy > 0.2 ? PINK : energy > 0.05 ? VIOLET : 0);

type Shape = { width: number; height: number; tones: number[]; path: string; isPixelArt?: boolean };

/**
 * Shapes drawn with larger dots, as SVG paths. Like the posters, each has two flat plates behind it, further down and to the right:
 * the first colour is that of the shape.
 */
const FIGURES = {
  play: { width: 20, height: 22, tones: [CYAN, VIOLET, PINK], path: "M0 0 20 11 0 22z" },
  heart: {
    width: 24,
    height: 21,
    tones: [PINK, VIOLET, CYAN],
    path: "M12 21C4 15.5 0 11.5 0 6.6A6.5 6.5 0 0 1 12 3 6.5 6.5 0 0 1 24 6.6C24 11.5 20 15.5 12 21z",
  },
  bookmark: { width: 16, height: 22, tones: [VIOLET, PINK, CYAN], path: "M0 0H16V22L8 13.5 0 22z" },
  lock: { width: 18, height: 22, tones: [VIOLET, PINK, CYAN], path: "M0 9H2V7A7 7 0 0 1 16 7V9H18V22H0zM5 9H13V7A4 4 0 0 0 5 7zM7.5 13V18H10.5V13z" },
  /** One dot for each unit, in these and in the next: strokes are only clear when they all have the same thickness. */
  search: {
    width: 12,
    height: 12,
    tones: [CYAN, VIOLET],
    isPixelArt: true,
    path: "M2 0H6V1H7V2H8V6H7V7H9V8H10V9H11V10H12V11H11V12H9V11H8V10H7V9H6V8H2V7H1V6H0V2H1V1H2zM2 2V6H6V2z",
  },
  user: {
    width: 12,
    height: 11,
    tones: [CYAN, VIOLET],
    isPixelArt: true,
    path: "M4 0H8V1H9V4H8V5H4V4H3V1H4zM2 6H10V7H11V8H12V11H0V8H1V7H2z",
  },
  sliders: {
    width: 14,
    height: 11,
    tones: [VIOLET, PINK],
    isPixelArt: true,
    path: "M0 1H3V0H6V1H14V2H6V3H3V2H0zM0 5H8V4H11V5H14V6H11V7H8V6H0zM0 9H4V8H7V9H14V10H7V11H4V10H0z",
  },
  /** The triangle of `play` in two pieces that no longer meet. */
  broken: { width: 27, height: 23, tones: [CYAN, PINK], path: "M0 0 9 4.5V17.5L0 22zM14 9 27 15.5 14 22z" },
  notFound: {
    width: 25,
    height: 10,
    tones: [PINK, VIOLET],
    isPixelArt: true,
    path: "M0 0H2V4H5V0H7V10H5V6H0zM9 0H16V10H9zM11 2V8H14V2zM18 0H20V4H23V0H25V10H23V6H18z",
  },
} satisfies Record<string, Shape>;

export type Figure = keyof typeof FIGURES;

/** Distance between two dots. On phones they are closer, or a figure would have too few. */
const CELL = { small: 14, large: 20 };
const SMALL_FIELD = 640;
const DOT = 1.8;
/** Radius of the dots of a figure, and of the others when they move the most, as a share of the distance. */
const BIG_DOT = 0.36;

/** Reach of the pointer. */
const REACH = 150;
const PUSH = 6500;
/** Each dot is on a spring and pulls its neighbours. */
const STIFFNESS = 104;
const DAMPING = 10;
const COUPLING = 324;
const VISCOSITY = 1.1;
const SPRING_STEP = 1 / 120;
/** Wave that a press sends out, in pixels and pixels per second. */
const WAVE_REACH = 360;
const WAVE_SPEED = 650;
const WAVE_HEIGHT = 24;
const WAVE_WIDTH = 28;
const INTRO_SECONDS = 1.1;
/** So many frames in a row this far apart: there is no graphics card, or it has more important things to do. */
const SLOW_FRAME_MS = 45;
const MAX_SLOW_FRAMES = 4;

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 corner;
layout(location = 1) in vec4 motion;
layout(location = 2) in vec2 look;
uniform vec2 size;
uniform vec3 tones[4];
out vec2 spot;
out float halfLength;
flat out float radius;
flat out vec3 tone;
void main() {
  float speed = length(motion.zw);
  float angle = speed > 0.001 ? atan(motion.w, motion.z) : 0.0;
  float axis = floor(angle / 1.5707963 + 0.5) * 1.5707963;
  angle = axis + (angle - axis) * smoothstep(8.0, 70.0, speed);
  vec2 dir = vec2(cos(angle), sin(angle));
  radius = look.x;
  halfLength = min(radius * 2.0, speed * 0.01);
  spot = corner * vec2(halfLength + radius + 1.0, radius + 1.0);
  tone = tones[int(look.y)];
  vec2 point = motion.xy + dir * spot.x + vec2(-dir.y, dir.x) * spot.y;
  vec2 clip = point / size * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 spot;
in float halfLength;
flat in float radius;
flat in vec3 tone;
out vec4 color;
void main() {
  float distance = length(vec2(max(abs(spot.x) - halfLength, 0.0), spot.y)) - radius;
  float alpha = clamp(0.5 - distance / max(fwidth(distance), 0.0001), 0.0, 1.0);
  color = vec4(tone * alpha, alpha);
}`;

/** Numbers of each dot sent to the graphics card: position, speed, radius and colour. */
const STRIDE = 6;

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

const backOut = (t: number) => 1 + (t - 1) ** 2 * (2.9 * (t - 1) + 1.9);

function createPainter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [index, count, offset] of [[1, 4, 0], [2, 2, 16]] as const) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, count, gl.FLOAT, false, STRIDE * 4, offset);
    gl.vertexAttribDivisor(index, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    resize(width: number, height: number) {
      const ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(gl.getUniformLocation(program, "size"), width, height);
    },
    setTones(tones: number[]) {
      gl.uniform3fv(gl.getUniformLocation(program, "tones"), tones);
    },
    draw(dots: Float32Array) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER, dots, gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dots.length / STRIDE);
    },
    /** Browsers keep only a few of these alive, and the next page may want its own. */
    release: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

/** The tokens are written as #rrggbb. */
function readTones(element: Element): number[] {
  const style = getComputedStyle(element);
  return TONES.flatMap((name) => {
    const hex = style.getPropertyValue(name).trim();
    return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  });
}

type Box = { left: number; top: number; right: number; bottom: number };

/**
 * Draws the grid behind the content of `field`, which has to be positioned. There are no dots behind what is marked with
 * data-dots="clear"; the figure goes where data-dots="figure" is. Returns what stops it, or nothing where WebGL is missing.
 */
export function startDotGrid(field: HTMLElement, canvas: HTMLCanvasElement, figure?: Figure): (() => void) | undefined {
  const painter = createPainter(canvas);
  if (!painter) return;

  let isStill = prefersReducedMotion();
  const lifetime = new AbortController();
  let cell = CELL.large;
  let columns = 0;
  let rows = 0;
  let count = 0;
  let width = 0;
  let height = 0;
  let clear: Box[] = [];
  let center = { x: 0, y: 0 };
  /** Colour of each dot of the figure, 0 for all the others. */
  let figureTones = new Uint8Array();
  let rest = new Float32Array();
  let offset = new Float32Array();
  let velocity = new Float32Array();
  let force = new Float32Array();
  let nextVelocity = new Float32Array();
  let wave = new Float32Array();
  let dots = new Float32Array();
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, time: 0, isInside: false, presence: 0 };
  const waves: { x: number; y: number; start: number }[] = [];
  let introStart: number | null = isStill ? null : -1;
  let isVisible = false;
  let frame = 0;
  let last = 0;
  let slowFrames = 0;

  const boxOf = (element: Element): Box => {
    const origin = canvas.getBoundingClientRect();
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left: left - origin.left, right: right - origin.left, top: top - origin.top, bottom: bottom - origin.top };
  };

  const layOut = () => {
    ({ width, height } = canvas.getBoundingClientRect());
    cell = width < SMALL_FIELD ? CELL.small : CELL.large;
    clear = [...field.querySelectorAll("[data-dots=clear]")].map(boxOf);
    center = { x: width / 2, y: height / 2 };

    const place = field.querySelector("[data-dots=figure]");
    const shape: Shape | null = figure && place?.clientHeight ? FIGURES[figure] : null;
    /** Column and row of the first dot of the figure, and dots from one side to the other. */
    let first = { column: 0, row: 0 };
    let across = 0;
    let startX = cell / 2;
    let startY = cell / 2;
    if (shape && place) {
      const box = boxOf(place);
      const plates = shape.tones.length - 1;
      if (shape.isPixelArt) cell = Math.min(cell, (box.right - box.left) / (shape.width + plates), (box.bottom - box.top) / (shape.height + plates));
      const room = Math.min(box.right - box.left, ((box.bottom - box.top - plates * cell) * shape.width) / shape.height + plates * cell);
      across = shape.isPixelArt ? shape.width : Math.floor(room / cell + 0.01) - plates;
      const tall = (across * shape.height) / shape.width + plates;
      // The whole grid moves a little, so that the figure starts where the text does.
      const left = box.left + BIG_DOT * cell;
      const top = (box.top + box.bottom - (tall - 1) * cell) / 2;
      first = { column: Math.floor(left / cell), row: Math.floor(top / cell) };
      startX = left - first.column * cell;
      startY = top - first.row * cell;
      center = { x: left + (across * cell) / 2, y: (box.top + box.bottom) / 2 };
    }

    columns = Math.ceil((width - startX) / cell);
    rows = Math.ceil((height - startY) / cell);
    count = columns * rows;
    rest = new Float32Array(count * 2);
    offset = new Float32Array(count * 2);
    velocity = new Float32Array(count * 2);
    force = new Float32Array(count * 2);
    nextVelocity = new Float32Array(count * 2);
    wave = new Float32Array(count * 4);
    dots = new Float32Array(count * STRIDE);
    figureTones = new Uint8Array(count);
    const context = document.createElement("canvas").getContext("2d");
    const path = shape && new Path2D(shape.path);
    for (let i = 0; i < count; i++) {
      const column = i % columns;
      const row = Math.floor(i / columns);
      rest[i * 2] = startX + column * cell;
      rest[i * 2 + 1] = startY + row * cell;
      if (!shape || !path || !context) continue;
      const unit = shape.width / across;
      const plate = shape.tones.findIndex((_, shift) =>
        context.isPointInPath(path, (column - first.column - shift + 0.5) * unit, (row - first.row - shift + 0.5) * unit, "evenodd"),
      );
      figureTones[i] = shape.tones[plate] ?? 0;
    }
    painter.resize(width, height);
  };

  const isInTheClear = (x: number, y: number, radius: number) => {
    const margin = cell * 0.7 + radius;
    return clear.some(({ left, right, top, bottom }) => x > left - margin && x < right + margin && y > top - margin && y < bottom + margin);
  };

  /** Pushes from the pointer and from the waves, then the springs. */
  const move = (elapsed: number, now: number) => {
    const speed = Math.hypot(pointer.vx, pointer.vy);
    const drive = pointer.isInside ? PUSH * Math.tanh(speed / 900) : 0;
    const dirX = speed > 0.001 ? pointer.vx / speed : 0;
    const dirY = speed > 0.001 ? pointer.vy / speed : 0;
    const active = waves.map(({ x, y, start }) => {
      const front = ((now - start) / 1000) * WAVE_SPEED;
      return { x, y, front, height: smooth(1 - front / WAVE_REACH) * WAVE_HEIGHT };
    });

    for (let i = 0; i < count; i++) {
      const at = i * 2;
      const x = rest[at]!;
      const y = rest[at + 1]!;
      let ax = 0;
      let ay = 0;
      if (drive > 0) {
        const dx = x + offset[at]! - pointer.x;
        const dy = y + offset[at + 1]! - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0.001 && distance < REACH) {
          const weight = smooth(1 - distance / REACH) * drive;
          ax += weight * (dirX + (dx / distance) * 0.6);
          ay += weight * (dirY + (dy / distance) * 0.6);
        }
      }
      wave.fill(0, i * 4, i * 4 + 4);
      for (const { x: originX, y: originY, front, height: size } of active) {
        const dx = x - originX;
        const dy = y - originY;
        const distance = Math.hypot(dx, dy);
        const u = (distance - front) / WAVE_WIDTH;
        if (size <= 0 || Math.abs(u) >= 3 || distance <= 0.001) continue;
        const push = size * Math.exp(-u * u);
        const rate = ((push * 2 * u) / WAVE_WIDTH) * WAVE_SPEED;
        const nx = dx / distance;
        const ny = dy / distance;
        wave[i * 4]! += nx * push;
        wave[i * 4 + 1]! += ny * push;
        wave[i * 4 + 2]! += nx * rate;
        wave[i * 4 + 3]! += ny * rate;
        ax += nx * push * STIFFNESS * 0.35;
        ay += ny * push * STIFFNESS * 0.35;
      }
      force[at] = ax;
      force[at + 1] = ay;
    }

    const steps = Math.max(1, Math.ceil(elapsed / SPRING_STEP));
    const h = elapsed / steps;
    for (let step = 0; step < steps; step++) {
      for (let at = 0; at < offset.length; at++) {
        const i = at >> 1;
        const column = i % columns;
        // At the edges a dot stands in for the neighbour it does not have.
        const left = column > 0 ? at - 2 : at;
        const right = column < columns - 1 ? at + 2 : at;
        const above = i >= columns ? at - columns * 2 : at;
        const below = i < count - columns ? at + columns * 2 : at;
        const pull = offset[left]! + offset[right]! + offset[above]! + offset[below]! - 4 * offset[at]!;
        const drag = velocity[left]! + velocity[right]! + velocity[above]! + velocity[below]! - 4 * velocity[at]!;
        const acceleration = force[at]! - STIFFNESS * offset[at]! - DAMPING * velocity[at]! + COUPLING * pull + VISCOSITY * drag;
        nextVelocity[at] = velocity[at]! + acceleration * h;
      }
      for (let at = 0; at < offset.length; at++) {
        velocity[at] = nextVelocity[at]!;
        offset[at]! += velocity[at]! * h;
      }
    }

    while (waves[0] && ((now - waves[0].start) / 1000) * WAVE_SPEED > WAVE_REACH + WAVE_WIDTH * 3) waves.shift();
    const decay = Math.exp(-elapsed / 0.08);
    pointer.vx *= decay;
    pointer.vy *= decay;
    pointer.presence += ((pointer.isInside ? 1 : 0) - pointer.presence) * (1 - Math.exp(-elapsed / 0.2));
  };

  const draw = (now: number) => {
    const age = introStart === null ? Infinity : introStart < 0 ? 0 : (now - introStart) / 1000;
    const introFront = (age / INTRO_SECONDS) * (Math.hypot(width, height) + cell * 4);
    for (let i = 0; i < count; i++) {
      const at = i * 2;
      const x = rest[at]! + offset[at]! + wave[i * 4]!;
      const y = rest[at + 1]! + offset[at + 1]! + wave[i * 4 + 1]!;
      const vx = velocity[at]! + wave[i * 4 + 2]!;
      const vy = velocity[at + 1]! + wave[i * 4 + 3]!;
      const shift = Math.hypot(x - rest[at]!, y - rest[at + 1]!);
      let energy = Math.min(1, (Math.hypot(vx, vy) / 380) * 0.85 + (shift / (cell * 2.2)) * 0.35);
      if (pointer.presence > 0.001) {
        const distance = Math.hypot(x - pointer.x, y - pointer.y);
        energy = Math.max(energy, smooth(1 - distance / REACH) * 0.55 * pointer.presence);
      }
      let scale = 1;
      if (introStart !== null) {
        const distance = Math.hypot(rest[at]! - center.x, rest[at + 1]! - center.y);
        const appeared = Math.min(1, Math.max(0, (introFront - distance) / (cell * 6)));
        scale = Math.max(0, backOut(appeared));
        energy = Math.max(energy, Math.sin(appeared * Math.PI) * 0.45);
      }
      const figureTone = figureTones[i]!;
      const radius = (figureTone ? BIG_DOT * cell * (1 + energy * 0.25) : DOT + (BIG_DOT * cell - DOT) * energy) * scale;
      const target = i * STRIDE;
      dots[target] = x;
      dots[target + 1] = y;
      dots[target + 2] = vx;
      dots[target + 3] = vy;
      dots[target + 4] = isInTheClear(x, y, radius) ? 0 : radius;
      dots[target + 5] = figureTone || toneOf(energy);
    }
    painter.draw(dots);
  };

  const isSettled = (now: number) => {
    if (introStart !== null) {
      if (now - introStart < INTRO_SECONDS * 1000) return false;
      introStart = null;
      return false;
    }
    if (waves.length || Math.abs(pointer.vx) + Math.abs(pointer.vy) > 1) return false;
    if (Math.abs((pointer.isInside ? 1 : 0) - pointer.presence) > 0.002) return false;
    return offset.every((value) => Math.abs(value) < 0.02) && velocity.every((value) => Math.abs(value) < 0.5);
  };

  /** Where every frame is slow the dots would hold up the page around them, such as the way in after a login: they stay still. */
  const giveUp = (now: number) => {
    isStill = true;
    frame = 0;
    introStart = null;
    pointer.presence = 0;
    for (const values of [offset, velocity, wave]) values.fill(0);
    draw(now);
  };

  const step = (now: number) => {
    slowFrames = now - last > SLOW_FRAME_MS ? slowFrames + 1 : 0;
    if (slowFrames === MAX_SLOW_FRAMES) return giveUp(now);
    if (introStart !== null && introStart < 0) introStart = now;
    move(Math.min(0.05, Math.max(0, now - last) / 1000), now);
    last = now;
    draw(now);
    frame = isVisible && !isSettled(now) ? requestAnimationFrame(step) : 0;
  };

  /** Goes on until everything is still again. */
  const wake = () => {
    if (frame || !isVisible || isStill) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  const onPointerMove = (event: PointerEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    const x = event.clientX - left;
    const y = event.clientY - top;
    const wasInside = pointer.isInside;
    pointer.isInside = x >= 0 && y >= 0 && x <= width && y <= height;
    if (wasInside && pointer.isInside) {
      const elapsed = Math.max(4, event.timeStamp - pointer.time) / 1000;
      pointer.vx += ((x - pointer.x) / elapsed - pointer.vx) * 0.6;
      pointer.vy += ((y - pointer.y) / elapsed - pointer.vy) * 0.6;
    }
    Object.assign(pointer, { x, y, time: event.timeStamp });
    if (wasInside || pointer.isInside) wake();
  };

  const onPointerDown = (event: PointerEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    const x = event.clientX - left;
    const y = event.clientY - top;
    if (x < 0 || y < 0 || x > width || y > height) return;
    waves.push({ x, y, start: performance.now() });
    wake();
  };

  /** Out of the window, or a finger that has been lifted. */
  const onPointerOut = (event: PointerEvent) => {
    if (event.relatedTarget) return;
    pointer.isInside = false;
    wake();
  };

  if (!isStill) {
    window.addEventListener("pointermove", onPointerMove, { passive: true, signal: lifetime.signal });
    window.addEventListener("pointerdown", onPointerDown, { passive: true, signal: lifetime.signal });
    window.addEventListener("pointerout", onPointerOut, { signal: lifetime.signal });
  }

  // It also runs as soon as it starts to observe: that is the first drawing.
  const sizes = new ResizeObserver(() => {
    layOut();
    draw(performance.now());
    wake();
  });
  for (const element of [canvas, ...field.querySelectorAll("[data-dots]")]) sizes.observe(element);

  const visibility = new IntersectionObserver(([entry]) => {
    isVisible = entry?.isIntersecting ?? false;
    wake();
  });
  visibility.observe(canvas);

  painter.setTones(readTones(canvas));
  const theme = new MutationObserver(() => {
    painter.setTones(readTones(canvas));
    draw(performance.now());
  });
  theme.observe(document.documentElement, { attributeFilter: ["class"] });

  return () => {
    lifetime.abort();
    cancelAnimationFrame(frame);
    sizes.disconnect();
    visibility.disconnect();
    theme.disconnect();
    painter.release();
  };
}
