/**
 * Snake Game Engine
 *
 * Manages the HTML5 canvas game loop, input, rendering, scoring,
 * and difficulty scaling. Does NOT communicate with the backend —
 * that's handled by app.js via the onGameOver callback.
 */

const SnakeGame = (() => {
    // ── Constants ────────────────────────────────────────────────
    const CELL        = 20;          // px per grid cell
    const GRID        = 20;          // cells per side  (400×400 canvas)
    const CANVAS_SIZE = CELL * GRID; // 400px

    const SPEED_BASE  = 220;         // starting ms per tick
    const SPEED_MIN   = 60;          // fastest ms per tick
    const SPEED_STEP  = 20;          // ms reduction per 5 points

    // Colour palette (mirrors CSS variables for canvas)
    const COLOR = {
        bg:           '#060610',
        grid:         'rgba(0,255,136,0.04)',
        snake_head:   '#00ff88',
        snake_body:   '#00cc6a',
        snake_tail:   '#007744',
        food:         '#ff3366',
        food_glow:    'rgba(255,51,102,0.6)',
        text_overlay: '#e0e0ff',
    };

    // Directions
    const DIR = { UP: 'UP', DOWN: 'DOWN', LEFT: 'LEFT', RIGHT: 'RIGHT' };
    const OPPOSITE = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
    const DELTA = {
        UP:    { x: 0,  y: -1 },
        DOWN:  { x: 0,  y:  1 },
        LEFT:  { x: -1, y:  0 },
        RIGHT: { x: 1,  y:  0 },
    };

    // ── State ─────────────────────────────────────────────────────
    let canvas, ctx;
    let snake, food, dir, nextDir;
    let score, highScore, speedLevel;
    let loopId    = null;   // setInterval id
    let running   = false;
    let paused    = false;
    let gameOver  = false;

    // Callbacks set by init()
    let onScoreChange = () => {};
    let onGameOver    = () => {};
    let onSpeedChange = () => {};

    // ── Init ───────────────────────────────────────────────────────
    function init(canvasEl, callbacks = {}) {
        canvas  = canvasEl;
        ctx     = canvas.getContext('2d');
        canvas.width  = CANVAS_SIZE;
        canvas.height = CANVAS_SIZE;

        onScoreChange = callbacks.onScoreChange || (() => {});
        onGameOver    = callbacks.onGameOver    || (() => {});
        onSpeedChange = callbacks.onSpeedChange || (() => {});

        highScore = 0;

        bindInput();
        drawIdle();
    }

    // ── Start / Restart ────────────────────────────────────────────
    function start() {
        clearInterval(loopId);

        snake      = [{ x: 10, y: 10 }];
        food       = randomFood();
        dir        = DIR.RIGHT;
        nextDir    = DIR.RIGHT;
        score      = 0;
        speedLevel = 0;
        running    = true;
        paused     = false;
        gameOver   = false;

        onScoreChange(0);
        onSpeedChange(0);

        schedule();
    }

    function schedule() {
        clearInterval(loopId);
        const interval = Math.max(SPEED_MIN, SPEED_BASE - speedLevel * SPEED_STEP);
        loopId = setInterval(tick, interval);
    }

    // ── Game Loop ──────────────────────────────────────────────────
    function tick() {
        if (paused || !running) return;

        dir = nextDir;

        const head   = snake[0];
        const delta  = DELTA[dir];
        const newHead = { x: head.x + delta.x, y: head.y + delta.y };

        // Wall collision
        if (
            newHead.x < 0 || newHead.x >= GRID ||
            newHead.y < 0 || newHead.y >= GRID
        ) {
            endGame();
            return;
        }

        // Self collision (skip tail since it moves)
        for (let i = 0; i < snake.length - 1; i++) {
            if (snake[i].x === newHead.x && snake[i].y === newHead.y) {
                endGame();
                return;
            }
        }

        const ate = newHead.x === food.x && newHead.y === food.y;

        snake.unshift(newHead);
        if (!ate) {
            snake.pop();
        } else {
            score++;
            onScoreChange(score);

            if (score > highScore) highScore = score;

            // Increase speed every 5 points
            const newLevel = Math.floor(score / 5);
            if (newLevel > speedLevel) {
                speedLevel = newLevel;
                onSpeedChange(speedLevel);
                schedule();
            }

            food = randomFood();
        }

        draw();
    }

    function endGame() {
        clearInterval(loopId);
        running  = false;
        gameOver = true;
        drawGameOver();
        onGameOver(score);
    }

    // ── Input ──────────────────────────────────────────────────────
    function bindInput() {
        document.addEventListener('keydown', handleKey);

        // Touch support
        let touchStartX = 0, touchStartY = 0;
        canvas.addEventListener('touchstart', e => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            e.preventDefault();
        }, { passive: false });

        canvas.addEventListener('touchend', e => {
            const dx = e.changedTouches[0].clientX - touchStartX;
            const dy = e.changedTouches[0].clientY - touchStartY;
            if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
            if (Math.abs(dx) > Math.abs(dy)) {
                changeDir(dx > 0 ? DIR.RIGHT : DIR.LEFT);
            } else {
                changeDir(dy > 0 ? DIR.DOWN : DIR.UP);
            }
            e.preventDefault();
        }, { passive: false });
    }

    function handleKey(e) {
        const map = {
            ArrowUp:    DIR.UP,
            ArrowDown:  DIR.DOWN,
            ArrowLeft:  DIR.LEFT,
            ArrowRight: DIR.RIGHT,
            w: DIR.UP, W: DIR.UP,
            s: DIR.DOWN, S: DIR.DOWN,
            a: DIR.LEFT, A: DIR.LEFT,
            d: DIR.RIGHT, D: DIR.RIGHT,
        };

        if (map[e.key]) {
            e.preventDefault();
            changeDir(map[e.key]);
            return;
        }

        if (e.key === ' ' || e.key === 'Escape') {
            e.preventDefault();
            togglePause();
        }
    }

    function changeDir(newDir) {
        if (!running || paused) return;
        if (newDir !== OPPOSITE[dir]) {
            nextDir = newDir;
        }
    }

    function togglePause() {
        if (!running && !paused) return;
        paused = !paused;
        if (!paused) {
            schedule();
        } else {
            clearInterval(loopId);
            drawPaused();
        }
    }

    // ── Food placement ──────────────────────────────────────────────
    function randomFood() {
        const occupied = new Set(snake.map(s => `${s.x},${s.y}`));
        let pos;
        do {
            pos = {
                x: Math.floor(Math.random() * GRID),
                y: Math.floor(Math.random() * GRID),
            };
        } while (occupied.has(`${pos.x},${pos.y}`));
        return pos;
    }

    // ── Rendering ──────────────────────────────────────────────────
    function draw() {
        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        drawBackground();
        drawFood();
        drawSnake();
    }

    function drawBackground() {
        ctx.fillStyle = COLOR.bg;
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        // Subtle grid lines
        ctx.strokeStyle = COLOR.grid;
        ctx.lineWidth   = 0.5;
        for (let i = 0; i <= GRID; i++) {
            ctx.beginPath();
            ctx.moveTo(i * CELL, 0);
            ctx.lineTo(i * CELL, CANVAS_SIZE);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * CELL);
            ctx.lineTo(CANVAS_SIZE, i * CELL);
            ctx.stroke();
        }
    }

    function drawSnake() {
        const len = snake.length;
        snake.forEach((seg, i) => {
            const t = i / Math.max(len - 1, 1); // 0 = head, 1 = tail

            // Gradient from head colour to tail colour
            if (i === 0) {
                ctx.fillStyle = COLOR.snake_head;
                // glow on head
                ctx.shadowColor = COLOR.snake_head;
                ctx.shadowBlur  = 14;
            } else {
                const r = lerp(0x00, 0x00, t);
                const g = lerp(0xff, 0x77, t);
                const b = lerp(0x88, 0x44, t);
                ctx.fillStyle = `rgb(${r},${g},${b})`;
                ctx.shadowBlur = 0;
            }

            const inset = i === 0 ? 1 : 2;
            roundRect(
                ctx,
                seg.x * CELL + inset,
                seg.y * CELL + inset,
                CELL - inset * 2,
                CELL - inset * 2,
                i === 0 ? 5 : 3
            );
            ctx.fill();
        });
        ctx.shadowBlur = 0;
    }

    function drawFood() {
        const cx = food.x * CELL + CELL / 2;
        const cy = food.y * CELL + CELL / 2;
        const r  = CELL / 2 - 3;

        // Outer glow
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r + 4);
        grad.addColorStop(0, COLOR.food);
        grad.addColorStop(0.5, COLOR.food_glow);
        grad.addColorStop(1, 'transparent');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
        ctx.fill();

        // Core dot
        ctx.shadowColor = COLOR.food;
        ctx.shadowBlur  = 12;
        ctx.fillStyle   = COLOR.food;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    function drawIdle() {
        drawBackground();

        ctx.fillStyle = 'rgba(0,255,136,0.06)';
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }

    function drawPaused() {
        draw();
        ctx.fillStyle = 'rgba(6,6,16,0.6)';
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        ctx.font         = `bold 14px 'Orbitron', monospace`;
        ctx.fillStyle    = '#00ff88';
        ctx.textAlign    = 'center';
        ctx.shadowColor  = '#00ff88';
        ctx.shadowBlur   = 14;
        ctx.fillText('PAUSED', CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 6);
        ctx.shadowBlur = 0;
    }

    function drawGameOver() {
        draw();
        ctx.fillStyle = 'rgba(6,6,16,0.55)';
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }

    // ── Helpers ────────────────────────────────────────────────────
    function lerp(a, b, t) {
        return Math.round(a + (b - a) * t);
    }

    function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.lineTo(x + w - r, y);
        c.quadraticCurveTo(x + w, y, x + w, y + r);
        c.lineTo(x + w, y + h - r);
        c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        c.lineTo(x + r, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h - r);
        c.lineTo(x, y + r);
        c.quadraticCurveTo(x, y, x + r, y);
        c.closePath();
    }

    // ── Public API ─────────────────────────────────────────────────
    return {
        init,
        start,
        stop: () => {
            clearInterval(loopId);
            running = false;
        },
        isRunning: () => running,
        isPaused:  () => paused,
        getScore:  () => score,
        getHighScore: () => highScore,
        CANVAS_SIZE,
    };
})();
