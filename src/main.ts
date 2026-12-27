import '@fontsource-variable/baloo-bhaijaan-2/index.css';
import './style.css';
import { Board, make, textSize } from './board';
import { computerPick, overlooksBall } from './computer';
import { celebrate, enter, isSoundOn, moveFrom, play, rollIn, shake, toggleSound } from './effects';
import { buildPreview, buildPrint } from './print';
import {
  getProgress, getWinner, makePool, newCard, parseWords, putBack, shuffled, swap, wordsNeeded,
  type Card, type Winner, type WinRule,
} from './rules';
import { cleanSettings, loadSettings, saveSettings, WIN_LABEL, type Level, type Settings } from './settings';
import { fillTiles } from './setup';

type Player = 'you' | 'computer';
type Screen = 'setup' | 'choose' | 'play' | 'print';
/** Whose move it is. 'caller' means balls are drawn at random. */
type Turn = Player | 'caller' | 'over';

const SCREENS: Screen[] = ['setup', 'choose', 'play', 'print'];
const COMPUTER_DELAY = 1000;
/** Milliseconds. A ball stays up for its BALL_TIME, or until you ask for the next one. */
const TICK = 100;
const READY_TIME = 1500;
const BALL_TIME: Record<Level, number> = { easy: 8000, normal: 5000 };
const AFTER_STAMP_TIME = 1200;
/** How long the computer takes to call bingo once its card is done. */
const CLAIM_TIME = 3000;
const OPTION_COUNT = 4;
const TRAIL_LENGTH = 6;
const MAX_PRINT = 100;

const END_MESSAGE: Record<Winner, string> = {
  you: 'Bingo! You win.',
  computer: 'The computer got bingo first.',
  draw: "Bingo for both of you. It's a draw.",
};
const HOW_TO: Record<WinRule, string> = {
  lines: 'Each full row, column or diagonal stamps a letter. Stamp all of BINGO first to win.',
  row: 'Find each ball on your card and tap it before time runs out. Fill a row from side to side, then press BINGO!',
  corners: 'Find each ball on your card and tap it before time runs out. Fill all four corners, then press BINGO!',
  full: 'Find each ball on your card and tap it before time runs out. Fill the whole card, then press BINGO!',
};

function find<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

const statusEl = find('status');
const ballEl = find('ball');
const trailEl = find('trail');
const playEl = find('play');
const wordsInput = find<HTMLTextAreaElement>('words');
const printCount = find<HTMLInputElement>('print-count');
const bingoButton = find('bingo');
const nextButton = find('next');
const pauseButton = find('pause');
const againButton = find('again');
const soundButton = find('sound');

const score: Record<Winner, number> = { you: 0, computer: 0, draw: 0 };
let settings = loadSettings();
let pool: string[] = [];
let text = '';
let options: Card[] = [];
let chosen = 0;
let picked: number | null = null;

let cards: Record<Player, Card> = { you: [], computer: [] };
let turn: Turn = 'over';
let queue: string[] = [];
let calls: string[] = [];
/** What is stamped on the computer's card. In the 5 lines game this is every call. */
let called = new Set<string>();
/** What is stamped on your card. When balls are drawn, only the ones you tapped. */
let stamped = new Set<string>();
let youStart = true;
let turnTimer: number | undefined;
let clock: number | undefined;
let paused = false;
let ballLeft = 0;
let claimLeft: number | null = null;

const mineBoard = new Board(tapToSwap);
const youBoard = new Board(tapToCall);
const computerBoard = new Board();
find('mine').append(mineBoard.el);
find('you').append(youBoard.el);
find('computer').append(computerBoard.el);

/** Keeps right-to-left words from reordering the sentence around them. */
const quote = (item: string) => (settings.content === 'words' ? `\u2068${item}\u2069` : item);

function show(screen: Screen, focus?: HTMLElement): void {
  for (const name of SCREENS) find(name).hidden = name !== screen;
  find('leave').hidden = screen !== 'play';
  find('score').hidden = screen !== 'play';
  document.body.dataset.screen = screen;
  scrollTo(0, 0);
  enter(find(screen));
  (focus ?? find(`${screen}-title`)).focus({ preventScroll: true });
}

