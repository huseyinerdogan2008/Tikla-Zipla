/* Basit Tıkla-Zıpla oyunu (Canvas) */

const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d", { alpha: false });

const elScore = document.getElementById("score");
const elBest = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const btnStart = document.getElementById("btnStart");
const btnHow = document.getElementById("btnHow");
const how = document.getElementById("how");

const BEST_KEY = "tikla_ziplA_best_v1";
let best = Number(localStorage.getItem(BEST_KEY) || "0");
elBest.textContent = String(best);

function tierFromBest(b) {
  return Math.floor(Math.max(0, b) / 100);
}

function hsl(h, s, l, a = 1) {
  return `hsla(${h} ${s}% ${l}% / ${a})`;
}

function computeTheme(tier) {
  // Her 100 rekor için yeni bir renk ailesi (hue)
  const hue = (tier * 47) % 360;
  return {
    tier,
    accent1: hsl(hue, 92, 62, 0.22),
    accent2: hsl((hue + 120) % 360, 92, 60, 0.14),
    obstacle: hsl((hue + 12) % 360, 92, 60, 0.92),
    player: hsl((hue + 170) % 360, 90, 58, 0.95),
  };
}

function applyThemeForBest() {
  const tier = tierFromBest(best);
  if (game.theme && game.theme.tier === tier) return;
  game.theme = computeTheme(tier);
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function nowMs() {
  return performance.now();
}

function fitCanvas() {
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const parent = canvas.parentElement;
  const cssW = parent.clientWidth;
  const cssH = Math.max(260, Math.floor((cssW * 480) / 960));
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", () => {
  fitCanvas();
});

fitCanvas();

const game = {
  state: "idle", // idle | running | gameover
  lastT: nowMs(),
  t0: nowMs(),
  score: 0,
  speed: 240, // px/s (az artacak)
  gravity: 1600, // px/s^2 (daha kolay)
  jumpV: 780, // px/s (daha güçlü zıplama)
  groundPad: 28,
  nextGapPx: 420, // bir sonraki engel mesafesi
  obstacles: [],
  clouds: [],
  theme: null,
};

function reset() {
  game.lastT = nowMs();
  game.t0 = game.lastT;
  game.score = 0;
  game.speed = 240;
  game.nextGapPx = 420;
  game.obstacles = [];
  game.clouds = makeClouds();
  playerReset();
  elScore.textContent = "0";
  applyThemeForBest();
}

function start() {
  reset();
  game.state = "running";
  hideOverlay();
}

function gameOver() {
  game.state = "gameover";
  if (game.score > best) {
    best = game.score;
    localStorage.setItem(BEST_KEY, String(best));
    elBest.textContent = String(best);
    applyThemeForBest();
  }
  showOverlay(
    "Oyun bitti",
    `Skorun: ${game.score} • Yeniden başlamak için tıkla / Boşluk / R`
  );
  btnStart.textContent = "Yeniden Başlat";
}

const player = {
  x: 120,
  y: 0,
  w: 38,
  h: 44,
  vy: 0,
  onGround: true,
  maxJumps: 2,
  jumpsUsed: 0,
};

function groundY() {
  return canvas.clientHeight - game.groundPad;
}

function playerReset() {
  player.onGround = true;
  player.vy = 0;
  player.y = groundY() - player.h;
  player.jumpsUsed = 0;
}

function jump() {
  if (game.state === "idle") return start();
  if (game.state === "gameover") return start();
  if (player.jumpsUsed >= player.maxJumps) return;

  // 2. zıplama biraz daha zayıf olsun (kontrol daha kolay)
  const mult = player.jumpsUsed === 0 ? 1 : 0.92;
  player.vy = -game.jumpV * mult;
  player.onGround = false;
  player.jumpsUsed += 1;
}

function restart() {
  start();
}

function makeClouds() {
  const n = 6;
  const arr = [];
  const H = canvas.clientHeight;
  const W = canvas.clientWidth;
  for (let i = 0; i < n; i++) {
    arr.push({
      x: Math.random() * W,
      y: 30 + Math.random() * (H * 0.35),
      r: 18 + Math.random() * 18,
      s: 14 + Math.random() * 24,
    });
  }
  return arr;
}

