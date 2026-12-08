// Boot and game loop. State machine: title, countdown, play, paused, goal, fulltime.
// ?shot=start|play|end&seed=N stages a screenshot scene.

import { BEST_KEY, STEP, MATCH_SECONDS, COUNTDOWN, TEAM_HOME, TEAM_AWAY, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_PASS, ACTION_SHOOT_START, ACTION_SHOOT_RELEASE, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_GOAL, SCREEN_FULLTIME } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {}
}

// Tiny WebAudio synthesis
const Audio = (() => {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  function play(freq, type, dur, vol, when = 0) {
    if (muted || !ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g).connect(ctx.destination);
    const t = ctx.currentTime + when;
    o.start(t);
    o.stop(t + dur);
  }
  return {
    init() { ensure(); },
    kick(power) { play(120 + power * 60, 'sine', 0.15, 0.15); },
    pass() { play(440, 'square', 0.08, 0.07); },
    goal() {
      play(523, 'triangle', 0.2, 0.15);
      play(659, 'triangle', 0.2, 0.1, 0.1);
      play(784, 'triangle', 0.3, 0.12, 0.2);
      play(1047, 'sine', 0.1, 0.08, 0.35);
    },
    whistle() { play(880, 'sine', 0.3, 0.1); },
    click() { play(800, 'sine', 0.02, 0.03); },
    mute(v) { muted = v; },
  };
})();

world.state.audio = Audio;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset(true);
    accumulator = 0;
    screen = SCREEN_COUNTDOWN;
    world.state.countdown = COUNTDOWN;
    world.state.countdownTimer = 0;
    world.state.phase = 'countdown';
    announce('Match starting...');
    Audio.whistle();
  }

  function resumePlay() {
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.state.phase = 'play';
      world.state.paused = false;
      announce('Playing.');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.click();
    if (click.x !== null) {
      world.state.input.clickX = click.x;
      world.state.input.clickY = click.y;
    }

    if (actions & ACTION_PASS) world.state.input.pass = true;
    if (actions & ACTION_SHOOT_START) world.state.input.shoot = 1;
    if (actions & ACTION_SHOOT_RELEASE) world.state.input.shoot = -performance.now();
    if (actions & ACTION_SWITCH) world.state.input.switch = true;

    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        world.state.phase = 'paused';
        world.state.paused = true;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        resumePlay();
      }
    }

    if (actions & ACTION_RESTART && (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME)) {
      startMatch();
    }

    if (actions & ACTION_MUTE) {
      Audio.mute(!world.state.muted);
      world.state.muted = !world.state.muted;
      announce(world.state.muted ? 'Muted.' : 'Unmuted.');
    }

    // Movement keys are read directly from input.direction()
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { left: false, right: false, up: false, down: false, sprint: false, pass: false, shoot: 0, tackle: false, switch: false, pause: false, mute: false, clickX: null, clickY: null });
      return;
    }
    if (screen === SCREEN_COUNTDOWN) {
      world.step(STEP, { left: false, right: false, up: false, down: false, sprint: false, pass: false, shoot: 0, tackle: false, switch: false, pause: false, mute: false, clickX: null, clickY: null });
      return;
    }
    if (screen === SCREEN_PAUSED) return;

    const dir = input.direction();
    const events = world.step(STEP, {
      left: dir.left,
      right: dir.right,
      up: dir.up,
      down: dir.down,
      sprint: dir.sprint,
      pass: world.state.input.pass,
      shoot: world.state.input.shoot,
      tackle: world.state.input.tackle,
      switch: world.state.input.switch,
      pause: false,
      mute: false,
      clickX: world.state.input.clickX,
      clickY: world.state.input.clickY,
    });

    world.state.input.pass = false;
    world.state.input.tackle = false;
    world.state.input.switch = false;
    world.state.input.clickX = null;
    world.state.input.clickY = null;

    if (events & 1) { // EVENT_GOAL
      screen = SCREEN_GOAL;
      world.state.phase = 'goal';
    } else if (events & 4) { // EVENT_FULLTIME
      screen = SCREEN_FULLTIME;
      world.state.phase = 'fulltime';
      Audio.whistle();
      announce(`Full time! ${TEAMS.home.name} ${world.state.score.home} - ${world.state.score.away} ${TEAMS.away.name}`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.phase = 'paused';
      world.state.paused = true;
      announce('Paused.');
    }
  });

  Audio.init();
  announce('Derby Senja. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();