import type { TurnEvent } from '../core/engine';

let context: AudioContext | undefined;
let master: GainNode | undefined;
let clock: number | undefined;
let bar = 0;
const chords = [[45, 55, 60, 64, 71], [41, 52, 57, 60, 67], [43, 53, 58, 62, 69], [40, 50, 56, 59, 65]];

function note(midi: number, when: number, duration: number, volume: number, shape: OscillatorType) {
  if (!context || !master) return;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = shape;
  oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  envelope.gain.setValueAtTime(.0001, when);
  envelope.gain.exponentialRampToValueAtTime(volume, when + .018);
  envelope.gain.exponentialRampToValueAtTime(.0001, when + duration);
  oscillator.connect(envelope).connect(master);
  oscillator.start(when);
  oscillator.stop(when + duration);
}

export function syncAudio(on: boolean, music: boolean) {
  if (on && !context) {
    try {
      context = new AudioContext();
      master = context.createGain();
      master.connect(context.destination);
    } catch { return; }
  }
  if (!context || !master) return;
  master.gain.setTargetAtTime(on && !document.hidden ? .5 : 0, context.currentTime, .02);
  if (on && !document.hidden) void context.resume().catch(() => undefined);
  window.clearInterval(clock);
  if (on && music && !document.hidden) {
    const playBar = () => {
      if (!context || context.state !== 'running') return;
      const notes = chords[bar++ % chords.length];
      const start = context.currentTime + .06;
      note(notes[0], start, 1.15, .12, 'sine');
      note(notes[0] + 7, start + 1.39, .70, .075, 'sine');
      notes.slice(1).forEach((value, i) => {
        note(value, start + .21 + i * .026, 1.9, .029, 'triangle');
      });
      note(notes[4] + 12, start + 1.8, .63, .027, 'sine');
    };
    playBar();
    clock = window.setInterval(playBar, 2670);
  }
}

export function playTurn(events: readonly TurnEvent[], enabled: boolean, moved: boolean) {
  if (!enabled || !context || context.state !== 'running') return;
  const now = context.currentTime;
  const tones = events.some(event => event.type === 'captured') ? [55, 50, 40]
    : events.some(event => event.type === 'escaped') ? [69, 72, 76, 83]
    : events.some(event => event.type === 'laser') ? [83, 83, 71]
    : events.some(event => event.type === 'camera') ? [77, 65]
    : events.some(event => event.type === 'seen') ? [57, 56]
    : events.some(event => event.type === 'creak') ? [42, 59, 45]
    : events.some(event => event.type === 'loot') ? [79, 84, 88]
    : events.some(event => event.type === 'blink') ? [62, 74]
    : events.some(event => event.type === 'decoy') ? [68, 61]
    : events.some(event => event.type === 'softstep') ? [64, 57]
    : events.some(event => event.type === 'mirror') ? [62, 67, 74]
    : events.some(event => event.type === 'passage') ? [46, 58, 65]
    : events.some(event => event.type === 'smoke') ? [51, 47]
    : events.some(event => event.type === 'jam') ? [73, 61, 49]
    : events.some(event => event.type === 'relay') ? [69, 57, 45]
    : moved ? [39] : [46];
  tones.forEach((value, i) => note(value, now + i * .075, tones.length === 1 ? .11 : .29, tones.length === 1 ? .07 : .13, 'triangle'));
}
