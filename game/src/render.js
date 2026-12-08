// Drawing: painted pitch, players, ball, crowd, HUD.

import { FIELD, TEAMS, TEAM_HOME, TEAM_AWAY, PLAYER, BALL, GOAL, PITCH, PALETTE, FONT, MATCH_SECONDS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const CROWD_COUNT = 180;

function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Crowd dots
  const crowd = [];
  for (let i = 0; i < CROWD_COUNT; i++) {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    if (side === 0) { x = Math.random() * FIELD.width; y = -10 - Math.random() * 30; }
    else if (side === 1) { x = Math.random() * FIELD.width; y = FIELD.height + 10 + Math.random() * 30; }
    else if (side === 2) { x = -10 - Math.random() * 30; y = Math.random() * FIELD.height; }
    else { x = FIELD.width + 10 + Math.random() * 30; y = Math.random() * FIELD.height; }
    crowd.push({ x, y, phase: Math.random() * Math.PI * 2, color: Math.random() > 0.5 ? '#f5c542' : '#4a6fa5' });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', bold = false) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawPitch(state) {
    // Grass stripes
    const stripeW = FIELD.width / PITCH.stripeCount;
    for (let i = 0; i < PITCH.stripeCount; i++) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grass1 : PALETTE.grass2;
      context.fillRect(i * stripeW, 0, stripeW, FIELD.height);
    }

    // Markings
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 2;
    context.strokeRect(PITCH.margin, PITCH.margin, FIELD.width - PITCH.margin * 2, FIELD.height - PITCH.margin * 2);

    // Halfway line
    context.beginPath();
    context.moveTo(FIELD.width / 2, PITCH.margin);
    context.lineTo(FIELD.width / 2, FIELD.height - PITCH.margin);
    context.stroke();

    // Centre circle
    context.beginPath();
    context.arc(FIELD.width / 2, FIELD.height / 2, 70, 0, Math.PI * 2);
    context.stroke();

    // Centre spot
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(FIELD.width / 2, FIELD.height / 2, 4, 0, Math.PI * 2);
    context.fill();

    // Penalty boxes
    const boxW = 110, boxH = GOAL.width + 40;
    const boxY = FIELD.height / 2 - boxH / 2;
    // Left
    context.strokeRect(PITCH.margin, boxY, boxW, boxH);
    // Right
    context.strokeRect(FIELD.width - PITCH.margin - boxW, boxY, boxW, boxH);

    // Penalty spots
    context.beginPath();
    context.arc(PITCH.margin + 80, FIELD.height / 2, 3, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(FIELD.width - PITCH.margin - 80, FIELD.height / 2, 3, 0, Math.PI * 2);
    context.fill();

    // Corner arcs
    const cornerR = 12;
    for (const c of [
      { x: PITCH.margin, y: PITCH.margin, start: 0, end: Math.PI / 2 },
      { x: FIELD.width - PITCH.margin, y: PITCH.margin, start: Math.PI / 2, end: Math.PI },
      { x: PITCH.margin, y: FIELD.height - PITCH.margin, start: -Math.PI / 2, end: 0 },
      { x: FIELD.width - PITCH.margin, y: FIELD.height - PITCH.margin, start: Math.PI, end: Math.PI * 1.5 },
    ]) {
      context.beginPath();
      context.arc(c.x, c.y, cornerR, c.start, c.end);
      context.stroke();
    }

    // Goals
    drawGoal(PITCH.margin, true);
    drawGoal(FIELD.width - PITCH.margin, false);
  }

  function drawGoal(x, left) {
    const top = FIELD.height / 2 - GOAL.width / 2;
    const bottom = FIELD.height / 2 + GOAL.width / 2;
    // Net
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const yy = top + (bottom - top) * i / 6;
      context.beginPath();
      context.moveTo(left ? x - GOAL.depth : x, yy);
      context.lineTo(left ? x - GOAL.depth + (left ? -GOAL.depth : GOAL.depth) : x + GOAL.depth, yy);
      context.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const xx = left ? x - GOAL.depth * i / 4 : x + GOAL.depth * i / 4;
      context.beginPath();
      context.moveTo(xx, top);
      context.lineTo(xx, bottom);
      context.stroke();
    }
    // Posts
    context.strokeStyle = '#ffffff';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, top);
    context.lineTo(left ? x - GOAL.depth : x + GOAL.depth, top);
    context.stroke();
    context.beginPath();
    context.moveTo(x, bottom);
    context.lineTo(left ? x - GOAL.depth : x + GOAL.depth, bottom);
    context.stroke();
    context.beginPath();
    context.moveTo(x, top);
    context.lineTo(x, bottom);
    context.stroke();
  }

  function drawPlayer(p, active) {
    const t = TEAMS[p.team];
    // Shadow
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(p.x, p.y + PLAYER.radius + 2, PLAYER.radius * 0.9, PLAYER.radius * 0.35, 0, 0, Math.PI * 2);
    context.fill();
    // Body
    context.fillStyle = t.color;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    context.fill();
    // Ring
    context.strokeStyle = t.dark;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    context.stroke();
    // Direction tick (facing right for home, left for away)
    const dir = p.team === TEAM_HOME ? 1 : -1;
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(p.x, p.y);
    context.lineTo(p.x + dir * PLAYER.radius * 0.7, p.y);
    context.stroke();
    // Number
    context.fillStyle = t.number;
    context.font = `bold 11px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(p.number), p.x, p.y + 1);
    context.textBaseline = 'alphabetic';
    // Active highlight
    if (active) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 4, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawBall(ball, crowdJump) {
    // Trail
    if (ball.trail && ball.trail.length > 0) {
      for (const t of ball.trail) {
        context.fillStyle = `rgba(255,255,255,${t.alpha * 0.5})`;
        context.beginPath();
        context.arc(t.x, t.y, BALL.radius * 0.7, 0, Math.PI * 2);
        context.fill();
      }
    }

    // Shadow (shrinks when rising)
    const riseFactor = ball.rising > 0 ? 1 - (ball.rising / 30) * 0.6 : 1;
    const shadowR = BALL.radius * riseFactor;
    context.fillStyle = 'rgba(0,0,0,0.4)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + BALL.radius + 2, shadowR * 0.9, shadowR * 0.35, 0, 0, Math.PI * 2);
    context.fill();

    // Speed lines (when shot)
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > 500 && ball.rising > 0) {
      const n = { x: ball.vx / speed, y: ball.vy / speed };
      context.strokeStyle = 'rgba(255,255,255,0.6)';
      context.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * 6;
        const px = ball.x - n.x * 20 - n.y * off;
        const py = ball.y - n.y * 20 + n.x * off;
        context.beginPath();
        context.moveTo(px, py);
        context.lineTo(px - n.x * 18, py - n.y * 18);
        context.stroke();
      }
    }

    // Ball
    const by = ball.y - ball.rising;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#333333';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    context.stroke();
    // Pentagon pattern
    context.fillStyle = '#333333';
    context.beginPath();
    context.arc(ball.x, by, BALL.radius * 0.4, 0, Math.PI * 2);
    context.fill();
  }

  function drawCrowd(state, jumpFactor) {
    const jump = jumpFactor || state.crowdJump || 0;
    for (const c of crowd) {
      const jy = c.y + (jump > 0 ? Math.sin(c.phase + jump * 8) * jump * 8 : 0);
      const color = jump > 0.5 ? PALETTE.crowdJump : c.color;
      context.fillStyle = color;
      context.beginPath();
      context.arc(c.x, jy, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state) {
    // Top scoreboard strip
    context.fillStyle = 'rgba(10, 10, 25, 0.85)';
    context.fillRect(0, 0, FIELD.width, 48);

    // Team names + scores
    context.font = `bold 16px ${FONT}`;
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillStyle = '#d4a017';
    context.fillText('Garuda Senja', 20, 24);
    context.fillStyle = '#ffffff';
    context.font = `bold 28px ${FONT}`;
    context.textAlign = 'center';
    context.fillText(String(state.score.home), FIELD.width / 2 - 60, 24);

    context.fillStyle = '#888888';
    context.font = `bold 16px ${FONT}`;
    context.fillText('—', FIELD.width / 2, 24);

    context.fillStyle = '#ffffff';
    context.font = `bold 28px ${FONT}`;
    context.fillText(String(state.score.away), FIELD.width / 2 + 60, 24);

    context.fillStyle = '#2b6cb0';
    context.font = `bold 16px ${FONT}`;
    context.textAlign = 'right';
    context.fillText('Badai Biru', FIELD.width - 20, 24);

    // Clock
    const mins = Math.floor(state.clock / 60);
    const secs = Math.floor(state.clock % 60);
    const clockStr = `${mins}:${secs.toString().padStart(2, '0')}`;
    context.fillStyle = state.clock < 10 ? '#ff4444' : '#ffffff';
    context.font = `bold 20px ${FONT}`;
    context.textAlign = 'center';
    context.fillText(clockStr, FIELD.width / 2, 48 - 8);

    // Stamina bar under active player
    const active = state.players[state.activeIndex];
    if (active) {
      const barW = 40, barH = 5;
      const x = active.x - barW / 2;
      const y = active.y + PLAYER.radius + 6;
      context.fillStyle = 'rgba(0,0,0,0.5)';
      context.fillRect(x - 1, y - 1, barW + 2, barH + 2);
      const pct = active.stamina / PLAYER.staminaMax;
      context.fillStyle = pct > 0.3 ? '#4ade80' : '#f87171';
      context.fillRect(x, y, barW * pct, barH);
    }

    // Controls hint at bottom
    context.fillStyle = 'rgba(10, 10, 25, 0.6)';
    context.fillRect(0, FIELD.height - 28, FIELD.width, 28);
    context.fillStyle = '#aaaaaa';
    context.font = `12px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('WASD move  X pass  Space shoot (hold)  Shift sprint  Tab switch  Mouse click pass  Esc pause  M mute', FIELD.width / 2, FIELD.height - 14);
    context.textBaseline = 'alphabetic';
  }

  function drawPanel(title, lines, prompt) {
    context.fillStyle = 'rgba(10, 10, 25, 0.85)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(20, 20, 40, 0.95)';
    const w = 520, h = 200 + lines.length * 28;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillRect(x, y, w, h);
    context.strokeStyle = '#d4a017';
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);

    context.fillStyle = '#ffffff';
    context.font = `bold 42px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(title, FIELD.width / 2, y + 50);

    context.font = `18px ${FONT}`;
    context.fillStyle = '#cccccc';
    for (let i = 0; i < lines.length; i++) {
      context.fillText(lines[i], FIELD.width / 2, y + 100 + i * 28);
    }
    if (prompt) {
      context.fillStyle = '#f5c542';
      context.font = `bold 18px ${FONT}`;
      context.fillText(prompt, FIELD.width / 2, y + h - 30);
    }
    context.textBaseline = 'alphabetic';
  }

  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Floodlight glow
    const grad = context.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 50, FIELD.width / 2, FIELD.height / 2, 700);
    grad.addColorStop(0, 'rgba(255, 232, 176, 0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    drawPitch(state);
    drawCrowd(state);

    // Players
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      drawPlayer(p, p.active);
    }

    // Ball
    drawBall(state.ball, state.crowdJump);

    // Vignette
    const vig = context.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 200, FIELD.width / 2, FIELD.height / 2, 700);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    context.fillStyle = vig;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // HUD
    drawHud(state);

    if (screen === SCREEN_TITLE) {
      drawPanel('DERBY SENJA', ['Garuda Senja vs Badai Biru', '3v3 arcade soccer, 2 minutes', 'Press Space or click to start'], 'Press Space or click to start');
    } else if (screen === SCREEN_COUNTDOWN) {
      // Countdown overlay
      context.fillStyle = 'rgba(0,0,0,0.5)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.fillStyle = '#ffffff';
      context.font = `bold 96px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const num = state.countdown > 0 ? state.countdown : 'GO';
      context.fillText(String(num), FIELD.width / 2, FIELD.height / 2);
      context.textBaseline = 'alphabetic';
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The match waits.'], 'Press Esc or click to resume');
    } else if (screen === SCREEN_GOAL) {
      context.fillStyle = 'rgba(0,0,0,0.4)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.fillStyle = state.goalScorer === TEAM_HOME ? '#d4a017' : '#2b6cb0';
      context.font = `bold 72px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2);
      const scorer = state.goalScorer === TEAM_HOME ? 'Garuda Senja' : 'Badai Biru';
      context.font = `bold 24px ${FONT}`;
      context.fillStyle = '#ffffff';
      context.fillText(scorer, FIELD.width / 2, FIELD.height / 2 + 60);
      context.textBaseline = 'alphabetic';
    } else if (screen === SCREEN_FULLTIME) {
      const winner = state.score.home > state.score.away ? 'Garuda Senja menang!' :
                    state.score.away > state.score.home ? 'Badai Biru menang!' : 'Seri!';
      const lines = [`${TEAMS.home.name} ${state.score.home} - ${state.score.away} ${TEAMS.away.name}`, winner];
      drawPanel('FULL TIME', lines, 'Press R or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}