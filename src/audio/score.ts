import type { TurnEvent } from '../core/engine';
import type { Settings } from '../persistence/save';

let context: AudioContext | undefined;
let effectsGain: GainNode | undefined;
let musicGain: GainNode | undefined;
type Scene = 'title' | 'heist';
let currentTrack: Scene | undefined;
let musicEnabled = false;
let playingDefeat = false;
const tracks = {
  title: { ogg: './audio/after-hours.ogg', aac: './audio/after-hours.m4a' },
  heist: { ogg: './audio/under-glass.ogg', aac: './audio/under-glass.m4a' },
};
const music = document.getElementById('background-music') as HTMLAudioElement;
const defeat = document.getElementById('defeat-music') as HTMLAudioElement;
const codec = music.canPlayType('audio/mp4; codecs="mp4a.40.2"') ? 'aac' : 'ogg';

function finishDefeat() {
  playingDefeat = false;
  if (musicEnabled && !document.hidden) void music.play().catch(() => undefined);
}

defeat.addEventListener('ended', finishDefeat);

function note(midi: number, when: number, duration: number, volume: number, shape: OscillatorType) {
  if (!context || !effectsGain) return;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = shape;
  oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  envelope.gain.setValueAtTime(.0001, when);
  envelope.gain.exponentialRampToValueAtTime(volume, when + .018);
  envelope.gain.exponentialRampToValueAtTime(.0001, when + duration);
  oscillator.connect(envelope).connect(effectsGain);
  oscillator.start(when);
  oscillator.stop(when + duration);
}

export function syncAudio(settings: Settings, scene: Scene) {
  const on = settings.sound && !document.hidden;
  musicEnabled = on && settings.music && settings.musicVolume > 0;
  if (on && !context) {
    try {
      context = new AudioContext();
      effectsGain = context.createGain();
      musicGain = context.createGain();
      effectsGain.connect(context.destination);
      musicGain.connect(context.destination);
      context.createMediaElementSource(music).connect(musicGain);
      context.createMediaElementSource(defeat).connect(musicGain);
    } catch { return; }
  }
  if (!context || !effectsGain || !musicGain) return;
  effectsGain.gain.setTargetAtTime(on ? .7 * settings.effectsVolume / 100 : 0, context.currentTime, .02);
  musicGain.gain.setTargetAtTime(on ? .55 * settings.musicVolume / 100 : 0, context.currentTime, .02);
  if (on) void context.resume().catch(() => undefined);
  if (!musicEnabled || scene !== 'heist') {
    defeat.pause();
    playingDefeat = false;
  }
  if (!musicEnabled) {
    music.pause();
    return;
  }
  if (scene !== currentTrack) {
    music.src = tracks[scene][codec];
    currentTrack = scene;
  }
  if (music.paused && !playingDefeat) void music.play().catch(() => undefined);
}

export function playTurn(events: readonly TurnEvent[], enabled: boolean, moved: boolean) {
  if (!enabled || !context || context.state !== 'running') return;
  const captured = events.some(event => event.type === 'captured');
  if (captured && musicEnabled) {
    if (!defeat.getAttribute('src')) defeat.src = codec === 'aac' ? './audio/lights-out.m4a' : './audio/lights-out.ogg';
    defeat.currentTime = 0;
    playingDefeat = true;
    music.pause();
    void defeat.play().catch(finishDefeat);
    return;
  }
  const now = context.currentTime;
  const tones = captured ? [57, 53, 50]
    : events.some(event => event.type === 'escaped') ? [69, 72, 76, 83]
    : events.some(event => event.type === 'laser') ? [83, 83, 71]
    : events.some(event => event.type === 'camera') ? [77, 65]
    : events.some(event => event.type === 'seen') ? [57, 56]
    : events.some(event => event.type === 'creak') ? [42, 59, 45]
    : events.some(event => event.type === 'pressure') ? [84, 79]
    : events.some(event => event.type === 'gangway') ? [45, 52, 57]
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
