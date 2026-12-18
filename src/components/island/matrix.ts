/*
 * A dot-matrix display on a canvas: a grid of round "pixels" where each frame
 * you light some dots and leave the rest dim. The unlit grid is drawn once to an
 * offscreen canvas and copied in each frame, so only lit dots cost anything.
 */

export const COLORS = {
  off: "rgba(255,255,255,0.075)",
  dim: "rgba(255,255,255,0.3)",
  mid: "rgba(255,255,255,0.6)",
  on: "#f5f5f5",
  accent: "#f59e0b",
  accentDim: "rgba(245,158,11,0.45)",
  red: "#f87171",
  green: "#4ade80",
} as const;

export class Matrix {
  readonly cols: number;
  readonly rows: number;
  readonly cell: number;
  private ctx: CanvasRenderingContext2D;
  private base: HTMLCanvasElement;
  private lit = new Map<number, string>();

  constructor(canvas: HTMLCanvasElement, cols: number, rows: number, cell: number) {
    this.cols = cols;
    this.rows = rows;
    this.cell = cell;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cols * cell;
    const h = rows * cell;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    this.ctx = canvas.getContext("2d")!;
    this.ctx.scale(dpr, dpr);

    // Pre-render the unlit grid.
    this.base = document.createElement("canvas");
    this.base.width = canvas.width;
    this.base.height = canvas.height;
    const b = this.base.getContext("2d")!;
    b.scale(dpr, dpr);
    b.fillStyle = COLORS.off;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) this.circle(b, x, y);
    }
  }

  private circle(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const r = this.cell * 0.36;
    ctx.beginPath();
    ctx.arc(x * this.cell + this.cell / 2, y * this.cell + this.cell / 2, r, 0, Math.PI * 2);
    ctx.fill();
  }

  clear() {
    this.lit.clear();
  }

  /** Light one dot. Coordinates are rounded; off-grid dots are ignored. */
  set(x: number, y: number, color: string = COLORS.on) {
    const cx = Math.round(x);
    const cy = Math.round(y);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return;
    this.lit.set(cy * this.cols + cx, color);
  }

  /** Draw a sprite: rows of strings, "#" lit, anything else skipped. Top-left at (x, y). */
  sprite(x: number, y: number, rows: readonly string[], color: string = COLORS.on) {
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < rows[j].length; i++) {
        if (rows[j][i] === "#") this.set(x + i, y + j, color);
      }
    }
  }

  render() {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.cols * this.cell, this.rows * this.cell);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.base, 0, 0);
    ctx.restore();
    // Group by colour so fillStyle changes as little as possible.
    const byColor = new Map<string, number[]>();
    this.lit.forEach((color, idx) => {
      const list = byColor.get(color);
      if (list) list.push(idx);
      else byColor.set(color, [idx]);
    });
    byColor.forEach((indices, color) => {
      ctx.fillStyle = color;
      for (const idx of indices) this.circle(ctx, idx % this.cols, Math.floor(idx / this.cols));
    });
  }
}

/** Read and write a per-game best score. Storage can throw (private mode), so it's guarded. */
export function readBest(id: string): number {
  try {
    return Number(window.localStorage.getItem(`island-best-${id}`)) || 0;
  } catch {
    return 0;
  }
}

export function writeBest(id: string, score: number) {
  try {
    window.localStorage.setItem(`island-best-${id}`, String(score));
  } catch {
    // ignore
  }
}
