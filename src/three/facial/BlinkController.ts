/** A clock-only eyelid layer: never owns or resets an emotional expression. */
export class BlinkController {
  durationMs = 140;
  interval = 4;
  automatic = false;
  active = false;
  variation = 0;
  phase = 0;
  private cycle = 0;
  private started = 0;
  private until = 0;
  private next = Infinity;
  start(now: number) { this.started = now; this.until = now + this.durationMs / 1000; this.active = true; }
  cancel() { this.active = false; this.until = 0; }
  configure(automatic: boolean, seconds: number, now: number) {
    this.automatic = automatic;
    this.interval = Number.isFinite(seconds) ? Math.max(1, Math.min(15, seconds)) : 4;
    this.next = automatic ? now + this.interval * (1 + this.variation * Math.sin(this.phase + ++this.cycle * 2.4)) : Infinity;
    if (!automatic) this.cancel();
  }
  setDuration(milliseconds: number, now: number) {
    this.durationMs = Number.isFinite(milliseconds) ? Math.max(60, Math.min(600, Math.round(milliseconds))) : 140;
    if (this.active) { this.until = this.started + this.durationMs / 1000; if (now >= this.until) this.cancel(); }
  }
  tick(now: number, supported: boolean, heldClosed: boolean) {
    if (this.active && now >= this.until) this.cancel();
    if (this.automatic && now >= this.next) {
      this.next = now + this.interval * (1 + this.variation * Math.sin(this.phase + ++this.cycle * 2.4));
      if (supported && !heldClosed) this.start(now);
    }
  }
}
