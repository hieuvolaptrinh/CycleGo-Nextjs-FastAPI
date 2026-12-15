<?php

require_once __DIR__ . '/../plugins/login-servers.php';

return new AdminerLoginServers([
    'CycleGo PostgreSQL' => [
        'server' => 'postgres',
        'driver' => 'pgsql',
    ],
]);
