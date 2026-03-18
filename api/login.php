<?php

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

require_method('POST');
boot_session();

$body = json_body();

validate_csrf($body);

$email    = trim((string) ($body['email']    ?? ''));
$password = (string) ($body['password'] ?? '');

if ($email === '' || $password === '') {
    json_response(['error' => 'Email and password are required.'], 422);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_response(['error' => 'Invalid email format.'], 422);
}

$db   = get_db();
$stmt = $db->prepare('SELECT id, username, password_hash FROM users WHERE email = :email LIMIT 1');
$stmt->execute([':email' => $email]);
$user = $stmt->fetch();

// Constant-time comparison to resist timing attacks
if ($user === false || !password_verify($password, $user['password_hash'])) {
    json_response(['error' => 'Invalid email or password.'], 401);
}

session_regenerate_id(true);
$_SESSION['user_id']  = (int) $user['id'];
$_SESSION['username'] = $user['username'];

json_response([
    'success'  => true,
    'user_id'  => (int) $user['id'],
    'username' => h($user['username']),
]);
