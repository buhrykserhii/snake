# SNAKE // Neon Arcade Snake Game

A full-stack Snake game with authentication, leaderboard, and personal game history.

## Stack

- **Frontend**: Vanilla HTML5 / CSS3 / JavaScript (no frameworks)
- **Backend**: PHP 8.1 (no frameworks)
- **Database**: MySQL 5.7+ / MariaDB 10.3+
- **Auth**: Session-based with CSRF protection

---

## Setup

### 1. Database

```bash
mysql -u root -p < db/schema.sql
```

This creates the `snake_game` database with `users` and `scores` tables.

### 2. Configuration

Edit `config/database.php` or set environment variables:

| Variable        | Default      | Description         |
|-----------------|--------------|---------------------|
| `SNAKE_DB_HOST` | `localhost`  | MySQL host          |
| `SNAKE_DB_PORT` | `3306`       | MySQL port          |
| `SNAKE_DB_NAME` | `snake_game` | Database name       |
| `SNAKE_DB_USER` | `root`       | MySQL user          |
| `SNAKE_DB_PASS` | _(empty)_    | MySQL password      |

### 3. Run

Serve the `snake/` directory with any PHP-capable web server:

```bash
# PHP built-in server (development only)
php -S localhost:8080 -t /path/to/snake

# Apache / Nginx
# Point document root to the snake/ directory
```

Open `http://localhost:8080` in your browser.

---

## Project Structure

```
snake/
├── index.html              Single-page app shell
├── assets/
│   ├── css/style.css       Neon arcade theme (Orbitron + Space Mono)
│   └── js/
│       ├── game.js         Snake engine (canvas, input, difficulty)
│       ├── api.js          Fetch wrapper with auto CSRF
│       └── app.js          App controller (auth, UI, leaderboard)
├── api/
│   ├── _helpers.php        Shared utilities (PDO, session, JSON, CSRF)
│   ├── csrf_token.php      GET  — returns CSRF token
│   ├── register.php        POST — register new user
│   ├── login.php           POST — login
│   ├── logout.php          POST — logout
│   ├── save_score.php      POST — save score (auth required)
│   ├── leaderboard.php     GET  — top scores with pagination
│   └── history.php         GET  — current user history (auth required)
├── config/
│   └── database.php        PDO singleton
└── db/
    └── schema.sql          Full database schema
```

---

## API Reference

All responses are JSON. Auth endpoints require a valid `csrf_token` field in the request body (fetched from `GET /api/csrf_token.php`).

### `GET /api/csrf_token.php`
Returns `{ "csrf_token": "..." }`. Call this before any POST.

### `POST /api/register.php`
```json
{ "username": "player1", "email": "p@x.com", "password": "secret123", "csrf_token": "..." }
```
Returns `{ "success": true, "user_id": 1, "username": "player1" }`.

### `POST /api/login.php`
```json
{ "email": "p@x.com", "password": "secret123", "csrf_token": "..." }
```
Returns `{ "success": true, "user_id": 1, "username": "player1" }`.

### `POST /api/logout.php`
```json
{ "csrf_token": "..." }
```

### `POST /api/save_score.php` _(auth required)_
```json
{ "score": 42, "csrf_token": "..." }
```

### `GET /api/leaderboard.php?page=1`
Returns paginated top scores with usernames.

### `GET /api/history.php?page=1` _(auth required)_
Returns current user's game history and personal best.

---

## Game Controls

| Key           | Action         |
|---------------|----------------|
| Arrow keys    | Change direction |
| W / A / S / D | Change direction |
| Space / Esc   | Pause / resume  |
| Touch swipe   | Change direction (mobile) |

Difficulty increases every 5 points (speed ramps from 150ms → 60ms floor).

---

## Security Notes

- Passwords hashed with `password_hash($pw, PASSWORD_DEFAULT)` (bcrypt)
- All DB queries use PDO prepared statements
- CSRF tokens validated on every mutating request
- `session_regenerate_id(true)` called on login/register
- Session cookies: `httponly`, `samesite=Strict`
- All user-supplied strings escaped with `htmlspecialchars` before output
