const clamp = (x) => Math.max(0, Math.min(1, x));
export function classify(p) {
  const dist = (i, j) => Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y);
  const fingers = [8, 12, 16, 20].map(
    (i) => dist(i, 0) > dist(i - 2, 0) * 1.12,
  );
  const shape = fingers.map(Number).join("");
  if (dist(4, 8) < dist(5, 17) * 0.32) return "pinch";
  return (
    {
      1111: "palm",
      "0000": "fist",
      1100: "victory",
      1000: "point",
      "0111": "scroll",
    }[shape] || "rest"
  );
}
export class Gesture {
  constructor(send) {
    this.send = send;
  }
  reset() {
    if (this.held) this.send("up");
    this.held = false;
    this.pose = null;
    this.x = null;
    this.fired = false;
  }
  frame(pose, x, y, t, c) {
    if (!pose) {
      this.reset();
      return;
    }
    if (this.pose !== pose) {
      if (this.held) {
        this.send("up");
        this.held = false;
      }
      this.pose = pose;
      this.since = t;
      this.fired = false;
      this.startY = y;
    }
    const margin = c.margin / 100,
      f = this.x == null ? 0 : c.smooth / 100;
    this.x =
      (this.x || 0) * f + clamp((1 - x - margin) / (1 - 2 * margin)) * (1 - f);
    this.y =
      (this.y || 0) * f + clamp((y - margin) / (1 - 2 * margin)) * (1 - f);
    if (c.pointer && ["point", "pinch"].includes(pose))
      this.send("move", this.x, this.y);
    if (t - this.since < c.dwell) return;
    if (pose === "scroll" && c.scroll && Math.abs(y - this.startY) > 0.035) {
      this.send("scroll", 0, Math.sign(this.startY - y));
      this.startY = y;
    }
    if (this.fired) return;
    if (pose === "pinch" && c.pinch && c.pointer) {
      this.send("down");
      this.held = true;
    }
    if (["palm", "fist", "victory"].includes(pose) && c[pose] !== "Off")
      this.send(pose);
    this.fired = true;
  }
}
