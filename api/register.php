<?php

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

require_method('POST');
boot_session();

$body = json_body();

// Validate CSRF
validate_csrf($body);

$username = trim((string) ($body['username'] ?? ''));
$email    = trim((string) ($body['email']    ?? ''));
$password = (string) ($body['password'] ?? '');

// Input validation
$errors = [];

if ($username === '' || strlen($username) < 3 || strlen($username) > 50) {
    $errors[] = 'Username must be between 3 and 50 characters.';
}

if (!preg_match('/^[a-zA-Z0-9_\-]+$/', $username)) {
    $errors[] = 'Username may only contain letters, numbers, underscores, and hyphens.';
}

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors[] = 'A valid email address is required.';
}

if (strlen($password) < 8) {
    $errors[] = 'Password must be at least 8 characters long.';
}

if (!empty($errors)) {
    json_response(['error' => implode(' ', $errors)], 422);
}

$db = get_db();

// Check uniqueness
$stmt = $db->prepare('SELECT id FROM users WHERE email = :email OR username = :username LIMIT 1');
$stmt->execute([':email' => $email, ':username' => $username]);
$existing = $stmt->fetch();

if ($existing !== false) {
    json_response(['error' => 'Email or username is already taken.'], 409);
}

$hash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $db->prepare(
    'INSERT INTO users (username, email, password_hash) VALUES (:username, :email, :hash)'
);
$stmt->execute([
    ':username' => $username,
    ':email'    => $email,
    ':hash'     => $hash,
]);

$user_id = (int) $db->lastInsertId();

// Log the user in immediately after registration
session_regenerate_id(true);
$_SESSION['user_id']  = $user_id;
$_SESSION['username'] = $username;

json_response([
    'success'  => true,
    'user_id'  => $user_id,
    'username' => h($username),
]);
