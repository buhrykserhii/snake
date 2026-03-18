<?php

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

require_method('POST');
$user = require_auth();

$body  = json_body();
validate_csrf($body);

$score = isset($body['score']) ? (int) $body['score'] : -1;

if ($score < 0) {
    json_response(['error' => 'Score must be a non-negative integer.'], 422);
}

$db   = get_db();
$stmt = $db->prepare('INSERT INTO scores (user_id, score) VALUES (:user_id, :score)');
$stmt->execute([
    ':user_id' => $user['id'],
    ':score'   => $score,
]);

$score_id = (int) $db->lastInsertId();

json_response([
    'success'  => true,
    'score_id' => $score_id,
    'score'    => $score,
]);
