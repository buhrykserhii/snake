<?php

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

require_method('POST');
boot_session();

$body = json_body();
validate_csrf($body);

// Destroy session completely
$_SESSION = [];

if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(
        session_name(),
        '',
        time() - 42000,
        $params['path'],
        $params['domain'],
        $params['secure'],
        $params['httponly']
    );
}

session_destroy();

json_response(['success' => true]);
