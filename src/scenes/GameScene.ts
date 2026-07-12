import Phaser from 'phaser';
import { sfx } from '../sfx';
import {
  BASE_TOP_Y,
  BEST_KEY,
  BLOCK_HEIGHT,
  CAMERA_FOCUS_Y,
  FONT,
  GAME_HEIGHT,
  GAME_WIDTH,
  MAX_SPEED,
  MIN_OVERLAP,
  PERFECT_TOLERANCE,
  REGROW_EVERY,
  REGROW_PX,
  SPEED_PER_BLOCK,
  START_SPEED,
  START_WIDTH,
} from '../constants';

const W = GAME_WIDTH;
const H = GAME_HEIGHT;

type Mode = 'ready' | 'playing' | 'over';

// localStorage can throw inside third-party iframes (game portals), so guard it.
function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // storage unavailable — best score just won't persist
  }
}

export class GameScene extends Phaser.Scene {
  private mode: Mode = 'ready';

  // Top of the tower (the block the next one must land on).
  private topX = W / 2;
  private topWidth = START_WIDTH;
  /** World y of the tower's top surface. */
  private topY = BASE_TOP_Y;

  private blocks = 0;
  private score = 0;
  private best = 0;
  private streak = 0;
  private hueStart = 0;

  private current: Phaser.GameObjects.Rectangle | null = null;
  private dir: 1 | -1 = 1;
  private speed = START_SPEED;
  private canRestart = false;

