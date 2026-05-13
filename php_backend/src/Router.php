<?php
declare(strict_types=1);

namespace Ticklt;

final class Router
{
    /** @var array<int,array{method:string,pattern:string,regex:string,keys:array<int,string>,handler:array{0:string,1:string},protected:bool}> */
    private array $routes = [];

    public function get(string $pattern, array $handler, bool $protected = false): void
    {
        $this->add('GET', $pattern, $handler, $protected);
    }

    public function post(string $pattern, array $handler, bool $protected = false): void
    {
        $this->add('POST', $pattern, $handler, $protected);
    }

    public function patch(string $pattern, array $handler, bool $protected = false): void
    {
        $this->add('PATCH', $pattern, $handler, $protected);
    }

    public function delete(string $pattern, array $handler, bool $protected = false): void
    {
        $this->add('DELETE', $pattern, $handler, $protected);
    }

    private function add(string $method, string $pattern, array $handler, bool $protected): void
    {
        $keys = [];
        $regex = preg_replace_callback('/\\{([a-zA-Z_][a-zA-Z0-9_]*)\\}/', function ($m) use (&$keys) {
            $keys[] = $m[1];
            return '([^/]+)';
        }, $pattern);
        $regex = '#^' . $regex . '$#';
        $this->routes[] = [
            'method' => $method,
            'pattern' => $pattern,
            'regex' => $regex,
            'keys' => $keys,
            'handler' => [$handler[0], $handler[1]],
            'protected' => $protected,
        ];
    }

    /** @return array{handler:array{0:string,1:string},params:array<string,string>,protected:bool}|null */
    public function match(string $method, string $uri): ?array
    {
        $path = parse_url($uri, PHP_URL_PATH);
        if (!is_string($path)) {
            $path = '/';
        }
        $path = rtrim($path, '/') ?: '/';

        foreach ($this->routes as $route) {
            if ($route['method'] !== strtoupper($method)) {
                continue;
            }
            if (!preg_match($route['regex'], $path, $m)) {
                continue;
            }
            $params = [];
            foreach ($route['keys'] as $idx => $key) {
                $params[$key] = (string)$m[$idx + 1];
            }
            return [
                'handler' => $route['handler'],
                'params' => $params,
                'protected' => $route['protected'],
            ];
        }
        return null;
    }
}

