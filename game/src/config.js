// Derby Senja tuning numbers and palette. Fixed 1280x720 logical playfield, scaled to window.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const TEAMS = {
  home: { name: 'Garuda Senja', color: '#d4a017', dark: '#7a5a05', number: '#fff8e1' },
  away: { name: 'Badai Biru', color: '#2b6cb0', dark: '#1a3a5c', number: '#e6f0ff' },
};
export const TEAM_HOME = 'home';
export const TEAM_AWAY = 'away';

export const MATCH_SECONDS = 120;
export const COUNTDOWN = 3;

export const PLAYER = { radius: 16, speed: 190, sprintMult: 1.75, staminaMax: 100, staminaDrain: 38, staminaRegen: 24, tackleRadius: 28 };
export const BALL = { radius: 8, friction: 0.986, maxSpeed: 640, passSpeed: 440, shotMin: 380, shotMax: 720 };
export const AI = { chaseSpeed: 155, tackleRadius: 26, reaction: 0.12 };

export const GOAL = { width: 150, depth: 30, postRadius: 7 };
export const PITCH = { margin: 40 };

export const PALETTE = {
  sky: '#1a1530',
  grass1: '#1f6b3a',
  grass2: '#237a42',
  line: '#ffffff',
  crowd: '#3a2a55',
  crowdJump: '#f5c542',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'derby-senja.best';