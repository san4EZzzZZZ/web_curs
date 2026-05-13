<?php
declare(strict_types=1);

namespace Ticklt;

use PDO;

final class Auth
{
    public function __construct(
        private readonly PDO $db,
        private readonly Config $config,
    ) {}

    /** @return array{id:int,email:string,full_name:string,marketing_consent:bool} */
    public function requireUser(): array
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (!is_string($header) || !str_starts_with($header, 'Bearer ')) {
            Http::error(401, 'Not authenticated');
        }
        $token = trim(substr($header, 7));
        $payload = Jwt::decodeAndVerify($token, $this->config->secretKey);
        if (!is_array($payload) || !isset($payload['sub'])) {
            Http::error(401, 'Not authenticated');
        }
        $userId = (int)$payload['sub'];
        if ($userId <= 0) {
            Http::error(401, 'Not authenticated');
        }
        $stmt = $this->db->prepare('SELECT id,email,full_name,marketing_consent FROM users WHERE id = :id');
        $stmt->execute([':id' => $userId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error(401, 'Not authenticated');
        }
        return [
            'id' => (int)$row['id'],
            'email' => (string)$row['email'],
            'full_name' => (string)$row['full_name'],
            'marketing_consent' => ((int)$row['marketing_consent']) === 1,
        ];
    }

    public function createAccessToken(int $userId, int $expiresMinutes = 60): string
    {
        $payload = [
            'sub' => (string)$userId,
            'exp' => time() + ($expiresMinutes * 60),
        ];
        return Jwt::encode($payload, $this->config->secretKey);
    }
}