function spawnObstacle() {
  const W = canvas.clientWidth;
  const baseH = 22 + Math.random() * 30;
  const baseW = 18 + Math.random() * 26;
  const tallChance = Math.random();
  const h = tallChance < 0.18 ? baseH * 1.45 : baseH;
  const w = baseW;
  game.obstacles.push({
    x: W + 10,
    y: groundY() - h,
    w,
    h,
  });
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function update(dt) {
  if (game.state !== "running") return;

  // hız ve skor
  game.speed += dt * 6; // daha yavaş hızlanma
  const timeAlive = (nowMs() - game.t0) / 1000;
  const score = Math.floor(timeAlive * 10);
  if (score !== game.score) {
    game.score = score;
    elScore.textContent = String(game.score);
  }

  // Rekor anlık güncellensin ve her 100'de tema değişsin
  if (game.score > best) {
    best = game.score;
    localStorage.setItem(BEST_KEY, String(best));
    elBest.textContent = String(best);
    applyThemeForBest();
  }

  // zemin/oyuncu
  player.vy += game.gravity * dt;
  player.y += player.vy * dt;
  const gy = groundY();
  if (player.y >= gy - player.h) {
    player.y = gy - player.h;
    player.vy = 0;
    player.onGround = true;
    player.jumpsUsed = 0;
  }

  // engeller
  const dx = game.speed * dt;
  for (const o of game.obstacles) {
    o.x -= dx;
  }
  game.obstacles = game.obstacles.filter((o) => o.x + o.w > -30);

  // doğuş (zaman değil MESAFE bazlı: aralıklar üst üste binmesin)
  const W = canvas.clientWidth;
  const last = game.obstacles.length ? game.obstacles[game.obstacles.length - 1] : null;
  const lastX = last ? last.x : -Infinity;
  const lastW = last ? last.w : 0;
  const tailX = lastX + lastW;

  // hız arttıkça aralık biraz azalabilir ama asla "sıkışmasın"
  const speedFactor = clamp((game.speed - 240) / 520, 0, 1);
  const minGap = 340 - speedFactor * 60; // 340 -> 280
  const maxGap = 560 - speedFactor * 90; // 560 -> 470

  if (!last || tailX < W - game.nextGapPx) {
    spawnObstacle();
    game.nextGapPx = (minGap + Math.random() * (maxGap - minGap)) | 0;
  }

  // bulutlar
  for (const c of game.clouds) {
    c.x -= c.s * dt;
    if (c.x < -80) {
      c.x = canvas.clientWidth + 80;
      c.y = 30 + Math.random() * (canvas.clientHeight * 0.35);
      c.r = 18 + Math.random() * 18;
      c.s = 14 + Math.random() * 24;
    }
  }

  // çarpışma
  for (const o of game.obstacles) {
    if (rectsOverlap(player, o)) {
      return gameOver();
    }
  }
}

function draw() {
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const theme = game.theme || computeTheme(tierFromBest(best));

  // arka plan
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, W, H);

  // hafif gradyan
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, theme.accent1);
  g.addColorStop(1, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // ikinci yumuşak vurgu
  ctx.fillStyle = theme.accent2;
  ctx.fillRect(0, 0, W, H);

  // bulutlar
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  for (const c of game.clouds) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.arc(c.x + c.r * 0.9, c.y + c.r * 0.2, c.r * 0.8, 0, Math.PI * 2);
    ctx.arc(c.x - c.r * 0.9, c.y + c.r * 0.3, c.r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // zemin
  const gy = groundY();
  ctx.strokeStyle = "rgba(255,255,255,0.20)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, gy + 1);
  ctx.lineTo(W, gy + 1);
  ctx.stroke();

  // engeller
  for (const o of game.obstacles) {
    const r = 10;
    ctx.fillStyle = theme.obstacle;
    roundedRect(ctx, o.x, o.y, o.w, o.h, r);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    roundedRect(ctx, o.x + 3, o.y + 3, Math.max(1, o.w - 6), Math.max(1, o.h - 8), r - 2);
    ctx.fill();
  }

  // oyuncu
  const px = player.x;
  const py = player.y;
  ctx.fillStyle = theme.player;
  roundedRect(ctx, px, py, player.w, player.h, 12);
  ctx.fill();

  // göz
  ctx.fillStyle = "rgba(11,16,32,0.85)";
  ctx.beginPath();
  ctx.arc(px + player.w * 0.68, py + player.h * 0.30, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // durum metni
  if (game.state === "running") {
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, Arial";
    ctx.fillText("Boşluk / Tıkla: Zıpla", 14, 18);
  }
}

function roundedRect(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function tick() {
  const t = nowMs();
  const dt = clamp((t - game.lastT) / 1000, 0, 1 / 20);
  game.lastT = t;

  update(dt);
  draw();

  requestAnimationFrame(tick);
}

function showOverlay(title, text) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

// Girişler
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  jump();
});

btnStart.addEventListener("click", () => start());
btnHow.addEventListener("click", () => {
  how.classList.toggle("hidden");
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    jump();
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    restart();
  }
});

// İlk ekran
reset();
showOverlay("Başlamak için tıkla", "Tıkla / Dokun / Boşluk ile zıpla. Çarparsan oyun biter.");
tick();
