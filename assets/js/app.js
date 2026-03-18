/**
 * App Controller
 *
 * Manages authentication state, UI routing between the auth modal
 * and game screen, and coordinates game events with the backend.
 */

(() => {
    // ── DOM refs ───────────────────────────────────────────────────
    const $ = id => document.getElementById(id);

    const elModalBackdrop    = $('modal-backdrop');
    const elTabLogin         = $('tab-login');
    const elTabRegister      = $('tab-register');
    const elFormLogin        = $('form-login');
    const elFormRegister     = $('form-register');

    const elLoginEmail       = $('login-email');
    const elLoginPassword    = $('login-password');
    const elLoginError       = $('login-error');
    const elBtnLoginSubmit   = $('btn-login-submit');

    const elRegUsername      = $('reg-username');
    const elRegEmail         = $('reg-email');
    const elRegPassword      = $('reg-password');
    const elRegError         = $('reg-error');
    const elBtnRegSubmit     = $('btn-reg-submit');

    const elHeaderUser       = $('header-user');
    const elHeaderUsername   = $('header-username');
    const elBtnLogout          = $('btn-logout');
    const elBtnLoginHeader     = $('btn-login-header');
    const elBtnOverlaySignin   = $('btn-overlay-signin');

    const elGameCanvas       = $('game-canvas');
    const elOverlayStart     = $('overlay-start');
    const elOverlayGameOver  = $('overlay-gameover');
    const elOverlayPaused    = $('overlay-paused');
    const elBtnStart         = $('btn-start');
    const elBtnRestart       = $('btn-restart');
    const elBtnResume        = $('btn-resume');

    const elScoreCurrent     = $('score-current');
    const elScoreHigh        = $('score-high');
    const elOverlayFinalScore = $('overlay-final-score');
    const elSpeedDots        = document.querySelectorAll('.speed-dot');

    const elLeaderboardBody  = $('leaderboard-body');
    const elHistoryBody      = $('history-body');
    const elBtnLbPrev        = $('lb-prev');
    const elBtnLbNext        = $('lb-next');
    const elBtnHistPrev      = $('hist-prev');
    const elBtnHistNext      = $('hist-next');
    const elBestChip         = $('best-chip');
    const elBestScore        = $('best-score-val');
    const elToastContainer   = $('toast-container');

    // ── State ──────────────────────────────────────────────────────
    let currentUser  = null;   // { id, username } or null
    let lbPage       = 1;
    let lbLastPage   = 1;
    let histPage     = 1;
    let histLastPage = 1;

    // ── Boot ───────────────────────────────────────────────────────
    async function boot() {
        // Initialise the game engine (canvas stays hidden until needed)
        SnakeGame.init(elGameCanvas, {
            onScoreChange: handleScoreChange,
            onGameOver:    handleGameOver,
            onSpeedChange: handleSpeedChange,
        });

        // Try to detect existing session
        try {
            const data = await API.getHistory(1);
            setUser({ id: null, username: data.username });
            data.best && showBest(data.best);
            renderHistory(data);
        } catch (err) {
            if (err.status !== 401) {
                console.warn('Session check failed:', err);
            }
            setUser(null);
        }

        loadLeaderboard();
        bindEvents();
    }

    // ── Auth state ─────────────────────────────────────────────────
    function setUser(user) {
        currentUser = user;
        if (user) {
            elHeaderUser.classList.remove('hidden');
            elBtnLogout.classList.remove('hidden');
            elBtnLoginHeader.classList.add('hidden');
            elBtnOverlaySignin.classList.add('hidden');
            elHeaderUsername.textContent = user.username;
            elModalBackdrop.classList.add('hidden');
        } else {
            elHeaderUser.classList.add('hidden');
            elBtnLogout.classList.add('hidden');
            elBtnLoginHeader.classList.remove('hidden');
            elBtnOverlaySignin.classList.remove('hidden');
        }
    }

    // ── Score display ──────────────────────────────────────────────
    function handleScoreChange(score) {
        elScoreCurrent.textContent = score;
        elScoreCurrent.classList.remove('bump');
        void elScoreCurrent.offsetWidth; // reflow trick
        elScoreCurrent.classList.add('bump');
        setTimeout(() => elScoreCurrent.classList.remove('bump'), 150);

        const hi = SnakeGame.getHighScore();
        elScoreHigh.textContent = hi;
    }

    function handleSpeedChange(level) {
        const MAX_DOTS = elSpeedDots.length;
        elSpeedDots.forEach((dot, i) => {
            dot.classList.toggle('active', i < Math.min(level + 1, MAX_DOTS));
        });
    }

    // ── Game events ────────────────────────────────────────────────
    function startGame() {
        elOverlayStart.classList.add('hidden');
        elOverlayGameOver.classList.add('hidden');
        elOverlayPaused.classList.add('hidden');
        SnakeGame.start();
    }

    async function handleGameOver(score) {
        elOverlayFinalScore.textContent = score;
        elOverlayGameOver.classList.remove('hidden');

        if (!currentUser) return;

        try {
            await API.saveScore(score);
            toast('Score saved!', 'success');
            loadLeaderboard();
            loadHistory();
        } catch (err) {
            if (err.status === 401) {
                toast('Login to save scores', 'error');
            } else {
                toast('Could not save score', 'error');
            }
        }
    }

    // ── Auth modal ─────────────────────────────────────────────────
    function showModal(tab = 'login') {
        elModalBackdrop.classList.remove('hidden');
        switchTab(tab);
    }

    function switchTab(tab) {
        const isLogin = tab === 'login';
        elTabLogin.classList.toggle('active', isLogin);
        elTabRegister.classList.toggle('active', !isLogin);
        elFormLogin.classList.toggle('hidden', !isLogin);
        elFormRegister.classList.toggle('hidden', isLogin);
        clearErrors();
    }

    function clearErrors() {
        elLoginError.textContent   = '';
        elRegError.textContent     = '';
    }

    // ── Login ──────────────────────────────────────────────────────
    async function submitLogin(e) {
        e.preventDefault();
        elLoginError.textContent = '';
        const email    = elLoginEmail.value.trim();
        const password = elLoginPassword.value;

        if (!email || !password) {
            elLoginError.textContent = 'All fields are required.';
            return;
        }

        setLoading(elBtnLoginSubmit, true);
        try {
            const data = await API.login(email, password);
            setUser({ id: data.user_id, username: data.username });
            elLoginEmail.value    = '';
            elLoginPassword.value = '';
            toast(`Welcome back, ${data.username}!`, 'success');
            loadHistory();
        } catch (err) {
            elLoginError.textContent = err.message || 'Login failed.';
        } finally {
            setLoading(elBtnLoginSubmit, false);
        }
    }

    // ── Register ───────────────────────────────────────────────────
    async function submitRegister(e) {
        e.preventDefault();
        elRegError.textContent = '';
        const username = elRegUsername.value.trim();
        const email    = elRegEmail.value.trim();
        const password = elRegPassword.value;

        if (!username || !email || !password) {
            elRegError.textContent = 'All fields are required.';
            return;
        }

        setLoading(elBtnRegSubmit, true);
        try {
            const data = await API.register(username, email, password);
            setUser({ id: data.user_id, username: data.username });
            elRegUsername.value = '';
            elRegEmail.value    = '';
            elRegPassword.value = '';
            toast(`Welcome, ${data.username}!`, 'success');
            loadHistory();
        } catch (err) {
            elRegError.textContent = err.message || 'Registration failed.';
        } finally {
            setLoading(elBtnRegSubmit, false);
        }
    }

    // ── Logout ─────────────────────────────────────────────────────
    async function doLogout() {
        try {
            await API.logout();
        } catch (_) { /* swallow */ }
        setUser(null);
        SnakeGame.stop();
        elOverlayStart.classList.remove('hidden');
        elOverlayGameOver.classList.add('hidden');
        renderHistory(null);
        showBest(0);
        toast('Signed out.', 'success');
    }

    // ── Leaderboard ────────────────────────────────────────────────
    async function loadLeaderboard(page = lbPage) {
        try {
            const data = await API.getLeaderboard(page);
            lbPage     = data.page;
            lbLastPage = data.last_page;
            renderLeaderboard(data);
        } catch (err) {
            console.warn('Leaderboard load failed:', err);
        }
    }

    function renderLeaderboard(data) {
        if (!data || data.entries.length === 0) {
            elLeaderboardBody.innerHTML = '<div class="panel-empty">No scores yet. Be the first!</div>';
        } else {
            elLeaderboardBody.innerHTML = data.entries.map(e => {
                const rankClass = e.rank === 1 ? 'gold' : e.rank === 2 ? 'silver' : e.rank === 3 ? 'bronze' : '';
                const isMeCls   = currentUser && e.username === currentUser.username ? 'is-me' : '';
                return `<div class="leaderboard-row">
                    <span class="rank-num ${rankClass}">#${e.rank}</span>
                    <span class="lb-username ${isMeCls}">${escHtml(e.username)}</span>
                    <span class="lb-score">${e.score}</span>
                </div>`;
            }).join('');
        }

        elBtnLbPrev.disabled = lbPage <= 1;
        elBtnLbNext.disabled = lbPage >= lbLastPage;
    }

    // ── History ────────────────────────────────────────────────────
    async function loadHistory(page = histPage) {
        if (!currentUser) return;
        try {
            const data = await API.getHistory(page);
            histPage     = data.page;
            histLastPage = data.last_page;
            showBest(data.best);
            renderHistory(data);
        } catch (err) {
            if (err.status !== 401) console.warn('History load failed:', err);
        }
    }

    function renderHistory(data) {
        if (!data || data.entries.length === 0) {
            elHistoryBody.innerHTML = '<div class="panel-empty">No games played yet.</div>';
        } else {
            elHistoryBody.innerHTML = data.entries.map(e => {
                const d = new Date(e.created_at);
                const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                const timeStr = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
                return `<div class="history-row">
                    <span class="hist-score">${e.score}</span>
                    <span class="hist-date">${dateStr} ${timeStr}</span>
                </div>`;
            }).join('');
        }

        elBtnHistPrev.disabled = histPage <= 1;
        elBtnHistNext.disabled = histPage >= histLastPage;
    }

    function showBest(score) {
        if (score > 0) {
            elBestChip.classList.remove('hidden');
            elBestScore.textContent = score;
        } else {
            elBestChip.classList.add('hidden');
        }
    }

    // ── Toast notifications ────────────────────────────────────────
    function toast(message, type = 'success') {
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.textContent = message;
        elToastContainer.appendChild(el);

        setTimeout(() => {
            el.style.animation = 'toast-out 0.3s ease forwards';
            el.addEventListener('animationend', () => el.remove());
        }, 3000);
    }

    // ── Helpers ────────────────────────────────────────────────────
    function setLoading(btn, loading) {
        btn.disabled = loading;
        btn.dataset.originalText = btn.dataset.originalText || btn.textContent;
        btn.innerHTML = loading
            ? '<span class="spinner"></span>'
            : btn.dataset.originalText;
    }

    function escHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // ── Event bindings ─────────────────────────────────────────────
    function bindEvents() {
        // Auth modal tabs
        elTabLogin.addEventListener('click',    () => switchTab('login'));
        elTabRegister.addEventListener('click', () => switchTab('register'));

        // Form submissions
        elFormLogin.addEventListener('submit',    submitLogin);
        elFormRegister.addEventListener('submit', submitRegister);

        // Header actions
        elBtnLogout.addEventListener('click',      doLogout);
        elBtnLoginHeader.addEventListener('click', () => showModal('login'));

        // Game controls
        elBtnStart.addEventListener('click',   startGame);
        elBtnRestart.addEventListener('click', startGame);
        elBtnResume.addEventListener('click',  () => {
            elOverlayPaused.classList.add('hidden');
            // Resume is handled by Space key in game engine;
            // clicking here simulates that
            document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
        });

        // Leaderboard pagination
        elBtnLbPrev.addEventListener('click', () => loadLeaderboard(lbPage - 1));
        elBtnLbNext.addEventListener('click', () => loadLeaderboard(lbPage + 1));

        // History pagination
        elBtnHistPrev.addEventListener('click', () => loadHistory(histPage - 1));
        elBtnHistNext.addEventListener('click', () => loadHistory(histPage + 1));

        // Close modal by clicking backdrop
        elModalBackdrop.addEventListener('click', e => {
            if (e.target === elModalBackdrop) {
                elModalBackdrop.classList.add('hidden');
            }
        });
    }

    // ── Kick off ───────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', boot);
})();
