// Scenes at the same location share one timeline, including the two lines of a memory.
export function atmosphereFor(scene) {
  if (scene.kind === 'live' || scene.effect === 'course-warning') return 'still';
  if (scene.kind === 'choice') return 'farewell';
  if (scene.memory) return 'memory';
  if (['binding', 'welcome'].includes(scene.effect)) return scene.effect;
  if (scene.effect === 'glitch' || scene.effect === 'overload') return 'still';
  return (
    {
      车窗: 'window',
      雨中校园: 'rain',
      夜路: 'dusk',
      小南湖: 'lake',
      文管门口: 'evening',
      走廊: 'hall',
      教室: 'still',
      军训场: 'field',
      开学典礼: 'field',
    }[scene.bg] || 'campus'
  );
}

const tau = Math.PI * 2;
const fraction = (n) => n - Math.floor(n);
const fadeEdges = (t) => Math.min(1, t * 10, (1 - t) * 10);

// Keep the silhouettes and the soft light sprite out of the per-frame allocation path.
const petal = new Path2D('M-10 2Q-7-6 5-6Q11-6 9-2L7 0Q13 1 8 4Q1 8-10 2Z');
const petalFold = new Path2D('M-10 2Q-3 1 7 0Q13 1 8 4Q1 8-10 2Z');
const ginkgo = new Path2D(
  'M0 6Q-5 1-12-1Q-12-6-8-7Q-6-11-2-10L0-5L1-10Q6-11 8-7Q13-6 12-2Q6-1 0 6Z',
);
const veins = new Path2D('M-2 11Q0 9 0 6L-7-5M0 6L5-6M0 6L0-3');
const star = new Path2D('M0-1Q.08-.1 .78 0Q.08 .1 0 1Q-.08 .1-.78 0Q-.08-.1 0-1');

function lightSprite() {
  const image = document.createElement('canvas');
  image.width = image.height = 64;
  const ctx = image.getContext('2d');
  const bloom = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  bloom.addColorStop(0, '#fffff4');
  bloom.addColorStop(0.18, '#fff1bca8');
  bloom.addColorStop(0.52, '#ffe7a342');
  bloom.addColorStop(1, '#ffe49700');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, 64, 64);
  return image;
}

function drawLeaf(ctx, leaf, time, color) {
  const spin = leaf.phase + time * leaf.speed;
  ctx.rotate(spin * 0.54 + 0.45 * Math.sin(spin));
  ctx.scale(leaf.size, leaf.size * (0.22 + 0.78 * Math.abs(Math.cos(spin))));
  if (color === 'gold') {
    ctx.fillStyle = '#ffda77';
    ctx.fill(ginkgo);
    ctx.strokeStyle = '#e8a652';
    ctx.lineWidth = 0.8;
    ctx.stroke(veins);
  } else {
    ctx.fillStyle = color === 'pink' ? '#ffc1d0' : '#fffbed';
    ctx.fill(petal);
    ctx.fillStyle = color === 'pink' ? '#ef90a873' : '#ffd0b173';
    ctx.fill(petalFold);
  }
}

function rain(ctx, drops, time, width, height) {
  // Each streak ends at its own impact point. The last part of the cycle draws the splash.
  for (const p of drops) {
    const cycle = time * (0.55 + p.speed * 0.36) + p.y;
    const x = fraction(p.x + Math.floor(cycle) * 0.618) * (width + 80) - 80;
    const floor = (0.47 + p.depth * 0.53) * height;
    const t = fraction(cycle) / 0.76;
    ctx.strokeStyle = '#dbf4ff';
    ctx.beginPath();
    if (t < 1) {
      const y = t * (floor + 36) - 36;
      const length = 8 + p.depth * 29;
      const left = x + (floor - y) * 0.14;
      ctx.globalAlpha = 0.16 + p.depth * 0.42;
      ctx.lineWidth = 0.5 + p.depth;
      ctx.moveTo(left, y);
      ctx.lineTo(left - length * 0.14, y + length);
    } else {
      const age = (t - 1) * (0.76 / 0.24);
      const radius = 1 + age * (6 + 14 * p.depth);
      ctx.globalAlpha = (1 - age) * 0.66;
      ctx.lineWidth = 1;
      ctx.ellipse(x, floor, radius, radius * 0.22, 0, 0, tau);
    }
    ctx.stroke();
  }
}