  private scoreText!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private titleGroup: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('game');
  }

  create(): void {
    // scene.restart() reuses this instance, so reset all mutable state here.
    this.mode = 'ready';
    this.topX = W / 2;
    this.topWidth = START_WIDTH;
    this.topY = BASE_TOP_Y;
    this.blocks = 0;
    this.score = 0;
    this.streak = 0;
    this.current = null;
    this.dir = 1;
    this.speed = START_SPEED;
    this.canRestart = false;
    this.cameras.main.scrollY = 0;
    this.hueStart = Phaser.Math.Between(0, 359);
    this.best = loadBest();

    this.updateBackground();

    // Base pedestal the tower grows from.
    this.add.rectangle(W / 2, BASE_TOP_Y + 300, START_WIDTH, 600, this.blockColor(0));

    this.scoreText = this.add
      .text(W / 2, 84, '0', {
        fontFamily: FONT,
        fontSize: '84px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10)
      .setAlpha(0);

    this.bestText = this.add
      .text(W / 2, 150, `BEST ${this.best}`, {
        fontFamily: FONT,
        fontSize: '24px',
        color: '#9aa0b4',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10)
      .setAlpha(0);

    this.buildTitle();

    this.input.on('pointerdown', this.onTap, this);
    this.input.keyboard?.on('keydown-SPACE', this.onTap, this);
  }

  update(_time: number, delta: number): void {
    if (this.mode !== 'playing' || !this.current) return;
    const halfW = this.current.width / 2;
    const minX = halfW - 40;
    const maxX = W - halfW + 40;
    let x = this.current.x + this.dir * this.speed * (delta / 1000);
    if (x >= maxX) {
      x = maxX;
      this.dir = -1;
    } else if (x <= minX) {
      x = minX;
      this.dir = 1;
    }
    this.current.x = x;
  }

  // ---------------------------------------------------------------- input

  private onTap(): void {
    sfx.unlock();
    if (this.mode === 'ready') {
      this.startGame();
    } else if (this.mode === 'playing') {
      this.placeBlock();
    } else if (this.canRestart) {
      this.scene.restart();
    }
  }

  private startGame(): void {
    this.mode = 'playing';
    for (const obj of this.titleGroup) {
      this.tweens.add({
        targets: obj,
        alpha: 0,
        duration: 200,
        onComplete: () => obj.destroy(),
      });
    }
    this.titleGroup = [];
    this.tweens.add({ targets: [this.scoreText, this.bestText], alpha: 1, duration: 300 });
    this.spawnBlock();
  }

  // ------------------------------------------------------------- gameplay

  private spawnBlock(): void {
    const width = this.topWidth;
    const y = this.topY - BLOCK_HEIGHT / 2;
    const fromLeft = this.blocks % 2 === 0;
    this.dir = fromLeft ? 1 : -1;
    this.speed = Math.min(MAX_SPEED, START_SPEED + this.blocks * SPEED_PER_BLOCK);
    const x = fromLeft ? width / 2 - 40 : W - width / 2 + 40;
    this.current = this.add.rectangle(x, y, width, BLOCK_HEIGHT, this.blockColor(this.blocks + 1));
  }

  private placeBlock(): void {
    if (!this.current) return;
    const cur = this.current;
    this.current = null;

    const curX = cur.x;
    const width = cur.width;
    const y = cur.y;
    const color = cur.fillColor;
    cur.destroy();

    const left = Math.max(curX - width / 2, this.topX - this.topWidth / 2);
    const right = Math.min(curX + width / 2, this.topX + this.topWidth / 2);
    const overlap = right - left;

    if (overlap < MIN_OVERLAP) {
      this.spawnDebris(curX, y, width, color, this.dir);
      this.gameOver();
      return;
    }

    const offset = curX - this.topX;
    const perfect = Math.abs(offset) <= PERFECT_TOLERANCE;
    let newX: number;
    let newWidth: number;

    if (perfect) {
      newX = this.topX;
      newWidth = this.topWidth;
      this.streak++;
      this.score += 1 + this.streak;
      sfx.perfect(this.streak);
      this.perfectFx(newX, y, newWidth, this.streak);
      // Reward long streaks: the block grows back toward full size.
      if (this.streak % REGROW_EVERY === 0 && newWidth < START_WIDTH) {
        newWidth = Math.min(START_WIDTH, newWidth + REGROW_PX);
      }
    } else {
      newX = (left + right) / 2;
      newWidth = overlap;
      this.streak = 0;
      this.score += 1;
      const cutWidth = width - overlap;
      if (cutWidth > 1) {
        const cutX = offset > 0 ? right + cutWidth / 2 : left - cutWidth / 2;
        this.spawnDebris(cutX, y, cutWidth, color, offset > 0 ? 1 : -1);
        sfx.slice();
        this.cameras.main.shake(70, 0.003);
      } else {
        sfx.place();
      }
    }

    const placed = this.add.rectangle(newX, y, newWidth, BLOCK_HEIGHT, color);
    placed.scaleY = 0.8;
    this.tweens.add({ targets: placed, scaleY: 1, duration: 90, ease: 'Quad.easeOut' });

    this.blocks++;
    this.topX = newX;
    this.topWidth = newWidth;
    this.topY = y - BLOCK_HEIGHT / 2;
    this.scoreText.setText(String(this.score));

    this.updateBackground();
    this.scrollCamera();
    this.spawnBlock();
  }

  private gameOver(): void {
    this.mode = 'over';
    sfx.gameOver();
    this.cameras.main.shake(260, 0.008);

    const isNewBest = this.score > this.best;
    if (isNewBest) {
      this.best = this.score;
      saveBest(this.best);
    }

    const overlay = this.add
      .rectangle(W / 2, H / 2, W, H, 0x0b0b14)
      .setScrollFactor(0)
      .setDepth(20)
      .setAlpha(0);
    this.tweens.add({ targets: overlay, alpha: 0.72, duration: 400 });

    const style = { fontFamily: FONT, color: '#ffffff' };
    this.add
      .text(W / 2, 320, 'GAME OVER', { ...style, fontSize: '56px' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
    this.add
      .text(W / 2, 430, String(this.score), { ...style, fontSize: '96px' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
    const bestLine = this.add
      .text(W / 2, 520, isNewBest ? 'NEW BEST!' : `BEST ${this.best}`, {
        ...style,
        fontSize: '30px',
        color: isNewBest ? '#ffd54a' : '#9aa0b4',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
    if (isNewBest) {
      this.tweens.add({ targets: bestLine, scale: 1.15, duration: 350, yoyo: true, repeat: -1 });
    }

    const restart = this.add
      .text(W / 2, 640, 'TAP TO RESTART', { ...style, fontSize: '32px' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21)
      .setAlpha(0);
    // Short delay so a frantic last tap doesn't instantly restart.
    this.time.delayedCall(650, () => {
      this.canRestart = true;
      this.tweens.add({ targets: restart, alpha: 1, duration: 250 });
      this.tweens.add({ targets: restart, alpha: 0.35, duration: 600, yoyo: true, repeat: -1, delay: 250 });
    });
  }

  // ------------------------------------------------------------ visuals

  private blockColor(index: number): number {
    const hue = (this.hueStart + index * 5) % 360;
    return Phaser.Display.Color.HSLToColor(hue / 360, 0.52, 0.56).color;
  }

  private updateBackground(): void {
    const hue = (this.hueStart + 180 + this.blocks * 4) % 360;
    const color = Phaser.Display.Color.HSLToColor(hue / 360, 0.4, 0.11);
    this.cameras.main.setBackgroundColor(color.color);
  }

  private scrollCamera(): void {
    const rowY = this.topY - BLOCK_HEIGHT / 2;
    const target = Math.min(0, rowY - CAMERA_FOCUS_Y);
    this.tweens.add({
      targets: this.cameras.main,
      scrollY: target,
      duration: 180,
      ease: 'Quad.easeOut',
    });
  }

  private spawnDebris(x: number, y: number, width: number, color: number, side: number): void {
    const debris = this.add.rectangle(x, y, width, BLOCK_HEIGHT, color);
    this.tweens.add({
      targets: debris,
      y: y + 620,
      x: x + side * 90,
      angle: side * Phaser.Math.Between(35, 80),
      alpha: 0.2,
      duration: 700,
      ease: 'Quad.easeIn',
      onComplete: () => debris.destroy(),
    });
  }

  private perfectFx(x: number, y: number, width: number, streak: number): void {
    const flash = this.add.rectangle(x, y, width, BLOCK_HEIGHT, 0xffffff).setAlpha(0.85);
    this.tweens.add({ targets: flash, alpha: 0, duration: 220, onComplete: () => flash.destroy() });

    const ring = this.add.circle(x, y, 26).setStrokeStyle(5, 0xffffff).setAlpha(0.9);
    this.tweens.add({
      targets: ring,
      scale: 3.2,
      alpha: 0,
      duration: 380,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });

    const label = this.add
      .text(x, y - 60, `PERFECT +${1 + streak}`, {
        fontFamily: FONT,
        fontSize: '30px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: label,
      y: y - 110,
      alpha: 0,
      duration: 600,
      onComplete: () => label.destroy(),
    });

    for (let i = 0; i < 10; i++) {
      const px = x + Phaser.Math.Between(-width / 2, width / 2);
      const spark = this.add.rectangle(px, y, 6, 6, 0xffffff);
      this.tweens.add({
        targets: spark,
        x: px + Phaser.Math.Between(-60, 60),
        y: y + Phaser.Math.Between(-90, -20),
        angle: Phaser.Math.Between(-180, 180),
        alpha: 0,
        duration: 450,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private buildTitle(): void {
    const accent =
      '#' + this.blockColor(6).toString(16).padStart(6, '0');
    const t1 = this.add
      .text(W / 2, 250, 'STACK', { fontFamily: FONT, fontSize: '96px', color: '#ffffff' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10);
    const t2 = this.add
      .text(W / 2, 345, 'TOWER', { fontFamily: FONT, fontSize: '96px', color: accent })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10);
    const sub = this.add
      .text(W / 2, 445, 'Tap to drop the block.\nPerfect drops build combos.', {
        fontFamily: FONT,
        fontSize: '25px',
        color: '#9aa0b4',
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10);
    const tap = this.add
      .text(W / 2, 590, 'TAP TO START', { fontFamily: FONT, fontSize: '34px', color: '#ffffff' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10);
    this.tweens.add({ targets: tap, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });

    this.titleGroup = [t1, t2, sub, tap];
    if (this.best > 0) {
      const best = this.add
        .text(W / 2, 510, `BEST ${this.best}`, {
          fontFamily: FONT,
          fontSize: '26px',
          color: '#ffd54a',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(10);
      this.titleGroup.push(best);
    }
  }
}
