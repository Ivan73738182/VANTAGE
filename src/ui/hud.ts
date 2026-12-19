import { el } from './dom';

/** Minimal HUD for this stage: ammo, team scores, pause overlay. */
export class Hud {
  private readonly mag = el('ammo-mag');
  private readonly reserve = el('ammo-res');
  private readonly scoreWhite = el('score-white');
  private readonly scoreYellow = el('score-yellow');
  private lastMag = -1;
  private lastRes = -1;

  setAmmo(mag: number, res: number): void {
    if (mag !== this.lastMag) {
      this.mag.textContent = String(mag);
      this.lastMag = mag;
    }
    if (res !== this.lastRes) {
      this.reserve.textContent = String(res);
      this.lastRes = res;
    }
  }

  setScore(white: number, yellow: number): void {
    this.scoreWhite.textContent = String(white);
    this.scoreYellow.textContent = String(yellow);
  }
}
