const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function fitCanvasToCSS(canvas, maxDpr = 2) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w, h, dpr };
}

// 11x15 (cols x rows)
const MAP = [
  '###########',
  '#.........#',
  '#.###.###.#',
  '#o#.....#o#',
  '#.###.###.#',
  '#.........#',
  '###.#.#.###',
  '#...#.#...#',
  '###.#.#.###',
  '#.........#',
  '#.###.###.#',
  '#o#.....#o#',
  '#.###.###.#',
  '#.........#',
  '###########',
];

const TILE = {
  wall: '#',
  dot: '.',
  power: 'o',
  empty: ' ',
};

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function opposite(dir) {
  if (dir === 'up') return 'down';
  if (dir === 'down') return 'up';
  if (dir === 'left') return 'right';
  return 'left';
}

function isWall(grid, c, r) {
  if (r < 0 || r >= grid.length) return true;
  if (c < 0 || c >= grid[0].length) return true;
  return grid[r][c] === TILE.wall;
}

function atCenter(px, py, tileSize) {
  const cx = (Math.round(px / tileSize) * tileSize);
  const cy = (Math.round(py / tileSize) * tileSize);
  return Math.abs(px - cx) < tileSize * 0.12 && Math.abs(py - cy) < tileSize * 0.12;
}

class Actor {
  constructor({ c, r, dir }) {
    this.c = c; this.r = r;
    this.dir = dir;
    this.wanted = dir;
    this.px = 0; this.py = 0;
  }
}

export class Game {
  constructor({ canvas, assets, ui }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.ui = ui;

    this.running = false;
    this.paused = false;

    this.world = { w: 1, h: 1, dpr: 1 };
    this.tileSize = 28;
    this.offset = { x: 0, y: 0 };

    this.lastT = 0;

    this.grid = [];
    this.dotsLeft = 0;
    this.score = 0;
    this.powerLeft = 0;

    this.player = new Actor({ c: 1, r: 1, dir: 'right' });
    this.ghosts = [];

    this.resize();
    this.loop = this.loop.bind(this);
  }

  resize() {
    this.world = fitCanvasToCSS(this.canvas);
    const cols = MAP[0].length;
    const rows = MAP.length;

    // tile size from available space (keep square)
    const pad = 16 * this.world.dpr;
    const usableW = this.world.w - pad * 2;
    const usableH = this.world.h - pad * 2;
    this.tileSize = Math.floor(Math.min(usableW / cols, usableH / rows));

    const mapW = this.tileSize * cols;
    const mapH = this.tileSize * rows;
    this.offset.x = Math.floor((this.world.w - mapW) / 2);
    this.offset.y = Math.floor((this.world.h - mapH) / 2);

    this.syncPixels();
  }

  syncPixels() {
    const ts = this.tileSize;
    this.player.px = this.offset.x + (this.player.c + 0.5) * ts;
    this.player.py = this.offset.y + (this.player.r + 0.5) * ts;
    for (const g of this.ghosts) {
      g.px = this.offset.x + (g.c + 0.5) * ts;
      g.py = this.offset.y + (g.r + 0.5) * ts;
    }
  }

  setWantedDir(dir) {
    if (!this.running || this.paused) return;
    this.player.wanted = dir;
  }

