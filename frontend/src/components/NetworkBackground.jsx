// The glowing network behind every page. Mounted once in main.jsx; it draws on one canvas
// and never re-renders, so page changes and API requests do not restart it.
import { useEffect, useRef } from 'react';
import './NetworkBackground.css';

const CYAN = '39,197,245', LIGHT = '169,216,255', BLUE = '23,105,170', GOLD = '245,200,76', WHITE = '255,255,255';
const LINK = 150;   // longest connection
const EDGE = 170;   // particles wrap this far off screen, so they never jump in view
const BANDS = 6;    // lines are grouped by strength to keep the number of draw calls small

const random = (min, max) => min + Math.random() * (max - min);

// Bloom is drawn once into a small image and copied, which is far cheaper than live blur.
function glow(color, core) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 128;
  const g = sprite.getContext('2d');
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, `rgba(${core},1)`);
  fill.addColorStop(0.08, `rgba(${color},.95)`);
  fill.addColorStop(0.3, `rgba(${color},.28)`);
  fill.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  return sprite;
}

export default function NetworkBackground() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined; // the CSS gradient stays as the background
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cyan = glow(CYAN, WHITE), gold = glow(GOLD, WHITE), blue = glow(BLUE, LIGHT);
    let width = 0, height = 0, frame = 0, last = 0, clock = 0, quality = 1, slow = 0, frames = 0;
    let nodes = [], far = [], stars = [], pulses = [];

    const particle = (speed, isGold = false) => {
      const angle = random(0, Math.PI * 2), v = random(speed * 0.4, speed);
      return {
        x: random(-EDGE, width + EDGE), y: random(-EDGE, height + EDGE),
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        size: random(1, 2.6), phase: random(0, Math.PI * 2), rate: random(0.7, 1.9), gold: isGold,
      };
    };

    const sprite = (image, x, y, radius, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
    };

    // Nearby particles share the same slow current, so connected groups drift together.
    function move(list, dt, drift) {
      const w = width + EDGE * 2, h = height + EDGE * 2;
      for (const p of list) {
        p.x += (p.vx + Math.sin(p.y * 0.004 + clock * 0.17) * drift) * dt;
        p.y += (p.vy + Math.cos(p.x * 0.004 - clock * 0.13) * drift) * dt;
        p.x = ((((p.x + EDGE) % w) + w) % w) - EDGE;
        p.y = ((((p.y + EDGE) % h) + h) % h) - EDGE;
      }
    }

    function links(list, reach, color, strength, bloom) {
      const bands = Array.from({ length: BANDS }, () => new Path2D());
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const squared = dx * dx + dy * dy;
          if (squared >= reach * reach) continue;
          const near = 1 - Math.sqrt(squared) / reach;
          const band = bands[Math.min(BANDS - 1, (near * BANDS) | 0)];
          band.moveTo(a.x, a.y);
          band.lineTo(b.x, b.y);
        }
      }
      ctx.globalAlpha = 1;
      bands.forEach((path, i) => {
        const alpha = ((i + 0.5) / BANDS) * strength;
        if (bloom && i >= BANDS / 2) {
          ctx.lineWidth = 4;
          ctx.strokeStyle = `rgba(${color},${alpha * 0.22})`;
          ctx.stroke(path);
        }
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = `rgba(${color},${alpha})`;
        ctx.stroke(path);
      });
    }

    // A pulse of light runs from one particle to a connected one, then may carry on.
    function nextPulse(from, hops) {
      const near = nodes.filter((n) => n !== from && Math.hypot(n.x - from.x, n.y - from.y) < LINK * 0.85);
      if (!near.length) return null;
      return { a: from, b: near[(Math.random() * near.length) | 0], t: 0, speed: random(100, 180), hops, gold: Math.random() < 0.2 };
    }

    function runPulses(dt) {
      const wanted = Math.round(Math.min(22, nodes.length / 7));
      for (let tries = 0; pulses.length < wanted && tries < 3; tries++) {
        const p = nextPulse(nodes[(Math.random() * nodes.length) | 0], 3);
        if (p) { p.t = -Math.random(); pulses.push(p); }
      }
      pulses = pulses.flatMap((p) => {
        const length = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
        p.t += (p.speed * dt) / Math.max(length, 40);
        if (length > LINK * 1.15) return [];
        if (p.t >= 1) return p.hops > 0 ? [nextPulse(p.b, p.hops - 1)].filter(Boolean) : [];
        if (p.t > 0) {
          const fade = Math.sin(Math.PI * p.t) * Math.max(0, Math.min(1, (LINK * 1.15 - length) / 50));
          const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
          const tail = Math.max(0, p.t - 0.25);
          ctx.globalAlpha = fade;
          ctx.lineWidth = 2;
          ctx.strokeStyle = `rgb(${p.gold ? GOLD : LIGHT})`;
          ctx.beginPath();
          ctx.moveTo(p.a.x + (p.b.x - p.a.x) * tail, p.a.y + (p.b.y - p.a.y) * tail);
          ctx.lineTo(x, y);
          ctx.stroke();
          sprite(p.gold ? gold : cyan, x, y, 14, fade);
        }
        return [p];
      });
    }

    function draw(dt) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter'; // overlapping light adds up

      // Layer 1: distant network, small and slow.
      links(far, 110, BLUE, 0.55, false);
      for (const p of far) sprite(blue, p.x, p.y, p.size * 5, 0.6);

      // Layer 2: main network.
      links(nodes, LINK, CYAN, 0.8, true);
      for (const p of nodes) {
        const beat = 0.5 + 0.5 * Math.sin(p.phase + clock * p.rate);
        sprite(p.gold ? gold : cyan, p.x, p.y, p.size * (7 + 4 * beat), 0.6 + 0.4 * beat);
      }
      runPulses(dt);

      // Layer 3: twinkling stars with a short cross of light.
      ctx.lineWidth = 1;
      for (const s of stars) {
        const spark = (0.5 + 0.5 * Math.sin(s.phase + clock * s.rate)) ** 4;
        sprite(s.gold ? gold : cyan, s.x, s.y, 5 + 11 * spark, 0.3 + 0.7 * spark);
        const ray = 3 + 12 * spark;
        ctx.globalAlpha = spark * 0.8;
        ctx.strokeStyle = `rgb(${s.gold ? GOLD : LIGHT})`;
        ctx.beginPath();
        ctx.moveTo(s.x - ray, s.y); ctx.lineTo(s.x + ray, s.y);
        ctx.moveTo(s.x, s.y - ray); ctx.lineTo(s.x, s.y + ray);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      const elapsed = now - last;
      last = now;
      const dt = Math.max(0, Math.min(elapsed, 50)) / 1000; // movement follows time, not frame count
      clock += dt;
      move(far, dt, 3);
      move(nodes, dt, 11);
      move(stars, dt, 2);
      draw(dt);
      // On a device that cannot keep up, draw fewer particles.
      if (elapsed > 24) slow++;
      if (++frames === 180) {
        if (slow > 90 && quality > 0.45) { quality *= 0.75; populate(); }
        frames = slow = 0;
      }
    }

    function populate() {
      const count = Math.round(Math.min(170, Math.max(45, (width * height) / 8000)) * quality);
      const fill = (list, n, make) => {
        while (list.length < n) list.push(make(list.length));
        list.length = n;
      };
      fill(nodes, count, (i) => particle(20, i % 9 === 4));
      fill(far, Math.round(count * 0.5), () => particle(7));
      fill(stars, Math.round(count * 0.22), (i) => particle(3, i % 5 === 2));
      pulses = [];
    }

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || (w === width && h === height)) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
      if (width) for (const p of [...nodes, ...far, ...stars]) { p.x *= w / width; p.y *= h / height; }
      width = w; height = h;
      canvas.width = w * ratio; canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      populate();
      if (still.matches) draw(0);
    }

    function start() {
      cancelAnimationFrame(frame);
      if (still.matches) draw(0); // one still picture
      else if (!document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    resize();
    start();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', start);
    still.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', start);
      still.removeEventListener('change', start);
    };
  }, []);
  return <canvas ref={ref} className="network-bg" aria-hidden="true" />;
}