// ---------- Setup ----------

function changeSettings(change: Partial<Settings>): void {
  settings = cleanSettings({ ...settings, ...change });
  saveSettings(settings);
  renderSetup();
}

function renderSetup(): void {
  const active = document.activeElement;
  const focused = active instanceof HTMLInputElement && active.type === 'radio' ? active : null;
  fillTiles({ win: find('win-tiles'), size: find('size-tiles'), content: find('content-tiles'), level: find('level-tiles') }, settings, changeSettings);
  if (focused) document.querySelector<HTMLInputElement>(`input[name="${focused.name}"]:checked`)?.focus();
  renderWords();
}

function renderWords(): void {
  const usesWords = settings.content === 'words';
  const have = parseWords(settings.words).length;
  const missing = usesWords ? Math.max(0, wordsNeeded(settings) - have) : 0;
  find('words-field').hidden = !usesWords;
  const count = find('words-count');
  count.classList.toggle('problem', missing > 0);
  count.textContent = missing
    ? `You have ${have}. Add ${missing} more to play this game.`
    : `${have} different words, enough for this game.`;
  for (const id of ['to-choose', 'to-print']) find<HTMLButtonElement>(id).disabled = missing > 0;
}

function newPool(): void {
  pool = makePool(settings, settings.content, parseWords(settings.words));
  text = textSize(pool);
}

// ---------- Choosing a card ----------

function deal(): void {
  newPool();
  options = Array.from({ length: OPTION_COUNT }, () => newCard(pool, settings.size));
  chosen = 0;
  picked = null;
  renderHand();
}

function tapToSwap(position: number): void {
  if (picked === null) {
    picked = position;
  } else {
    swap(options[chosen], position, picked);
    picked = null;
  }
  renderMine();
}

function take(option: number, from: HTMLElement): void {
  const fromRect = from.getBoundingClientRect();
  const mineRect = mineBoard.el.getBoundingClientRect();
  // The two cards trade places, so the others stay where they are.
  swap(options, chosen, option);
  picked = null;
  play('ball');
  renderHand();
  moveFrom(fromRect, mineBoard.el);
  const returned = find('others').children[option - 1] as HTMLElement;
  moveFrom(mineRect, returned);
  returned.focus({ preventScroll: true });
}

function renderMine(): void {
  mineBoard.update({ game: settings, card: options[chosen], text, picked });
}

function renderHand(): void {
  renderMine();
  const others = options.slice(1).map((card, i) => {
    const board = new Board();
    board.update({ game: settings, card, text });
    const button = make('button', 'other');
    button.type = 'button';
    button.setAttribute('aria-label', `Take card ${i + 2}`);
    button.append(board.el);
    button.addEventListener('click', () => take(i + 1, button));
    return button;
  });
  const dealButton = make('button', 'deal', 'Deal four new cards');
  dealButton.type = 'button';
  dealButton.id = 'deal';
  dealButton.addEventListener('click', () => {
    deal();
    enter(find('mine'));
    enter(find('others'));
    find('deal').focus();
  });
  find('others').replaceChildren(...others, dealButton);
}

// ---------- Playing ----------

function start(): void {
  stopTimers();
  cards = { you: options[chosen], computer: newCard(pool, settings.size) };
  calls = [];
  called = new Set();
  // Taking turns marks both cards, so they share one set.
  stamped = settings.win === 'lines' ? called : new Set();
  ballEl.replaceChildren();
  trailEl.replaceChildren();

  if (settings.win !== 'lines') {
    turn = 'caller';
    queue = shuffled(pool);
    paused = false;
    claimLeft = null;
    ballLeft = READY_TIME;
    clock = setInterval(tick, TICK);
    show('play', statusEl);
    render('Get ready…');
    return;
  }
  show('play', statusEl);
  if (youStart) {
    turn = 'you';
    render(settings.content === 'words' ? 'You start. Tap a word to call it.' : 'You start. Tap a number to call it.');
  } else {
    computerTurn('The computer starts.');
  }
  youStart = !youStart;
}

