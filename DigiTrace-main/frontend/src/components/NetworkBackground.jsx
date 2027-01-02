import { useEffect, useRef } from 'react';

const LINK = 150; // pixels within which two dots are joined

export default function NetworkBackground() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0, h = 0, dots = [], stars = [], frame = 0, last = 0;

    // The glow is drawn once and reused, which is far cheaper than a shadow on every dot.
    const glow = document.createElement('canvas');
    glow.width = glow.height = 32;
    const g = glow.getContext('2d');
    const fade = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    fade.addColorStop(0, '#fff'); fade.addColorStop(0.3, '#6fe3ff'); fade.addColorStop(1, '#27c5f500');
    g.fillStyle = fade; g.fillRect(0, 0, 32, 32);

    const random = (n) => Math.random() * n;
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * scale; canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      dots = Array.from({ length: Math.min(110, Math.round((w * h) / 12000)) }, () => ({ x: random(w), y: random(h), vx: random(36) - 18, vy: random(36) - 18, phase: random(6.3) }));
      stars = Array.from({ length: Math.min(140, Math.round((w * h) / 10000)) }, () => ({ x: random(w), y: random(h), phase: random(6.3) }));
    };

    const draw = (seconds, step) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#a9d8ff';
      for (const s of stars) {
        ctx.globalAlpha = 0.2 + 0.6 * Math.abs(Math.sin(seconds * 1.4 + s.phase));
        ctx.fillRect(s.x, s.y, 1.6, 1.6);
      }
      for (const d of dots) {
        d.x = (d.x + d.vx * step + w) % w;
        d.y = (d.y + d.vy * step + h) % h;
      }
      ctx.lineWidth = 1;
      for (let i = 0; i < dots.length; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          const a = dots[i], b = dots[j];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance > LINK) continue;
          ctx.globalAlpha = (1 - distance / LINK) * 0.65;
          ctx.strokeStyle = (i + j) % 3 ? '#27c5f5' : '#3b82f6';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      for (const d of dots) {
        const size = 17 + 7 * Math.sin(seconds * 2 + d.phase);
        ctx.globalAlpha = 1;
        ctx.drawImage(glow, d.x - size / 2, d.y - size / 2, size, size);
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(d.x, d.y, 2.2, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (time) => {
      draw(time / 1000, Math.min((time - last) / 1000, 0.05));
      last = time;
      frame = requestAnimationFrame(tick);
    };
    // Reduced motion gets one still picture. Browsers pause the animation in hidden tabs.
    const start = () => {
      cancelAnimationFrame(frame);
      if (still.matches) draw(0, 0);
      else frame = requestAnimationFrame(tick);
    };
    const onResize = () => { resize(); start(); };

    onResize();
    window.addEventListener('resize', onResize);
    still.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      still.removeEventListener('change', start);
    };
  }, []);

  return <canvas ref={ref} className="net-bg" aria-hidden="true" />;
}
