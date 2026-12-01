// 손글씨 패드: 마우스/터치/펜 모두 지원, 색·굵기·지우개·되돌리기
export class DrawPad {
  constructor(canvas, onChange) {
    this.c = canvas;
    this.ctx = canvas.getContext("2d");
    this.strokes = [];
    this.cur = null;
    this.color = "#222222";
    this.size = 6;
    this.erase = false;
    this.onChange = onChange || (() => {});
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (e) => this.down(e));
    canvas.addEventListener("pointermove", (e) => this.move(e));
    canvas.addEventListener("pointerup", () => this.up());
    canvas.addEventListener("pointercancel", () => this.up());
    canvas.addEventListener("pointerleave", () => this.up());
  }
  pos(e) {
    const r = this.c.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * this.c.width) / r.width,
      ((e.clientY - r.top) * this.c.height) / r.height,
    ];
  }
  down(e) {
    e.preventDefault();
    try { this.c.setPointerCapture(e.pointerId); } catch {}
    this.cur = { color: this.color, size: this.size, erase: this.erase, pts: [this.pos(e)] };
    this.strokes.push(this.cur);
    this.drawStroke(this.cur);
  }
  move(e) {
    if (!this.cur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      const p = this.pos(ev);
      const last = this.cur.pts[this.cur.pts.length - 1];
      this.cur.pts.push(p);
      this.segment(this.cur, last, p);
    }
  }
  up() {
    if (!this.cur) return;
    this.cur = null;
    this.onChange();
  }
  style(s) {
    const ctx = this.ctx;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = s.size;
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
  }
  segment(s, a, b) {
    this.style(s);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  drawStroke(s) {
    this.style(s);
    const ctx = this.ctx;
    const [x, y] = s.pts[0];
    if (s.pts.length === 1) {
      ctx.beginPath();
      ctx.arc(x, y, s.size / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i][0], s.pts[i][1]);
    ctx.stroke();
  }
  redraw() {
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.clearRect(0, 0, this.c.width, this.c.height);
    for (const s of this.strokes) this.drawStroke(s);
    this.ctx.globalCompositeOperation = "source-over";
  }
  undo() { this.strokes.pop(); this.redraw(); this.onChange(); }
  clear() { this.strokes = []; this.redraw(); this.onChange(); }
  isEmpty() { return !this.strokes.some((s) => !s.erase); }

  /** 이미지(dataURL)로 내보내기. 너무 크면 품질/크기를 줄여 maxChars 이하로 맞춤 */
  export(maxChars) {
    if (this.isEmpty()) return "";
    const tries = [
      [this.c, "image/webp", 0.85],
      [this.c, "image/webp", 0.6],
    ];
    for (const [cv, type, q] of tries) {
      const url = cv.toDataURL(type, q);
      if (url.startsWith("data:image/webp") && url.length <= maxChars) return url;
    }
    // webp 미지원(사파리 일부) 또는 여전히 큰 경우 → 크기를 줄여 png/webp
    for (const scale of [1, 0.75, 0.5]) {
      const t = document.createElement("canvas");
      t.width = Math.round(this.c.width * scale);
      t.height = Math.round(this.c.height * scale);
      t.getContext("2d").drawImage(this.c, 0, 0, t.width, t.height);
      for (const type of ["image/webp", "image/png"]) {
        const url = t.toDataURL(type, 0.7);
        if ((url.startsWith("data:image/webp") || url.startsWith("data:image/png")) && url.length <= maxChars) return url;
      }
    }
    return null; // 너무 복잡한 그림
  }
}