function computerTurn(message: string): void {
  turn = 'computer';
  render(message);
  turnTimer = setTimeout(() => {
    const item = computerPick(cards.computer, settings.size, called, settings.level === 'easy');
    if (!call(item)) {
      turn = 'you';
      render(`Computer called ${quote(item)}. Your turn.`);
    }
  }, COMPUTER_DELAY);
}

function tapToCall(position: number): void {
  const item = cards.you[position];
  if (turn === 'caller') return stampBall(item, position);
  if (turn !== 'you' || called.has(item)) return;
  if (!call(item)) computerTurn(`You called ${quote(item)}. Computer is choosing…`);
}

/** Runs the clock for the ball on show and for the computer's bingo call. */
function tick(): void {
  if (paused) return;
  if (claimLeft !== null) {
    // No more balls now: this one is your last chance.
    claimLeft -= TICK;
    if (claimLeft <= 0) return finish('computer');
  } else {
    ballLeft -= TICK;
    if (ballLeft <= 0) drawNext();
  }
  const share = claimLeft === null ? ballLeft / BALL_TIME[settings.level] : claimLeft / CLAIM_TIME;
  ballEl.style.setProperty('--left', String(Math.max(0, share)));
}

function isDone(who: Player): boolean {
  const { done, needed } = getProgress(cards[who], settings, who === 'you' ? stamped : called);
  return done >= needed;
}

function drawNext(): void {
  if (turn !== 'caller' || claimLeft !== null) return;
  if (paused) setPaused(false);
  const before = calls[0];
  const missed = before !== undefined && cards.you.includes(before) && !stamped.has(before);
  // The computer can overlook a ball too, in easy mode.
  const overlooked = before !== undefined && cards.computer.includes(before) && !called.has(before);
  if (missed || overlooked) putBack(queue, before);
  ballLeft = BALL_TIME[settings.level];
  const item = queue.pop();
  if (item === undefined) return;

  if (!overlooksBall(settings.level === 'easy')) called.add(item);
  calls.unshift(item);
  showBall();
  play('ball');
  if (isDone('computer')) {
    claimLeft = CLAIM_TIME;
    render(`${quote(item)}. The computer is about to call bingo!`);
  } else if (stamped.has(item)) {
    // Back again because the computer overlooked it.
    ballLeft = AFTER_STAMP_TIME;
    render(`${quote(item)} again. You already have it.`);
  } else if (missed) render(`You missed ${quote(before)}. Now find ${quote(item)}.`);
  else render(`Find ${quote(item)}.`);
}

function stampBall(item: string, position: number): void {
  if (paused || stamped.has(item)) return;
  if (item !== calls[0]) {
    play('wrong');
    shake(youBoard.el.querySelectorAll<HTMLElement>('.cell')[position]);
    render(calls[0] === undefined ? 'Wait for the first ball.' : `That's ${quote(item)}. Find ${quote(calls[0])}.`);
    return;
  }
  stamped.add(item);
  ballLeft = Math.min(ballLeft, AFTER_STAMP_TIME);
  play('stamp');
  render(isDone('you') ? 'Your card is done. Press BINGO!' : `Got ${quote(item)}.`);
}

function claim(): void {
  if (turn !== 'caller' || paused) return;
  if (isDone('you')) return finish('you');
  const { done, needed } = getProgress(cards.you, settings, stamped);
  play('wrong');
  shake(bingoButton);
  render(`Not yet. You have ${done} of ${needed}.`);
}

function setPaused(value: boolean): void {
  paused = value;
  const ball = calls[0];
  if (paused) render('Paused.');
  else if (ball === undefined) render('Get ready…');
  else render(stamped.has(ball) ? `Got ${quote(ball)}.` : `Find ${quote(ball)}.`);
}

/** Marks an item on both cards. Returns true if that ended the game. */
function call(item: string): boolean {
  called.add(item);
  calls.unshift(item);
  showBall();
  const winner = getWinner(cards.you, cards.computer, settings, called);
  if (!winner) {
    play('stamp');
    return false;
  }
  finish(winner);
  return true;
}

function finish(winner: Winner): void {
  stopTimers();
  turn = 'over';
  score[winner]++;
  render(END_MESSAGE[winner]);
  againButton.focus({ preventScroll: true });
  if (winner === 'computer') {
    play('lose');
  } else {
    play('win');
    celebrate(calls);
  }
}