function lake(ctx, lights, time, width, height) {
  // On portrait screens the photograph fills the height and the shore sits lower.
  const shore = width / height < 0.8 ? 0.64 : 0.57;
  ctx.fillStyle = '#fffddb';
  for (const light of lights) {
    const wave = Math.sin(time * light.speed + light.phase);
    const x = width * (0.35 + light.x * 0.65) + 5 * wave;
    const y = height * (shore + light.y * (1 - shore));
    ctx.globalAlpha = 0.85 * Math.max(0, wave) ** 3;
    ctx.fillRect(x, y, 3 + light.depth * 20, 0.7 + light.depth * 1.6);
  }
}

function meteor(ctx, time, width, height) {
  const age = fraction(time / 4.8);
  if (age >= 0.34) return;
  const t = age / 0.34;
  const x = (0.92 - t * 0.67) * width;
  const y = (0.02 + t * 0.32) * height;
  const trail = ctx.createLinearGradient(x, y, x + width * 0.2, y - height * 0.095);
  trail.addColorStop(0, '#fffefa');
  trail.addColorStop(1, '#c7efff00');
  ctx.globalAlpha = Math.sin(t * Math.PI);
  ctx.beginPath();
  ctx.moveTo(x, y - 1.3);
  ctx.lineTo(x + width * 0.2, y - height * 0.095);
  ctx.lineTo(x, y + 1.3);
  ctx.fillStyle = trail;
  ctx.fill();
  ctx.translate(x, y);
  ctx.scale(7, 7);
  ctx.fillStyle = '#fffeec';
  ctx.fill(star);
}

// Petals, dust and glints use different depths and speeds for each setting.
const leaves = {
  home: 28,
  ending: 26,
  campus: 13,
  field: 7,
  farewell: 24,
  lake: 12,
  evening: 9,
  memory: 6,
};
const lightCount = { home: 64, ending: 40, rain: 230, binding: 105, welcome: 115, lake: 90 };