  startNew() {
    this.running = true;
    this.paused = false;
    this.score = 0;
    this.powerLeft = 0;

    this.grid = MAP.map(row => row.split(''));
    this.dotsLeft = 0;
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[0].length; c++) {
        if (this.grid[r][c] === TILE.dot || this.grid[r][c] === TILE.power) this.dotsLeft++;
      }
    }

    this.player = new Actor({ c: 1, r: 1, dir: 'right' });

    // ghosts start near center
    this.ghosts = [
      new Actor({ c: 5, r: 7, dir: 'left' }),
      new Actor({ c: 5, r: 8, dir: 'right' }),
    ];

    this.resize();

    this.ui.score.textContent = String(this.score);
    this.ui.dots.textContent = String(this.dotsLeft);
    this.ui.power.textContent = '0';

    this.ui.btnStart.style.display = 'none';
    this.ui.btnRestart.style.display = 'none';

    this.lastT = performance.now();
    requestAnimationFrame(this.loop);
  }

  togglePause() {
    this.paused = !this.paused;
    if (!this.paused) {
      this.lastT = performance.now();
      requestAnimationFrame(this.loop);
    }
  }

  win() {
    this.running = false;
    this.ui.title.textContent = 'Clear!';
    this.ui.desc.textContent = `Score: ${this.score}`;
    this.ui.btnStart.style.display = 'none';
    this.ui.btnRestart.style.display = 'inline-block';
    this.ui.overlay.style.display = 'flex';
  }

  gameOver() {
    this.running = false;
    this.ui.title.textContent = 'Game Over';
    this.ui.desc.textContent = `Score: ${this.score}`;
    this.ui.btnStart.style.display = 'none';
    this.ui.btnRestart.style.display = 'inline-block';
    this.ui.overlay.style.display = 'flex';
  }

  tryTurn(actor) {
    const ts = this.tileSize;
    if (!atCenter(actor.px - this.offset.x, actor.py - this.offset.y, ts)) return;

    if (actor.wanted && actor.wanted !== actor.dir) {
      const d = DIRS[actor.wanted];
      const nc = actor.c + d.x;
      const nr = actor.r + d.y;
      if (!isWall(this.grid, nc, nr)) {
        actor.dir = actor.wanted;
      }
    }
  }

  canMove(actor, dir) {
    const d = DIRS[dir];
    const nc = actor.c + d.x;
    const nr = actor.r + d.y;
    return !isWall(this.grid, nc, nr);
  }

  stepActor(actor, dt, speed) {
    const ts = this.tileSize;

    this.tryTurn(actor);

    // if blocked, stop at center
    if (!this.canMove(actor, actor.dir)) {
      // snap
      actor.px = this.offset.x + (actor.c + 0.5) * ts;
      actor.py = this.offset.y + (actor.r + 0.5) * ts;
      return;
    }

    const d = DIRS[actor.dir];
    actor.px += d.x * speed * dt;
    actor.py += d.y * speed * dt;

    // update tile coordinates when passing centers
    const relx = actor.px - this.offset.x;
    const rely = actor.py - this.offset.y;
    actor.c = clamp(Math.floor(relx / ts), 0, this.grid[0].length - 1);
    actor.r = clamp(Math.floor(rely / ts), 0, this.grid.length - 1);
  }

  eatDots() {
    const c = this.player.c;
    const r = this.player.r;
    const tile = this.grid[r][c];

    if (tile === TILE.dot) {
      this.grid[r][c] = TILE.empty;
      this.score += 10;
      this.dotsLeft -= 1;
    } else if (tile === TILE.power) {
      this.grid[r][c] = TILE.empty;
      this.score += 50;
      this.dotsLeft -= 1;
      this.powerLeft = 7.0;
    }

    this.ui.score.textContent = String(this.score);
    this.ui.dots.textContent = String(this.dotsLeft);
  }

  chooseGhostDir(g) {
    // choose at intersections only
    const ts = this.tileSize;
    if (!atCenter(g.px - this.offset.x, g.py - this.offset.y, ts)) return;

    const options = [];
    for (const dir of ['up', 'down', 'left', 'right']) {
      if (!this.canMove(g, dir)) continue;
      if (dir === opposite(g.dir)) continue; // avoid flip-flop
      options.push(dir);
    }

    if (options.length === 0) {
      // forced to go back
      if (this.canMove(g, opposite(g.dir))) g.dir = opposite(g.dir);
      return;
    }

    // simple AI: if near player, chase; else random
    const dx = this.player.c - g.c;
    const dy = this.player.r - g.r;
    const dist = Math.abs(dx) + Math.abs(dy);

    const chase = dist <= 6 && this.powerLeft <= 0;
    if (chase) {
      let best = options[0];
      let bestScore = Infinity;
      for (const dir of options) {
        const d = DIRS[dir];
        const nc = g.c + d.x;
        const nr = g.r + d.y;
        const s = Math.abs(this.player.c - nc) + Math.abs(this.player.r - nr);
        if (s < bestScore) { bestScore = s; best = dir; }
      }
      g.dir = best;
      return;
    }

    // frightened: move away
    const fright = this.powerLeft > 0;
    if (fright) {
      let best = options[0];
      let bestScore = -Infinity;
      for (const dir of options) {
        const d = DIRS[dir];
        const nc = g.c + d.x;
        const nr = g.r + d.y;
        const s = Math.abs(this.player.c - nc) + Math.abs(this.player.r - nr);
        if (s > bestScore) { bestScore = s; best = dir; }
      }
      g.dir = best;
      return;
    }

    g.dir = options[Math.floor(Math.random() * options.length)];
  }

  collide() {
    const ts = this.tileSize;
    const pr = ts * 0.35;
    for (const g of this.ghosts) {
      const gr = ts * 0.35;
      const dx = this.player.px - g.px;
      const dy = this.player.py - g.py;
      if (dx*dx + dy*dy < (pr + gr) * (pr + gr)) {
        if (this.powerLeft > 0) {
          // eat ghost
          this.score += 200;
          this.ui.score.textContent = String(this.score);
          // reset ghost to center
          g.c = 5; g.r = 7; g.dir = 'left'; g.wanted = 'left';
          g.px = this.offset.x + (g.c + 0.5) * ts;
          g.py = this.offset.y + (g.r + 0.5) * ts;
        } else {
          this.gameOver();
          return;
        }
      }
    }
  }

  step(dt) {
    if (this.powerLeft > 0) {
      this.powerLeft = Math.max(0, this.powerLeft - dt);
      this.ui.power.textContent = String(Math.ceil(this.powerLeft));
    } else {
      this.ui.power.textContent = '0';
    }

    // move
    this.stepActor(this.player, dt, this.tileSize * 5.2);
    for (const g of this.ghosts) {
      this.chooseGhostDir(g);
      this.stepActor(g, dt, this.tileSize * 4.4);
    }

    // eat dots + collisions
    this.eatDots();
    if (this.dotsLeft <= 0) {
      this.win();
      return;
    }

    this.collide();
  }

  draw() {
    const ctx = this.ctx;
    const { w, h } = this.world;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, w, h);

    const ts = this.tileSize;
    const cols = this.grid[0].length;
    const rows = this.grid.length;

    // maze walls
    ctx.strokeStyle = '#2f62ff';
    ctx.lineWidth = Math.max(2, ts * 0.12);
    ctx.lineJoin = 'round';

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (this.grid[r][c] === TILE.wall) {
          const x = this.offset.x + c * ts;
          const y = this.offset.y + r * ts;
          ctx.fillStyle = 'rgba(47,98,255,0.10)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeRect(x + ts*0.08, y + ts*0.08, ts*0.84, ts*0.84);
        }
      }
    }

    // dots & power
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tile = this.grid[r][c];
        if (tile !== TILE.dot && tile !== TILE.power) continue;
        const x = this.offset.x + (c + 0.5) * ts;
        const y = this.offset.y + (r + 0.5) * ts;
        const img = (tile === TILE.dot) ? this.assets.dot : this.assets.power;
        const s = (tile === TILE.dot) ? ts * 0.28 : ts * 0.55;
        ctx.drawImage(img, x - s/2, y - s/2, s, s);
      }
    }

    // actors
    const pSize = ts * 0.9;
    ctx.drawImage(this.assets.pac, this.player.px - pSize/2, this.player.py - pSize/2, pSize, pSize);

    const gSize = ts * 0.9;
    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i];
      const img = (i === 0) ? this.assets.ghost1 : this.assets.ghost2;
      // frightened tint
      if (this.powerLeft > 0) {
        ctx.globalAlpha = 0.75;
      }
      ctx.drawImage(img, g.px - gSize/2, g.py - gSize/2, gSize, gSize);
      ctx.globalAlpha = 1;
    }

    // border
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    ctx.strokeRect(this.offset.x, this.offset.y, cols*ts, rows*ts);
  }

  loop(t) {
    if (!this.running || this.paused) return;
    const dt = clamp((t - this.lastT) / 1000, 0, 0.033);
    this.lastT = t;

    this.step(dt);
    if (!this.running) return;
    this.draw();
    requestAnimationFrame(this.loop);
  }
}
