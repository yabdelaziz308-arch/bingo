import { make } from './board';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const SOUND_KEY = 'bingo-sound';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Motion ----------

export function enter(el: HTMLElement): void {
  if (calm()) return;
  el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], {
    duration: 320,
    easing: EASE,
  });
}

/** Runs a change, then slides the element from where another one was. */
export function moveFrom(from: DOMRect, el: HTMLElement): void {
  if (calm()) return;
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  el.animate(
    [
      {
        transformOrigin: '0 0',
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`,
      },
      { transformOrigin: '0 0', transform: 'none' },
    ],
    { duration: 420, easing: EASE },
  );
}

export function rollIn(ball: HTMLElement): void {
  if (calm()) return;
  ball.animate(
    [
      { transform: 'translateY(-90%) rotate(-200deg)', opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 520, easing: EASE },
  );
}

export function shake(el: HTMLElement): void {
  if (calm()) return;
  el.animate(
    [0, -6, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 260, easing: 'ease-out' },
  );
}

/** Spills bingo balls down the table. */
export function celebrate(items: string[]): void {
  if (calm()) return;
  const layer = make('div', 'spill');
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const falls = Array.from({ length: 26 }, (_, i) => {
    const ball = make('div', i % 3 ? 'ball' : 'ball lime');
    const size = 44 + Math.random() * 52;
    ball.append(make('span', '', items[i % items.length]));
    ball.style.cssText = `left:${Math.random() * 100}%;--ball:${size}px`;
    ball.dataset.text = 'medium';
    layer.append(ball);
    const spin = (Math.random() - 0.5) * 900;
    return ball.animate(
      [
        { transform: 'translate(-50%, -120%) rotate(0deg)' },
        { transform: `translate(${(Math.random() - 0.5) * 260}px, calc(100vh + 120%)) rotate(${spin}deg)` },
      ],
      { duration: 1500 + Math.random() * 1200, delay: Math.random() * 500, easing: 'cubic-bezier(0.4, 0, 0.9, 0.6)', fill: 'both' },
    ).finished;
  });
  void Promise.allSettled(falls).then(() => layer.remove());
}

// ---------- Sound ----------

let soundOn = true;
try {
  soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
} catch {
  // Storage can be blocked. Sound just starts on.
}
let audio: AudioContext | undefined;

export const isSoundOn = () => soundOn;

export function toggleSound(): void {
  soundOn = !soundOn;
  try {
    localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
  } catch {
    // Not remembered, but it still works for this visit.
  }
  play('stamp');
}

type Sound = 'stamp' | 'ball' | 'wrong' | 'win' | 'lose';
/** Notes as [start pitch, end pitch, delay, length]. */
const NOTES: Record<Sound, [number, number, number, number][]> = {
  stamp: [[230, 90, 0, 0.12]],
  ball: [[420, 380, 0, 0.06]],
  wrong: [[170, 140, 0, 0.16]],
  win: [[523, 523, 0, 0.16], [659, 659, 0.12, 0.16], [784, 784, 0.24, 0.16], [1047, 1047, 0.36, 0.4]],
  lose: [[330, 320, 0, 0.2], [262, 247, 0.18, 0.35]],
};

export function play(sound: Sound): void {
  if (!soundOn || typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  void audio.resume();
  for (const [from, to, delay, length] of NOTES[sound]) {
    const at = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(to, at + length);
    volume.gain.setValueAtTime(0.18, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + length);
  }
}
