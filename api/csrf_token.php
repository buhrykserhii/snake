<?php

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

require_method('GET');
boot_session();

json_response(['csrf_token' => csrf_token()]);
