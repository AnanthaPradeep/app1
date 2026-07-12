export const GAME_WIDTH = 540;
export const GAME_HEIGHT = 960;

export const BLOCK_HEIGHT = 52;
export const START_WIDTH = 320;
/** World y of the top surface of the base pedestal. */
export const BASE_TOP_Y = GAME_HEIGHT - 180;

/** Horizontal offset (px) within which a drop counts as perfect. */
export const PERFECT_TOLERANCE = 8;
/** Overlap smaller than this counts as a complete miss. */
export const MIN_OVERLAP = 4;

export const START_SPEED = 240;
export const SPEED_PER_BLOCK = 4.5;
export const MAX_SPEED = 560;

/** Every streak of this many perfect drops regrows the block width. */
export const REGROW_EVERY = 4;
export const REGROW_PX = 26;

/** Screen y the sliding row is kept near once the tower gets tall. */
export const CAMERA_FOCUS_Y = 430;

export const BEST_KEY = 'stack-tower-best';
export const FONT = '"Arial Black", "Segoe UI", Arial, sans-serif';
