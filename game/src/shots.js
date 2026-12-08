// Deterministic screenshot scenes for ?shot=start|play|end&seed=1

import { FIELD, STEP } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_FULLTIME } from './render.js';

export function stageShot(name, world) {
  world.reset();

  if (name !== 'play' && name !== 'end') {
    // Start: kickoff formation, ball at centre, 0-0, 2:00
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    // Play: mid-match, a pass travelling, score 1-0, clock ~1:12, stamina visible
    // We'll run the simulation briefly to get a natural looking pass
    const targetSteps = Math.floor(60 * STEP * 1000); // very short sim
    for (let i = 0; i < targetSteps; i++) {
      world.step(STEP, {
        left: false, right: false, up: false, down: false, sprint: false,
        pass: false, shoot: 0, tackle: false, switch: false, pause: false, mute: false,
        clickX: null, clickY: null
      });
    }
    // Force the state to match the spec
    world.state.score = { home: 1, away: 0 };
    world.state.clock = 72; // 1:12
    world.state.phase = 'play';
    world.state.ball.carrier = null;
    world.state.ball.x = FIELD.width * 0.55;
    world.state.ball.y = FIELD.height * 0.45;
    world.state.ball.vx = 440;
    world.state.ball.vy = -100;
    world.state.ball.rising = 0;
    world.state.ball.trail = [];
    world.state.players[0].stamina = 68;
    world.state.players[0].active = true;
    world.state.activeIndex = 0;
    return { screen: SCREEN_PLAY, best: 1 };
  }

  if (name === 'end') {
    // End: full time, final score 2-1, FULL TIME overlay + Play again
    world.state.score = { home: 2, away: 1 };
    world.state.clock = 0;
    world.state.phase = 'fulltime';
    world.state.ball.x = FIELD.width / 2;
    world.state.ball.y = FIELD.height / 2;
    world.state.ball.vx = world.state.ball.vy = 0;
    return { screen: SCREEN_FULLTIME, best: 2 };
  }
}