export class Atmosphere {
  constructor(layer, overlay) {
    this.layer = layer;
    this.parent = layer.parentNode;
    this.overlay = overlay;
    this.canvas = layer.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) return;
    this.light = lightSprite();
    this.seeds = Array.from({ length: Math.max(...Object.values(lightCount)) }, () => {
      const depth = Math.random();
      return {
        x: Math.random(),
        y: Math.random(),
        phase: Math.random() * tau,
        speed: 0.7 + Math.random() * 1.4,
        depth,
        size: 0.26 + depth ** 2 * 1.12,
      };
    });
    this.resize = new ResizeObserver(() => this.layout());
    this.resize.observe(layer);
    this.time = 0;
    this.frame = null;
    this.tick = this.tick.bind(this);
  }

  enter(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    document.body.dataset.atmosphere = kind;
    this.stars = kind === 'binding' || kind === 'welcome';
    // The full-screen intertitles have their own backdrop above the navigation.
    const parent = this.stars ? this.overlay : this.parent;
    if (this.layer.parentNode !== parent) parent.prepend(this.layer);
    this.layer.hidden = kind === 'still';
    this.time = 0;
    this.layout();
    this.sync();
  }

  layout() {
    if (!this.ctx || !this.kind || this.layer.hidden) return;
    const width = this.layer.clientWidth,
      height = this.layer.clientHeight;
    if (!width || !height) return;
    this.width = width;
    this.height = height;
    // Bound both the fill rate on Retina screens and the work done on narrow phones.
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1600000 / (width * height)));
    if (this.canvas.width !== Math.round(width * scale))
      this.canvas.width = Math.round(width * scale);
    if (this.canvas.height !== Math.round(height * scale))
      this.canvas.height = Math.round(height * scale);
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const density = Math.min(1, Math.max(0.42, (width * height) / 1200000));
    this.lights = this.seeds.slice(0, Math.round((lightCount[this.kind] ?? 42) * density));
    const count = Math.round((leaves[this.kind] ?? 0) * density);
    this.leaves = this.seeds.slice(this.lights.length, this.lights.length + count);
    this.paint();
  }

  sync({ paused = this.paused, reduced = this.reduced } = {}) {
    this.paused = paused;
    this.reduced = reduced;
    if (!this.ctx || !this.kind) return;
    const active = !this.layer.hidden && !paused && !reduced;
    if (!active) {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    } else if (this.frame === null) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  tick(now) {
    const elapsed = now - this.last;
    if (elapsed >= 1000 / 30 - 1) {
      this.time += Math.min(0.08, elapsed / 1000);
      this.last = now;
      this.paint();
    }
    this.frame = requestAnimationFrame(this.tick);
  }

  paint() {
    if (!this.width) return;
    const { ctx, width, height, kind, time } = this;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    if (kind === 'rain') {
      rain(ctx, this.lights, time, width, height);
    } else {
      if (kind === 'lake') lake(ctx, this.lights, time, width, height);
      this.drawLights();
      this.drawLeaves();
      if (kind === 'welcome') meteor(ctx, time, width, height);
    }
    ctx.restore();
  }

  drawLeaves() {
    const { ctx, width, height, time, kind } = this;
    this.leaves.forEach((p, i) => {
      const t = fraction(p.y + time * (0.035 + p.depth * 0.035));
      const sway = Math.sin(p.phase + time * 0.8);
      const x = fraction(p.x - t * 0.48) * (width + 140) - 70 + sway * 37;
      const y = t * (height + 80) - 40 + 10 * Math.sin(time * 1.3 + p.phase);
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = (0.52 + p.depth * 0.38) * fadeEdges(t);
      const color = kind === 'lake' || i % 4 === 0 ? 'gold' : i % 3 === 0 ? 'cream' : 'pink';
      drawLeaf(ctx, p, time, color);
      ctx.restore();
    });
  }

  drawLights() {
    const { ctx, lights, time, width, height, kind, stars } = this;
    const warm = ['dusk', 'evening', 'memory'].includes(kind);
    lights.forEach((p, i) => {
      const pulse = (1 + Math.sin(time * p.speed + p.phase)) * 0.5;
      const t = fraction(p.y - time * (0.01 + p.depth * 0.026));
      const x = p.x * width + Math.sin(time * 0.48 + p.phase) * (stars ? 5 : 29);
      const y = stars ? p.y * height : t * height;
      const r = (0.6 + p.depth * 1.6) * (0.62 + 0.6 * pulse);
      ctx.globalAlpha = (stars ? 1 : fadeEdges(t)) * (0.28 + 0.7 * pulse);
      ctx.fillStyle = warm ? '#fff3b3' : '#fffff8';
      if (kind === 'binding') {
        ctx.fillRect(x, y, 2 * r, 2 * r);
      } else if (i % 6 === 0 && (stars || this.leaves.length)) {
        const size = 2 + r * (stars ? 3.2 : 5);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size, size);
        ctx.fill(star);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        ctx.fill();
      }
      if (warm || i % 3 === 0) {
        const glow = r * (warm ? 9 : 6);
        ctx.drawImage(this.light, x - glow, y - glow, glow * 2, glow * 2);
      }
      if (i % 5 === 0 && !stars) {
        ctx.globalAlpha *= 0.15;
        ctx.beginPath();
        ctx.arc(x, y, 7 + p.depth * 19, 0, tau);
        ctx.fill();
      }
    });
  }
}
