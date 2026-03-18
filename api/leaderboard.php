<?php

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

require_method('GET');

$per_page = 10;
$page     = max(1, (int) ($_GET['page'] ?? 1));
$offset   = ($page - 1) * $per_page;

$db = get_db();

// Total count for pagination metadata
$count_stmt = $db->query('SELECT COUNT(*) FROM scores');
$total      = (int) $count_stmt->fetchColumn();

$stmt = $db->prepare(
    'SELECT s.id, s.score, s.created_at, u.username
     FROM scores s
     INNER JOIN users u ON u.id = s.user_id
     ORDER BY s.score DESC, s.created_at ASC
     LIMIT :limit OFFSET :offset'
);
$stmt->bindValue(':limit',  $per_page, PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset,   PDO::PARAM_INT);
$stmt->execute();

$rows = $stmt->fetchAll();

$rank    = ($page - 1) * $per_page;
$entries = array_map(static function (array $row) use (&$rank): array {
    $rank++;
    return [
        'rank'       => $rank,
        'username'   => h($row['username']),
        'score'      => (int) $row['score'],
        'created_at' => $row['created_at'],
    ];
}, $rows);

json_response([
    'entries'   => $entries,
    'page'      => $page,
    'per_page'  => $per_page,
    'total'     => $total,
    'last_page' => (int) ceil($total / $per_page),
]);