function makeBall(item: string): HTMLElement {
  const ball = make('div', 'ball');
  const label = make('span', '', item);
  label.dir = 'auto';
  ball.dataset.text = textSize([item]);
  ball.append(label);
  return ball;
}

function showBall(): void {
  const ball = makeBall(calls[0]);
  ballEl.replaceChildren(ball);
  rollIn(ball);
  trailEl.replaceChildren(...calls.slice(1, TRAIL_LENGTH + 1).map(makeBall));
}

function stopTimers(): void {
  clearTimeout(turnTimer);
  clearInterval(clock);
}

function render(message?: string): void {
  if (message) statusEl.textContent = message;
  const over = turn === 'over';
  const last = calls[0] ?? null;
  playEl.classList.toggle('over', over);
  playEl.dataset.turn = turn;
  youBoard.update({
    game: settings, card: cards.you, text, called: stamped, last: settings.win === 'lines' ? last : null, strip: true,
    isDisabled: (item) => stamped.has(item) || !(turn === 'you' || (turn === 'caller' && !paused)),
  });
  computerBoard.update({ game: settings, card: cards.computer, text, called, last, strip: true, faceDown: !over });

  for (const button of [bingoButton, nextButton, pauseButton]) button.hidden = turn !== 'caller';
  bingoButton.classList.toggle('ready', isDone('you'));
  nextButton.toggleAttribute('disabled', claimLeft !== null);
  pauseButton.textContent = paused ? 'Continue' : 'Pause';
  playEl.classList.toggle('paused', paused && !over);
  againButton.hidden = !over;
  find('change').hidden = !over;
  find('leave').hidden = over;
  const total = `You ${score.you}, computer ${score.computer}, draws ${score.draw}`;
  find('score').textContent = total;
  find('score').hidden = over;
  find('how-to').textContent = over ? `Score so far: ${total}` : HOW_TO[settings.win];
}

// ---------- Printing ----------

function readPrintCount(): number {
  return Math.min(MAX_PRINT, Math.max(1, Math.round(Number(printCount.value)) || 1));
}

function openPrint(): void {
  newPool();
  const size = `${settings.size} × ${settings.size}`;
  const content = settings.content === 'words' ? 'your words' : 'numbers';
  find('print-summary').textContent =
    `${size} cards with ${content}. To win: ${WIN_LABEL[settings.win].toLowerCase()}. Four to a page, plus a call list.`;
  buildPreview(find('print-preview'), settings, pool, readPrintCount());
  show('print');
}

function printCards(): void {
  const count = readPrintCount();
  printCount.value = String(count);
  buildPrint(find('print-area'), settings, pool, count);
  window.print();
}

// ---------- Buttons ----------

function backToSetup(): void {
  stopTimers();
  turn = 'over';
  show('setup');
}

function openChoose(): void {
  deal();
  show('choose');
}

function renderSound(): void {
  soundButton.textContent = isSoundOn() ? 'Sound on' : 'Sound off';
}

wordsInput.value = settings.words;
wordsInput.addEventListener('input', () => {
  settings = { ...settings, words: wordsInput.value };
  saveSettings(settings);
  renderWords();
});
find('to-choose').addEventListener('click', openChoose);
find('to-print').addEventListener('click', openPrint);
find('start').addEventListener('click', start);
bingoButton.addEventListener('click', claim);
nextButton.addEventListener('click', drawNext);
pauseButton.addEventListener('click', () => setPaused(!paused));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && turn === 'caller') setPaused(true);
});
againButton.addEventListener('click', openChoose);
find('change').addEventListener('click', backToSetup);
find('leave').addEventListener('click', backToSetup);
find('print-now').addEventListener('click', printCards);
printCount.addEventListener('input', () => buildPreview(find('print-preview'), settings, pool, readPrintCount()));
for (const button of document.querySelectorAll('[data-back]')) button.addEventListener('click', backToSetup);
soundButton.addEventListener('click', () => {
  toggleSound();
  renderSound();
});
renderSound();
renderSetup();
document.body.dataset.screen = 'setup';
find('leave').hidden = true;
find('score').hidden = true;
