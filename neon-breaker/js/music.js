// A small step sequencer. Layers join in as the combo grows; Overdrive adds a lead.
const STEP_TIME = 60 / 122 / 4;
const BASS = [0, 0, 12, 0, 0, 12, 0, 7, -4, -4, 8, -4, -2, 10, -2, 5];
const LEAD = [24, 0, 27, 31, 0, 27, 34, 0, 31, 0, 27, 24, 0, 26, 27, 0];

export class Music {
  constructor(sound) {
    this.sound = sound;
    this.reset();
  }

  reset() {
    this.clock = 0;
    this.i = 0;
  }

  update(dt, { combo, drive, danger }) {
    this.clock += dt;
    if (this.clock < STEP_TIME) return;
    this.clock %= STEP_TIME;
    const { sound } = this;
    const i = this.i++ % 16;
    const bar = Math.floor(this.i / 16) % 2;
    if (i % 4 === 0) sound.tone(130, { to: 42, dur: 0.13, vol: 0.2 });
    if (combo > 5 && i % 4 === 2) sound.noise({ dur: 0.04, freq: 9000, vol: 0.06 });
    if (combo > 20 && i % 8 === 4) sound.noise({ dur: 0.12, freq: 3200, vol: 0.09 });
    if (i % 2 === 0 || combo > 12) sound.tone(55 * 2 ** ((BASS[i] + (bar ? 0 : 3)) / 12), { dur: 0.1, type: 'triangle', vol: 0.12 });
    if (drive && LEAD[i]) sound.tone(110 * 2 ** (LEAD[i] / 12), { dur: 0.11, type: 'square', vol: 0.035 });
    if (danger && i % 8 === 0) sound.tone(620, { to: 580, dur: 0.09, type: 'square', vol: 0.04 });
  }
}
