// The ONE animated background of the website. It is mounted once (see App.jsx), outside the routes,
// so it keeps running while you move between pages.
// Canvas only: no React state, so it never causes a re-render.
import { memo, useEffect, useRef } from 'react';
import './NetworkBackground.css';

// Change these to tune the look.
const CONFIG = {
  areaPerNode: 13000, // px² of screen per network node (smaller = denser)
  minNodes: 36,
  maxNodes: 140,
  areaPerStar: 7500,
  maxStars: 240,
  linkDistance: 158,
  goldShare: 0.1,
  pulsesPerNode: 0.2, // how many light pulses can travel at once
  maxPixelRatio: 1.5,
};

const CYAN = '39,197,245';
const LIGHT = '169,216,255';
const ROYAL = '23,105,170';
const GOLD = '245,200,76';
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

// Glows are painted once into small images and then stamped. This is far cheaper than shadowBlur or CSS blur.
function sprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const fill = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([at, color]) => fill.addColorStop(at, color));
  g.fillStyle = fill;
  g.fillRect(0, 0, size, size);
  return c;
}
const glow = (rgb) => sprite(96, [[0, 'rgba(255,255,255,1)'], [0.09, `rgba(${rgb},1)`], [0.22, `rgba(${rgb},.5)`], [0.5, `rgba(${rgb},.13)`], [1, `rgba(${rgb},0)`]]);
const haze = (rgb, a) => sprite(256, [[0, `rgba(${rgb},${a})`], [0.5, `rgba(${rgb},${a * 0.4})`], [1, `rgba(${rgb},0)`]]);

function flare() {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  for (const [w, h] of [[96, 2], [2, 96]]) {
    const line = g.createLinearGradient(48 - w / 2, 48 - h / 2, 48 + w / 2, 48 + h / 2);
    line.addColorStop(0, `rgba(${LIGHT},0)`);
    line.addColorStop(0.5, 'rgba(255,255,255,.95)');
    line.addColorStop(1, `rgba(${LIGHT},0)`);
    g.fillStyle = line;
    g.fillRect(48 - w / 2, 48 - h / 2, w, h);
  }
  return c;
}

