/** Sabit adımlı döngü: 60, 90 ya da 120 Hz ekranda oyun aynı hızda akar. */
export class FixedLoop {
  private acc = 0;
  constructor(readonly step: number, private maxFrame: number, private tick: (dt: number) => void) {}
  /** Çizim için ara değer (0..1) döner. */
  advance(frame: number): number {
    this.acc += Math.min(frame, this.maxFrame);
    while (this.acc >= this.step - 1e-9) { this.tick(this.step); this.acc -= this.step; }
    return Math.max(0, this.acc / this.step);
  }
  reset() { this.acc = 0; }
}
