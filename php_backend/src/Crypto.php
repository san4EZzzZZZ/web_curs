<?php
declare(strict_types=1);

namespace Ticklt;

final class Crypto
{
    public static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    public static function base64UrlDecode(string $data): string
    {
        $pad = strlen($data) % 4;
        if ($pad !== 0) {
            $data .= str_repeat('=', 4 - $pad);
        }
        $decoded = base64_decode(strtr($data, '-_', '+/'), true);
        return $decoded === false ? '' : $decoded;
    }

    public static function hashPassword(string $password): string
    {
        $salt = random_bytes(16);
        $key = hash_pbkdf2('sha256', $password, $salt, 200000, 32, true);
        return bin2hex($salt) . '$' . bin2hex($key);
    }

    public static function verifyPassword(string $password, string $stored): bool
    {
        $parts = explode('$', $stored, 2);
        if (count($parts) !== 2) {
            return false;
        }
        [$saltHex, $keyHex] = $parts;
        $salt = hex2bin($saltHex);
        $expected = hex2bin($keyHex);
        if ($salt === false || $expected === false) {
            return false;
        }
        $check = hash_pbkdf2('sha256', $password, $salt, 200000, 32, true);
        return hash_equals($expected, $check);
    }

    public static function hashResetToken(string $raw, string $secret): string
    {
        return hash('sha256', $raw . ':' . $secret);
    }

    public static function hashInviteToken(string $raw, string $secret): string
    {
        return hash('sha256', 'invite:' . $raw . ':' . $secret);
    }
}

