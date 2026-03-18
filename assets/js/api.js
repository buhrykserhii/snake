/**
 * API Client
 *
 * Thin fetch wrapper for all backend endpoints.
 * Automatically attaches the CSRF token to mutating requests.
 */

const API = (() => {
    const BASE = 'api';

    let _csrf  = null;
    let _fetchingCsrf = null;

    // ── CSRF ──────────────────────────────────────────────────────
    async function getCsrf() {
        if (_csrf) return _csrf;
        if (_fetchingCsrf) return _fetchingCsrf;

        _fetchingCsrf = fetch(`${BASE}/csrf_token.php`, { credentials: 'same-origin' })
            .then(r => r.json())
            .then(data => {
                _csrf         = data.csrf_token;
                _fetchingCsrf = null;
                return _csrf;
            });

        return _fetchingCsrf;
    }

    function invalidateCsrf() {
        _csrf = null;
    }

    // ── Core fetch ────────────────────────────────────────────────
    async function request(endpoint, options = {}) {
        const method = (options.method || 'GET').toUpperCase();
        const url    = `${BASE}/${endpoint}`;

        const headers = {
            'Content-Type': 'application/json',
            'Accept':       'application/json',
        };

        let body = options.body ? { ...options.body } : undefined;

        // Attach CSRF token to mutating requests
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
            const token = await getCsrf();
            if (body) {
                body.csrf_token = token;
            } else {
                body = { csrf_token: token };
            }
        }

        const response = await fetch(url, {
            method,
            credentials: 'same-origin',
            headers,
            body: body ? JSON.stringify(body) : undefined,
        });

        // After a successful POST that might rotate the session, refresh CSRF
        if (method === 'POST' && response.ok) {
            invalidateCsrf();
        }

        const data = await response.json();

        if (!response.ok) {
            const err = new Error(data.error || `HTTP ${response.status}`);
            err.status = response.status;
            err.data   = data;
            throw err;
        }

        return data;
    }

    // ── Auth ───────────────────────────────────────────────────────
    async function register(username, email, password) {
        return request('register.php', {
            method: 'POST',
            body: { username, email, password },
        });
    }

    async function login(email, password) {
        return request('login.php', {
            method: 'POST',
            body: { email, password },
        });
    }

    async function logout() {
        return request('logout.php', { method: 'POST' });
    }

    // ── Scores ─────────────────────────────────────────────────────
    async function saveScore(score) {
        return request('save_score.php', {
            method: 'POST',
            body: { score },
        });
    }

    async function getLeaderboard(page = 1) {
        return request(`leaderboard.php?page=${page}`);
    }

    async function getHistory(page = 1) {
        return request(`history.php?page=${page}`);
    }

    // ── Public ────────────────────────────────────────────────────
    return { register, login, logout, saveScore, getLeaderboard, getHistory };
})();
