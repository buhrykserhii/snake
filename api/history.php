<?php

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

require_method('GET');
$user = require_auth();

$per_page = 10;
$page     = max(1, (int) ($_GET['page'] ?? 1));
$offset   = ($page - 1) * $per_page;

$db = get_db();

$count_stmt = $db->prepare('SELECT COUNT(*) FROM scores WHERE user_id = :uid');
$count_stmt->execute([':uid' => $user['id']]);
$total = (int) $count_stmt->fetchColumn();

$stmt = $db->prepare(
    'SELECT id, score, created_at
     FROM scores
     WHERE user_id = :uid
     ORDER BY created_at DESC
     LIMIT :limit OFFSET :offset'
);
$stmt->bindValue(':uid',    $user['id'], PDO::PARAM_INT);
$stmt->bindValue(':limit',  $per_page,   PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset,     PDO::PARAM_INT);
$stmt->execute();

$rows = $stmt->fetchAll();

$entries = array_map(static function (array $row): array {
    return [
        'id'         => (int) $row['id'],
        'score'      => (int) $row['score'],
        'created_at' => $row['created_at'],
    ];
}, $rows);

// Best score for the user
$best_stmt = $db->prepare('SELECT MAX(score) FROM scores WHERE user_id = :uid');
$best_stmt->execute([':uid' => $user['id']]);
$best = (int) $best_stmt->fetchColumn();

json_response([
    'username'  => h($user['username']),
    'best'      => $best,
    'entries'   => $entries,
    'page'      => $page,
    'per_page'  => $per_page,
    'total'     => $total,
    'last_page' => (int) ceil($total / $per_page),
]);