function start(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const art = {
    cyan: glow(CYAN), light: glow(LIGHT), gold: glow(GOLD), flare: flare(),
    hazeRoyal: haze(ROYAL, 0.6), hazeCyan: haze(CYAN, 0.2), hazeGold: haze(GOLD, 0.085),
  };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Line segments are grouped by brightness so that each group needs only one stroke call.
  const BUCKETS = 6;
  const buckets = Array.from({ length: BUCKETS }, () => []);

  let w = 0, h = 0, dpr = 1, frame = 0, last = 0, time = 0, spawnIn = 0;
  let nodes = [], stars = [], links = [], pulses = [];

  const makeNode = () => {
    const depth = Math.random() < 0.4 ? rand(0.45, 0.7) : rand(0.75, 1.15); // far and near layers
    const angle = rand(0, TAU);
    const speed = rand(5, 15) * depth; // px per second
    return {
      x: rand(0, w), y: rand(0, h), depth, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: rand(1.3, 2.9) * depth, gold: Math.random() < CONFIG.goldShare, phase: rand(0, TAU), beat: rand(0.5, 1.4), flash: 0,
    };
  };
  const makeStar = () => {
    const depth = rand(0.2, 1);
    return {
      x: rand(0, w), y: rand(0, h), depth, r: rand(0.5, 1.7) * (0.5 + depth), phase: rand(0, TAU), beat: rand(0.5, 2.2),
      gold: Math.random() < 0.07, sparkle: Math.random() < 0.08,
    };
  };

  function resize() {
    const nw = canvas.clientWidth, nh = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.maxPixelRatio);
    if (!nw || !nh || (nw === w && nh === h && ratio === dpr)) return;
    // Keep the existing particles and stretch them to the new size, so nothing jumps to a random place.
    if (w) for (const p of [...nodes, ...stars]) { p.x *= nw / w; p.y *= nh / h; }
    w = nw; h = nh; dpr = ratio;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const power = (navigator.hardwareConcurrency || 8) <= 4 ? 0.7 : 1; // lighter load on weak devices
    const count = (area, min, max) => Math.round(Math.min(max, Math.max(min, (w * h) / area)) * power);
    const fit = (list, n, make) => { while (list.length < n) list.push(make()); list.length = n; };
    fit(nodes, count(CONFIG.areaPerNode, CONFIG.minNodes, CONFIG.maxNodes), makeNode);
    fit(stars, count(CONFIG.areaPerStar, 60, CONFIG.maxStars), makeStar);
    links = [];
    draw(0);
  }

  // Nodes that leave the screen come back on the other side. The margin is as wide as the longest
  // link, so the move always happens out of sight.
  function wrap(p, margin) {
    if (p.x < -margin) p.x += w + margin * 2; else if (p.x > w + margin) p.x -= w + margin * 2;
    if (p.y < -margin) p.y += h + margin * 2; else if (p.y > h + margin) p.y -= h + margin * 2;
  }

  function update(dt) {
    time += dt;
    const reach = CONFIG.linkDistance;
    for (const n of nodes) {
      // A slow shared current: neighbours feel nearly the same push, so linked nodes sway together.
      const fx = Math.sin(n.y * 0.006 + time * 0.22) * 9;
      const fy = Math.cos(n.x * 0.005 - time * 0.18) * 9;
      n.x += (n.vx + fx * n.depth) * dt;
      n.y += (n.vy + fy * n.depth) * dt;
      n.flash *= Math.exp(-2.2 * dt);
      wrap(n, reach);
    }
    for (const s of stars) {
      s.x += s.depth * 2.6 * dt;
      s.y -= s.depth * 1.3 * dt;
      wrap(s, 12);
    }
    for (const p of pulses) {
      p.t += (p.speed * dt) / p.length;
      if (p.t >= 1) p.b.flash = 1; // the receiving node lights up
    }
    pulses = pulses.filter((p) => p.t < 1 && Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y) < reach);
  }

  function findLinks() {
    links = [];
    for (const b of buckets) b.length = 0;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        if (Math.abs(a.depth - b.depth) > 0.35) continue; // each depth layer has its own network
        const reach = CONFIG.linkDistance * Math.min(1, (a.depth + b.depth) / 2 + 0.15);
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= reach * reach) continue;
        // Brightness follows distance, so links fade in and out instead of popping.
        const strength = (1 - Math.sqrt(d2) / reach) * Math.min(1, (a.depth + b.depth) / 2);
        const level = strength * BUCKETS * 1.5;
        if (level > 0.08) buckets[Math.min(BUCKETS - 1, Math.floor(level))].push(a, b);
        if (strength > 0.12) links.push([a, b]);
      }
    }
  }

  function spawnPulses(dt) {
    spawnIn -= dt;
    if (spawnIn > 0 || !links.length || pulses.length >= nodes.length * CONFIG.pulsesPerNode) return;
    spawnIn = rand(0.06, 0.2);
    let [a, b] = links[Math.floor(Math.random() * links.length)];
    if (Math.random() < 0.5) [a, b] = [b, a];
    pulses.push({ a, b, t: 0, speed: rand(55, 110), length: Math.max(40, Math.hypot(a.x - b.x, a.y - b.y)), gold: Math.random() < 0.18 });
  }

  function stamp(image, x, y, size, alpha) {
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
  }

  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h); // the navy gradient underneath comes from CSS
    ctx.globalCompositeOperation = 'lighter';
    const big = Math.max(w, h);

    // 1. drifting clouds of light
    stamp(art.hazeRoyal, w * (0.22 + 0.12 * Math.sin(time * 0.07)), h * (0.28 + 0.14 * Math.cos(time * 0.09)), big * 0.95, 0.9);
    stamp(art.hazeCyan, w * (0.8 + 0.1 * Math.cos(time * 0.06)), h * (0.68 + 0.16 * Math.sin(time * 0.08)), big * 0.8, 0.9);
    stamp(art.hazeGold, w * (0.62 + 0.2 * Math.sin(time * 0.045 + 2)), h * (0.12 + 0.08 * Math.sin(time * 0.11)), big * 0.55, 1);

    // 2. twinkling stars
    for (const s of stars) {
      const wave = 0.5 + 0.5 * Math.sin(time * s.beat + s.phase);
      stamp(s.gold ? art.gold : art.light, s.x, s.y, s.r * 7, 0.22 + 0.72 * wave * wave);
      if (s.sparkle) {
        const peak = wave ** 8;
        if (peak > 0.02) stamp(art.flare, s.x, s.y, 14 + 20 * peak, peak * 0.85);
      }
    }

    // 3. neon links: a wide faint stroke for the bloom, then a thin bright one
    findLinks();
    ctx.globalAlpha = 1;
    for (let k = 0; k < BUCKETS; k++) {
      const list = buckets[k];
      if (!list.length) continue;
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 2) {
        ctx.moveTo(list[i].x, list[i].y);
        ctx.lineTo(list[i + 1].x, list[i + 1].y);
      }
      const level = (k + 0.6) / BUCKETS;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = `rgba(${CYAN},${level * 0.13})`;
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = `rgba(${CYAN},${level * 0.7})`;
      ctx.stroke();
    }

    // 4. light pulses travelling along the links
    spawnPulses(dt);
    for (const p of pulses) {
      const image = p.gold ? art.gold : art.cyan;
      const reach = CONFIG.linkDistance;
      const near = Math.max(0, 1 - Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y) / reach);
      const fade = Math.min(1, Math.sin(Math.PI * p.t) * 1.6) * Math.min(1, near * 4);
      for (let tail = 0; tail < 4; tail++) {
        const t = p.t - tail * 0.055;
        if (t < 0) break;
        stamp(image, p.a.x + (p.b.x - p.a.x) * t, p.a.y + (p.b.y - p.a.y) * t, 22 - tail * 4, fade * (1 - tail * 0.24));
      }
    }

    // 5. glowing, pulsating nodes
    for (const n of nodes) {
      const beat = 0.5 + 0.5 * Math.sin(time * n.beat + n.phase);
      const size = n.r * (11 + 3 * beat) + n.flash * 14;
      stamp(n.gold ? art.gold : art.cyan, n.x, n.y, size, (0.62 + 0.3 * beat + n.flash * 0.4) * Math.min(1, n.depth + 0.15));
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    // Movement is measured in seconds, so the speed is the same at 30, 60 or 144 frames per second.
    // The cap stops a long stall from turning into a jump.
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    update(dt);
    draw(dt);
    frame = requestAnimationFrame(tick);
  }

  // Runs only while the tab is visible and the user has not asked for reduced motion.
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0; last = 0;
    if (document.hidden) return;
    if (calm.matches) { pulses = []; draw(0); } else frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(resize);
  resize();
  observer.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  calm.addEventListener('change', sync);
  sync();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
    calm.removeEventListener('change', sync);
  };
}

function AnimatedBackground() {
  const ref = useRef(null);
  useEffect(() => start(ref.current), []);
  return <canvas ref={ref} className="network-bg" aria-hidden="true" />;
}

export default memo(AnimatedBackground);
