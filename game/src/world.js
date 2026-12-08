// The soccer match: pitch, two teams of 3, ball physics, goals, clock, stamina.
// step() advances one fixed step and returns event flags. No drawing, no browser.

import { FIELD, TEAMS, TEAM_HOME, TEAM_AWAY, MATCH_SECONDS, COUNTDOWN, PLAYER, BALL, AI, GOAL, STEP } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_KICKOFF = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_TACKLE = 8;
export const EVENT_PASS = 16;
export const EVENT_SHOT = 32;

const HOME_FORMATION = [
  { x: 0.20, y: 0.50, number: 1 }, // GK
  { x: 0.45, y: 0.30, number: 4 }, // DF left
  { x: 0.45, y: 0.70, number: 5 }, // DF right
];
const AWAY_FORMATION = [
  { x: 0.80, y: 0.50, number: 1 }, // GK
  { x: 0.55, y: 0.30, number: 4 }, // DF left
  { x: 0.55, y: 0.70, number: 5 }, // DF right
];

function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function len2(vx, vy) { return vx * vx + vy * vy; }
function normalize(vx, vy) { const l = Math.sqrt(vx * vx + vy * vy) || 1; return { x: vx / l, y: vy / l }; }

export function createWorld(random) {
  // Players: 3 home, 3 away
  const players = [];
  for (let i = 0; i < 3; i++) {
    const h = HOME_FORMATION[i];
    players.push({
      team: TEAM_HOME,
      number: h.number,
      x: FIELD.width * h.x,
      y: FIELD.height * h.y,
      vx: 0, vy: 0,
      stamina: PLAYER.staminaMax,
      sprinting: false,
      active: i === 0,
    });
    const a = AWAY_FORMATION[i];
    players.push({
      team: TEAM_AWAY,
      number: a.number,
      x: FIELD.width * a.x,
      y: FIELD.height * a.y,
      vx: 0, vy: 0,
      stamina: PLAYER.staminaMax,
      sprinting: false,
      active: false,
    });
  }

  // Ball
  const ball = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0, vy: 0,
    carrier: null, // player index or null
    rising: 0, // 0 = ground, >0 = rising for shot visual
    trail: [], // [{x,y,alpha}]
  };

  // Match state
  const state = {
    players,
    ball,
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: 'title', // title, countdown, play, goal, fulltime
    countdown: COUNTDOWN,
    countdownTimer: 0,
    goalTimer: 0,
    goalScorer: null,
    kickoffTeam: TEAM_HOME,
    activeIndex: 0, // index of human-controlled player
    input: { left: false, right: false, up: false, down: false, sprint: false, pass: false, shoot: 0, tackle: false, switch: false, pause: false, mute: false, clickX: null, clickY: null },
    paused: false,
    muted: false,
    audio: null, // set later
    crowdJump: 0,
    random,
  };

  function reset(newMatch = true) {
    if (newMatch) {
      state.score = { home: 0, away: 0 };
      state.clock = MATCH_SECONDS;
      state.phase = 'title';
      state.kickoffTeam = TEAM_HOME;
      state.activeIndex = 0;
    }
    state.countdown = COUNTDOWN;
    state.countdownTimer = 0;
    state.goalTimer = 0;
    state.goalScorer = null;
    state.paused = false;
    state.crowdJump = 0;

    // Reset players to kickoff positions
    for (let i = 0; i < 3; i++) {
      const hp = state.players[i];
      const h = HOME_FORMATION[i];
      hp.x = FIELD.width * h.x;
      hp.y = FIELD.height * h.y;
      hp.vx = hp.vy = 0;
      hp.stamina = PLAYER.staminaMax;
      hp.sprinting = false;
      hp.active = i === 0;
    }
    for (let i = 0; i < 3; i++) {
      const ap = state.players[3 + i];
      const a = AWAY_FORMATION[i];
      ap.x = FIELD.width * a.x;
      ap.y = FIELD.height * a.y;
      ap.vx = ap.vy = 0;
      ap.stamina = PLAYER.staminaMax;
      ap.sprinting = false;
      ap.active = false;
    }

    // Ball at centre
    state.ball.x = FIELD.width / 2;
    state.ball.y = FIELD.height / 2;
    state.ball.vx = state.ball.vy = 0;
    state.ball.carrier = null;
    state.ball.rising = 0;
    state.ball.trail = [];
  }

  function kickoff() {
    state.ball.x = FIELD.width / 2;
    state.ball.y = FIELD.height / 2;
    state.ball.vx = state.ball.vy = 0;
    state.ball.carrier = null;
    state.ball.rising = 0;
    state.ball.trail = [];

    // Reset player positions
    for (let i = 0; i < 3; i++) {
      const hp = state.players[i];
      const h = HOME_FORMATION[i];
      // Slight offset for kickoff
      hp.x = FIELD.width * h.x + (state.kickoffTeam === TEAM_HOME ? (i === 0 ? -60 : 0) : 0);
      hp.y = FIELD.height * h.y;
      hp.vx = hp.vy = 0;
      hp.active = i === 0;
    }
    for (let i = 0; i < 3; i++) {
      const ap = state.players[3 + i];
      const a = AWAY_FORMATION[i];
      ap.x = FIELD.width * a.x + (state.kickoffTeam === TEAM_AWAY ? (i === 0 ? 60 : 0) : 0);
      ap.y = FIELD.height * a.y;
      ap.vx = ap.vy = 0;
      ap.active = false;
    }
    state.activeIndex = 0;
  }

  function findNearestTeammate(carrier, towardX, towardY) {
    const team = carrier.team;
    let best = null, bestScore = -1;
    for (let i = 0; i < 6; i++) {
      const p = state.players[i];
      if (p === carrier) continue;
      if (p.team !== team) continue;
      const dx = towardX - carrier.x;
      const dy = towardY - carrier.y;
      const pdx = p.x - carrier.x;
      const pdy = p.y - carrier.y;
      const dot = dx * pdx + dy * pdy;
      if (dot <= 0) continue; // behind
      const dist = dist2(carrier.x, carrier.y, p.x, p.y);
      if (dist > 400 * 400) continue; // too far
      const score = dot / Math.sqrt(dist);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  function findNearestOpponent(team, x, y) {
    let best = null, bestDist = Infinity;
    for (const p of state.players) {
      if (p.team === team) continue;
      const d = dist2(p.x, p.y, x, y);
      if (d < bestDist) { bestDist = d; best = p; }
    }
    return best;
  }

  function tryTackle(tackler, target) {
    const dx = target.x - tackler.x;
    const dy = target.y - tackler.y;
    const d2 = dx * dx + dy * dy;
    const reach = PLAYER.tackleRadius * PLAYER.tackleRadius;
    if (d2 <= reach && state.ball.carrier === target) {
      state.ball.carrier = null;
      // Loose ball gets a bounce
      const n = normalize(-dx, -dy);
      state.ball.vx = n.x * 180;
      state.ball.vy = n.y * 180;
      return true;
    }
    return false;
  }

  function step(dt, input) {
    let events = 0;

    if (state.phase === 'title') {
      // Gentle drift
      state.ball.vx *= BALL.friction;
      state.ball.vy *= BALL.friction;
      state.ball.x += state.ball.vx * dt;
      state.ball.y += state.ball.vy * dt;
      return events;
    }

    if (state.phase === 'countdown') {
      state.countdownTimer += dt;
      if (state.countdownTimer >= 1) {
        state.countdownTimer -= 1;
        state.countdown--;
        if (state.countdown <= 0) {
          state.phase = 'play';
          kickoff();
        }
      }
      return events;
    }

    if (state.phase === 'goal') {
      state.goalTimer += dt;
      state.crowdJump = Math.min(1, state.goalTimer / 0.4);
      if (state.goalTimer >= 2) {
        state.crowdJump = 0;
        if (state.clock <= 0) {
          state.phase = 'fulltime';
        } else {
          state.kickoffTeam = state.goalScorer === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
          state.phase = 'countdown';
          state.countdown = COUNTDOWN;
          state.countdownTimer = 0;
          kickoff();
        }
      }
      return events;
    }

    if (state.phase === 'fulltime') return events;

    if (state.paused) return events;

    // Clock
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      events |= EVENT_FULLTIME;
      return events;
    }

    // Human active player
    const human = state.players[state.activeIndex];
    const isHumanTurn = human.team === TEAM_HOME;

    // Input handling for human
    if (isHumanTurn) {
      let dirX = 0, dirY = 0;
      if (input.left) dirX -= 1;
      if (input.right) dirX += 1;
      if (input.up) dirY -= 1;
      if (input.down) dirY += 1;
      if (dirX !== 0 || dirY !== 0) {
        const n = normalize(dirX, dirY);
        const speed = PLAYER.speed * (input.sprint && human.stamina > 0 ? PLAYER.sprintMult : 1);
        human.vx = n.x * speed;
        human.vy = n.y * speed;
        if (input.sprint && human.stamina > 0) {
          human.sprinting = true;
          human.stamina = Math.max(0, human.stamina - PLAYER.staminaDrain * dt);
        } else {
          human.sprinting = false;
          human.stamina = Math.min(PLAYER.staminaMax, human.stamina + PLAYER.staminaRegen * dt);
        }
      } else {
        human.vx *= 0.92;
        human.vy *= 0.92;
        human.sprinting = false;
        human.stamina = Math.min(PLAYER.staminaMax, human.stamina + PLAYER.staminaRegen * dt);
      }

      // Pass (X)
      if (input.pass && state.ball.carrier === state.activeIndex) {
        const target = findNearestTeammate(human, human.x + human.vx * 0.5 + 50, human.y + human.vy * 0.5);
        if (target) {
          const dx = target.x - human.x;
          const dy = target.y - human.y;
          const n = normalize(dx, dy);
          state.ball.carrier = null;
          state.ball.vx = n.x * BALL.passSpeed;
          state.ball.vy = n.y * BALL.passSpeed;
          state.ball.rising = 0;
          state.ball.trail = [];
          events |= EVENT_PASS;
        }
        input.pass = false;
      }

      // Shoot (Space hold)
      if (state.ball.carrier === state.activeIndex) {
        if (input.shoot > 0) {
          input.shoot += dt;
        } else if (input.shoot < 0) { // released
          const power = Math.min(1, Math.max(0, (-input.shoot) / 0.8));
          const goalX = FIELD.width - GOAL.depth;
          const goalY = FIELD.height / 2;
          const dx = goalX - human.x;
          const dy = goalY - human.y;
          const n = normalize(dx, dy);
          const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * power;
          state.ball.carrier = null;
          state.ball.vx = n.x * speed;
          state.ball.vy = n.y * speed;
          state.ball.rising = power * 30; // visual rise
          state.ball.trail = [];
          events |= EVENT_SHOT;
          if (state.audio) state.audio.kick(power);
        }
      } else {
        input.shoot = 0;
      }

      // Mouse click pass
      if (input.clickX !== null) {
        if (state.ball.carrier === state.activeIndex) {
          const target = findNearestTeammate(human, input.clickX, input.clickY);
          if (target) {
            const dx = target.x - human.x;
            const dy = target.y - human.y;
            const n = normalize(dx, dy);
            state.ball.carrier = null;
            state.ball.vx = n.x * BALL.passSpeed;
            state.ball.vy = n.y * BALL.passSpeed;
            state.ball.rising = 0;
            state.ball.trail = [];
            events |= EVENT_PASS;
          }
        }
        input.clickX = input.clickY = null;
      }

      // Tackle
      if (input.tackle && state.ball.carrier !== null && state.ball.carrier !== state.activeIndex) {
        const target = state.players[state.ball.carrier];
        if (tryTackle(human, target)) events |= EVENT_TACKLE;
        input.tackle = false;
      }

      // Player switch (Tab)
      if (input.switch) {
        let best = state.activeIndex, bestDist = Infinity;
        for (let i = 0; i < 3; i++) {
          const d = dist2(state.players[i].x, state.players[i].y, state.ball.x, state.ball.y);
          if (d < bestDist) { bestDist = d; best = i; }
        }
        if (best !== state.activeIndex) {
          state.players[state.activeIndex].active = false;
          state.activeIndex = best;
          state.players[state.activeIndex].active = true;
        }
        input.switch = false;
      }
    }

    // AI for all players
    for (let i = 0; i < 6; i++) {
      const p = state.players[i];
      if (i === state.activeIndex && isHumanTurn) continue; // human controlled

      // Stamina regen
      if (!p.sprinting) p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);

      if (state.ball.carrier === i) {
        // Ball carrier AI
        if (p.team === TEAM_AWAY) {
          // Away: try to shoot or pass
          const goalX = GOAL.depth;
          const goalY = FIELD.height / 2;
          const dx = goalX - p.x;
          const dy = goalY - p.y;
          const distGoal = Math.sqrt(dx * dx + dy * dy);
          if (distGoal < 280 && state.random() < 0.02) {
            // Shoot
            const n = normalize(dx, dy);
            state.ball.carrier = null;
            state.ball.vx = n.x * (BALL.shotMin + state.random() * (BALL.shotMax - BALL.shotMin));
            state.ball.vy = n.y * (BALL.shotMin + state.random() * (BALL.shotMax - BALL.shotMin));
            state.ball.rising = 20;
            state.ball.trail = [];
            events |= EVENT_SHOT;
          } else if (state.random() < 0.015) {
            // Pass
            const target = findNearestTeammate(p, goalX, goalY);
            if (target) {
              const pdx = target.x - p.x;
              const pdy = target.y - p.y;
              const n = normalize(pdx, pdy);
              state.ball.carrier = null;
              state.ball.vx = n.x * BALL.passSpeed;
              state.ball.vy = n.y * BALL.passSpeed;
              state.ball.rising = 0;
              state.ball.trail = [];
              events |= EVENT_PASS;
            }
          } else {
            // Dribble toward goal
            const n = normalize(dx, dy);
            p.vx = n.x * AI.chaseSpeed * (state.random() * 0.3 + 0.85);
            p.vy = n.y * AI.chaseSpeed * (state.random() * 0.3 + 0.85);
          }
        }
      } else if (state.ball.carrier !== null) {
        // Off-ball AI: press or mark
        const carrier = state.players[state.ball.carrier];
        if (p.team !== carrier.team) {
          // Press ball carrier
          const dx = carrier.x - p.x;
          const dy = carrier.y - p.y;
          const n = normalize(dx, dy);
          const chaseSpeed = AI.chaseSpeed + (p.stamina > 30 ? 30 : 0);
          p.vx = n.x * chaseSpeed;
          p.vy = n.y * chaseSpeed;
          // Tackle if close
          if (dist2(p.x, p.y, carrier.x, carrier.y) < AI.tackleRadius * AI.tackleRadius) {
            if (tryTackle(p, carrier)) events |= EVENT_TACKLE;
          }
        } else {
          // Support: move to space near ball
          const bx = state.ball.x + state.ball.vx * 0.5;
          const by = state.ball.y + state.ball.vy * 0.5;
          const dx = bx - p.x;
          const dy = by - p.y;
          const n = normalize(dx, dy);
          p.vx = n.x * (PLAYER.speed * 0.6);
          p.vy = n.y * (PLAYER.speed * 0.6);
        }
      } else {
        // Loose ball: chase
        const dx = state.ball.x - p.x;
        const dy = state.ball.y - p.y;
        const n = normalize(dx, dy);
        p.vx = n.x * (PLAYER.speed * 0.9);
        p.vy = n.y * (PLAYER.speed * 0.9);
      }

      // Pick up loose ball
      if (state.ball.carrier === null && dist2(p.x, p.y, state.ball.x, state.ball.y) < (PLAYER.radius + BALL.radius) * (PLAYER.radius + BALL.radius)) {
        state.ball.carrier = i;
        state.ball.vx = state.ball.vy = 0;
        state.ball.rising = 0;
      }
    }

    // Physics
    const margin = PITCH.margin + PLAYER.radius;
    for (const p of state.players) {
      // Move
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Clamp to pitch
      p.x = clamp(p.x, margin, FIELD.width - margin);
      p.y = clamp(p.y, margin, FIELD.height - margin);
    }

    // Ball physics
    if (state.ball.carrier !== null) {
      const carrier = state.players[state.ball.carrier];
      state.ball.x = carrier.x;
      state.ball.y = carrier.y;
      state.ball.vx = state.ball.vy = 0;
    } else {
      // Trail
      state.ball.trail.unshift({ x: state.ball.x, y: state.ball.y, alpha: 1 });
      if (state.ball.trail.length > 12) state.ball.trail.pop();
      for (const t of state.ball.trail) t.alpha *= 0.85;

      state.ball.x += state.ball.vx * dt;
      state.ball.y += state.ball.vy * dt;
      state.ball.vx *= BALL.friction;
      state.ball.vy *= BALL.friction;

      // Ball rise visual
      if (state.ball.rising > 0) state.ball.rising = Math.max(0, state.ball.rising - dt * 40);

      // Pitch bounds (bounce)
      const ballMargin = PITCH.margin + BALL.radius;
      if (state.ball.x < ballMargin) { state.ball.x = ballMargin; state.ball.vx = -state.ball.vx * 0.5; }
      if (state.ball.x > FIELD.width - ballMargin) { state.ball.x = FIELD.width - ballMargin; state.ball.vx = -state.ball.vx * 0.5; }
      if (state.ball.y < ballMargin) { state.ball.y = ballMargin; state.ball.vy = -state.ball.vy * 0.5; }
      if (state.ball.y > FIELD.height - ballMargin) { state.ball.y = FIELD.height - ballMargin; state.ball.vy = -state.ball.vy * 0.5; }

      // Goal posts collision
      const postR = GOAL.postRadius;
      const leftPostX = PITCH.margin;
      const rightPostX = FIELD.width - PITCH.margin;
      const goalTop = FIELD.height / 2 - GOAL.width / 2;
      const goalBottom = FIELD.height / 2 + GOAL.width / 2;

      // Left post
      if (state.ball.x - BALL.radius < leftPostX + postR &&
          state.ball.y > goalTop - postR && state.ball.y < goalBottom + postR) {
        const dx = state.ball.x - leftPostX;
        const dy = state.ball.y - clamp(state.ball.y, goalTop, goalBottom);
        const d2 = dx * dx + dy * dy;
        if (d2 < (BALL.radius + postR) ** 2) {
          const n = normalize(dx, dy) || { x: 1, y: 0 };
          state.ball.x = leftPostX + postR + BALL.radius;
          state.ball.vx = n.x * Math.abs(state.ball.vx) * 0.6;
          state.ball.vy = n.y * Math.abs(state.ball.vy) * 0.6;
        }
      }

      // Right post
      if (state.ball.x + BALL.radius > rightPostX - postR &&
          state.ball.y > goalTop - postR && state.ball.y < goalBottom + postR) {
        const dx = state.ball.x - rightPostX;
        const dy = state.ball.y - clamp(state.ball.y, goalTop, goalBottom);
        const d2 = dx * dx + dy * dy;
        if (d2 < (BALL.radius + postR) ** 2) {
          const n = normalize(dx, dy) || { x: -1, y: 0 };
          state.ball.x = rightPostX - postR - BALL.radius;
          state.ball.vx = n.x * Math.abs(state.ball.vx) * 0.6;
          state.ball.vy = n.y * Math.abs(state.ball.vy) * 0.6;
        }
      }

      // Goal detection
      if (state.ball.x <= PITCH.margin && state.ball.y > goalTop && state.ball.y < goalBottom) {
        // Away scores (ball in left goal)
        state.score.away++;
        state.phase = 'goal';
        state.goalTimer = 0;
        state.goalScorer = TEAM_AWAY;
        state.crowdJump = 0;
        if (state.audio) state.audio.goal();
        events |= EVENT_GOAL;
      } else if (state.ball.x >= FIELD.width - PITCH.margin && state.ball.y > goalTop && state.ball.y < goalBottom) {
        // Home scores (ball in right goal)
        state.score.home++;
        state.phase = 'goal';
        state.goalTimer = 0;
        state.goalScorer = TEAM_HOME;
        state.crowdJump = 0;
        if (state.audio) state.audio.goal();
        events |= EVENT_GOAL;
      }

      // Max speed cap
      const speed = Math.sqrt(state.ball.vx ** 2 + state.ball.vy ** 2);
      if (speed > BALL.maxSpeed) {
        state.ball.vx = state.ball.vx / speed * BALL.maxSpeed;
        state.ball.vy = state.ball.vy / speed * BALL.maxSpeed;
      }
    }

    // Auto-switch: human team nearest to ball
    if (isHumanTurn && state.ball.carrier !== null && state.ball.carrier !== state.activeIndex) {
      const carrier = state.players[state.ball.carrier];
      if (carrier.team === TEAM_HOME) {
        // Our team has ball, we control the carrier
        state.players[state.activeIndex].active = false;
        state.activeIndex = state.ball.carrier;
        state.players[state.activeIndex].active = true;
      }
    } else if (isHumanTurn && state.ball.carrier === null) {
      // Loose ball: switch to nearest home player
      let best = 0, bestDist = Infinity;
      for (let i = 0; i < 3; i++) {
        const d = dist2(state.players[i].x, state.players[i].y, state.ball.x, state.ball.y);
        if (d < bestDist) { bestDist = d; best = i; }
      }
      if (best !== state.activeIndex) {
        state.players[state.activeIndex].active = false;
        state.activeIndex = best;
        state.players[state.activeIndex].active = true;
      }
    }

    return events;
  }

  reset(true);
  return { state, reset, step };
}