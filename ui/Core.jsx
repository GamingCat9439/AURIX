import React, { useEffect, useRef } from "react";
import { meter } from "./media.mjs";
export function Core({ c, status, small }) {
  const ref = useRef(),
    phase = useRef(0),
    rest = ["Ready", "Private", "Stopped"].includes(status);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d"),
      preference = matchMedia("(prefers-reduced-motion: reduce)");
    let timer,
      level = 0;
    function render() {
      const reduced = c.reduce || preference.matches;
      const smallSize = small ? 360 : c.eco ? 480 : 840;
      if (canvas.width !== smallSize) canvas.height = canvas.width = smallSize;
      ctx.setTransform(
        smallSize / 600,
        0,
        0,
        smallSize / 600,
        smallSize / 2,
        smallSize / 2,
      );
      ctx.clearRect(-300, -300, 600, 600);
      level += 0.35 * (meter.level - level);
      let working = [
        "Executing",
        "Receiving",
        "Transcribing",
        "Interpreting",
      ].includes(status);
      phase.current += reduced
        ? 0
        : (working ? 0.045 : 0.011) * (c.eco ? 2 : 1);
      const t = phase.current,
        accent = status === "Stopped" ? "#ff8b79" : c.accent;
      ctx.globalCompositeOperation = "source-over";
      const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 296);
      glow.addColorStop(0, accent + "06");
      glow.addColorStop(0.51, accent + "14");
      glow.addColorStop(1, accent + "00");
      ctx.fillStyle = glow;
      ctx.fillRect(-300, -300, 600, 600);
      for (let r of [231, 250, 278]) {
        ctx.beginPath();
        ctx.setLineDash(r === 250 ? [1, 7] : []);
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = accent + (r === 250 ? "60" : "21");
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let i = 0; i < 120; i++) {
        ctx.rotate(Math.PI / 60);
        let big = i % 10 === 0;
        ctx.fillStyle = accent + (big ? "ac" : "48");
        ctx.fillRect(-0.65, 262, 1.3, big ? 11 : 4);
      }
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = accent;
        ctx.fillRect(-3, 275, 6, 6);
      }
      ctx.globalCompositeOperation = "lighter";
      const layers = c.eco ? 44 : 86,
        points = c.eco ? 112 : 206;
      const gradient = ctx.createLinearGradient(-115, -170, 95, 170);
      gradient.addColorStop(0, "#677fdc");
      gradient.addColorStop(0.37, accent);
      gradient.addColorStop(0.69, "#5794fa");
      gradient.addColorStop(1, accent);
      ctx.strokeStyle = gradient;
      const energy = reduced ? 0 : level * 32;
      for (let j = 0; j < layers; j++) {
        const u = j / (layers - 1),
          q = u * 6.2832;
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const a = (i / points) * 6.2831853;
          const r =
            153 +
            Math.cos(q) * 36 +
            Math.sin(3 * a + q + t) * 22 +
            Math.cos(2 * a - q - t * 0.84) * 16 +
            Math.sin(5 * a + q * 0.5 + t) * 7 +
            energy * (0.55 + Math.sin(7 * a + t * 3) * 0.45);
          const x = r * Math.cos(a) + Math.sin(q + t) * 9,
            y = r * Math.sin(a) + Math.cos(q - t) * 8;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.globalAlpha =
          (0.19 + 0.23 * Math.pow(Math.cos(q), 4)) * (c.eco ? 1.55 : 1);
        ctx.lineWidth = j % 9 === 0 ? 1.55 : 0.74;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 5; i++) {
        let a = t * 0.6 + i * 2.39;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 231, Math.sin(a) * 231, i % 2 ? 1.7 : 3.2, 0, 7);
        ctx.fillStyle = accent;
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      for (let i = -6; i <= 6; i++) {
        const h =
          (8 + Math.cos(i * 0.84) * 5 + Math.cos(i * 1.6 + t * 3) * 3) *
            (1.6 - Math.abs(i) / 7) +
          4 +
          (i === 0 ? 22 : 0) +
          energy * Math.abs(Math.sin(t * 7 + i));
        ctx.fillStyle = i % 2 ? "#e7fbff" : accent;
        ctx.beginPath();
        ctx.roundRect(i * 8 - 2, -h / 2, 4, h, 2);
        ctx.fill();
      }
      if (!rest && !reduced && !document.hidden)
        timer = setTimeout(render, c.eco ? 100 : 1000 / (small ? 14 : 20));
    }
    const restart = () => {
      clearTimeout(timer);
      render();
    };
    restart();
    preference.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    return () => {
      clearTimeout(timer);
      preference.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [c.reduce, c.eco, c.accent, status, small]);
  return (
    <div
      className={
        "core" + (rest && !c.eco && status === "Ready" ? " orbit" : "")
      }
    >
      <canvas aria-hidden="true" ref={ref} />
    </div>
  );
}
