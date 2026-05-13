Param(
    [string]$EnvPath = '.env',
    [string]$PgDumpPath = '',
    [string]$PsqlPath = '',
    [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Read-DotEnv([string]$path) {
    $map = @{}
    if (-not (Test-Path -LiteralPath $path)) { return $map }
    foreach ($line in Get-Content -LiteralPath $path) {
        $t = $line.Trim()
        if ($t.Length -eq 0) { continue }
        if ($t.StartsWith('#')) { continue }
        $idx = $t.IndexOf('=')
        if ($idx -lt 1) { continue }
        $k = $t.Substring(0, $idx).Trim()
        $v = $t.Substring($idx + 1).Trim().Trim('"').Trim("'")
        if ($k.Length -gt 0) { $map[$k] = $v }
    }
    return $map
}

function Resolve-Exe([string]$name, [string]$explicitPath, [string[]]$searchRoots) {
    if ($explicitPath -and (Test-Path -LiteralPath $explicitPath)) { return (Resolve-Path -LiteralPath $explicitPath).Path }
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($root in $searchRoots) {
        if (-not (Test-Path -LiteralPath $root)) { continue }
        $hit = Get-ChildItem -LiteralPath $root -Recurse -Filter ($name + '.exe') -ErrorAction SilentlyContinue |
            Sort-Object FullName -Descending |
            Select-Object -First 1
        if ($hit) { return $hit.FullName }
    }
    return $null
}

function Parse-PostgresUrl([string]$raw) {
    $normalized = $raw -replace '^postgresql\+[^:]+://', 'postgresql://' -replace '^postgres\+[^:]+://', 'postgres://'
    if ($normalized -match '^postgres://') { $normalized = $normalized -replace '^postgres://', 'postgresql://' }
    $u = [Uri]$normalized
    $userInfo = $u.UserInfo
    $user = $null
    $pass = $null
    if ($userInfo) {
        $parts = $userInfo.Split(':', 2)
        $user = [Uri]::UnescapeDataString($parts[0])
        if ($parts.Count -ge 2) { $pass = [Uri]::UnescapeDataString($parts[1]) }
    }
    $dbName = $u.AbsolutePath.TrimStart('/')
    if (-not $dbName) { throw "DATABASE_URL missing database name: $raw" }
    return [pscustomobject]@{
        Host = $u.Host
        Port = $(if ($u.Port -gt 0) { $u.Port } else { 5432 })
        User = $user
        Pass = $pass
        Db   = $dbName
    }
}

$envMap = Read-DotEnv $EnvPath
$dbUrl = $envMap['DATABASE_URL']
if (-not $dbUrl) { throw "DATABASE_URL not found in $EnvPath" }
if ($dbUrl -notmatch '^postgres') { throw "This cleanup script supports only Postgres DATABASE_URL. Got: $dbUrl" }

$pgRoots = @('C:\Program Files\PostgreSQL', 'C:\Program Files (x86)\PostgreSQL')
$psql = Resolve-Exe 'psql' $PsqlPath $pgRoots
if (-not $psql) { throw "psql not found. Install PostgreSQL client tools or pass -PsqlPath 'C:\\path\\to\\psql.exe'." }

$info = Parse-PostgresUrl $dbUrl
if (-not $info.User) { throw "DATABASE_URL missing username: $dbUrl" }

# Canonical tables per php_backend/src/Db.php (Postgres migrations)
$expected = @(
    'users',
    'departments',
    'employees',
    'employee_departments',
    'projects',
    'tasks',
    'task_files',
    'task_assignees',
    'task_tags',
    'task_tag_links',
    'task_label_presets',
    'task_color_presets',
    'boards',
    'board_columns',
    'board_cards',
    'password_reset_tokens',
    'invite_tokens'
)

$sqlList = "select tablename from pg_tables where schemaname='public' order by tablename;"
$oldPgPassword = $env:PGPASSWORD
try {
    if ($info.Pass) { $env:PGPASSWORD = $info.Pass }
    $current = & $psql -h $info.Host -p $info.Port -U $info.User -d $info.Db -tAqc $sqlList
} finally {
    $env:PGPASSWORD = $oldPgPassword
}

$currentTables = $current | Where-Object { $_ -and $_.Trim() -ne '' } | ForEach-Object { $_.Trim() }
$expectedSet = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($t in $expected) { [void]$expectedSet.Add($t) }

$extra = @()
foreach ($t in $currentTables) {
    if (-not $expectedSet.Contains($t)) { $extra += $t }
}

Write-Host ("Current public tables: {0}" -f $currentTables.Count)
Write-Host ("Expected (Db.php) tables: {0}" -f $expected.Count)
Write-Host ("Extra tables to drop: {0}" -f $extra.Count)
if ($extra.Count -gt 0) {
    $extra | ForEach-Object { Write-Host (" - " + $_) }
}

if ($DryRun) {
    Write-Host "DryRun enabled: no changes applied."
    exit 0
}

if ($extra.Count -eq 0) {
    Write-Host "Nothing to drop."
    exit 0
}

$dropStatements = $extra | ForEach-Object { 'DROP TABLE IF EXISTS "' + $_ + '" CASCADE;' }
$dropSql = @(
    'BEGIN;',
    'SET lock_timeout = ''5s'';',
    'SET statement_timeout = ''60s'';'
) + $dropStatements + @(
    'COMMIT;'
)
$sql = ($dropSql -join "`n")

Write-Host "Applying DROP TABLE ... CASCADE for extra tables..."
$oldPgPassword = $env:PGPASSWORD
try {
    if ($info.Pass) { $env:PGPASSWORD = $info.Pass }
    $sql | & $psql -h $info.Host -p $info.Port -U $info.User -d $info.Db -v ON_ERROR_STOP=1 -q
} finally {
    $env:PGPASSWORD = $oldPgPassword
}

Write-Host "OK: cleanup applied."
