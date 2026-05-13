<?php
declare(strict_types=1);

namespace Ticklt;

final class Jwt
{
    /** @param array<string,mixed> $payload */
    public static function encode(array $payload, string $secret): string
    {
        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $h = Crypto::base64UrlEncode(json_encode($header, JSON_UNESCAPED_SLASHES));
        $p = Crypto::base64UrlEncode(json_encode($payload, JSON_UNESCAPED_SLASHES));
        $sig = hash_hmac('sha256', $h . '.' . $p, $secret, true);
        $s = Crypto::base64UrlEncode($sig);
        return $h . '.' . $p . '.' . $s;
    }

    /** @return array<string,mixed>|null */
    public static function decodeAndVerify(string $token, string $secret): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }
        [$h, $p, $s] = $parts;
        $sig = Crypto::base64UrlDecode($s);
        if ($sig === '') {
            return null;
        }
        $expected = hash_hmac('sha256', $h . '.' . $p, $secret, true);
        if (!hash_equals($expected, $sig)) {
            return null;
        }
        $payloadRaw = Crypto::base64UrlDecode($p);
        $payload = json_decode($payloadRaw, true);
        if (!is_array($payload)) {
            return null;
        }
        if (isset($payload['exp']) && is_numeric($payload['exp'])) {
            if ((int)$payload['exp'] < time()) {
                return null;
            }
        }
        return $payload;
    }
}

