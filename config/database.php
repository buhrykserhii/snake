<?php

declare(strict_types=1);

/**
 * Database configuration and PDO singleton.
 *
 * Edit the constants below to match your environment,
 * or define them as environment variables before including this file.
 */

define('DB_HOST', getenv('SNAKE_DB_HOST') ?: 'localhost');
define('DB_PORT', getenv('SNAKE_DB_PORT') ?: '3306');
define('DB_NAME', getenv('SNAKE_DB_NAME') ?: 'snake_game');
define('DB_USER', getenv('SNAKE_DB_USER') ?: 'root');
define('DB_PASS', getenv('SNAKE_DB_PASS') ?: '');
define('DB_CHARSET', 'utf8mb4');

/**
 * Returns the shared PDO instance, creating it on first call.
 *
 * @throws PDOException If connection fails.
 */
function get_db(): PDO
{
    static $pdo = null;

    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=%s',
            DB_HOST,
            DB_PORT,
            DB_NAME,
            DB_CHARSET
        );

        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }

    return $pdo;
}
