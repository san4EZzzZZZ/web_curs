Param(
    [string]$EnvPath = '.env',
    [string]$OutDir = 'backups',
    [string]$PgDumpPath = '',
    [ValidateSet('plain','custom','both')]
    [string]$Format = 'both'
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

function Resolve-PgDump([string]$explicitPath) {
    if ($explicitPath -and (Test-Path -LiteralPath $explicitPath)) { return (Resolve-Path -LiteralPath $explicitPath).Path }

    $cmd = Get-Command pg_dump -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }

    $roots = @(
        'C:\Program Files\PostgreSQL',
        'C:\Program Files (x86)\PostgreSQL'
    )
    foreach ($root in $roots) {
        if (-not (Test-Path -LiteralPath $root)) { continue }
        $hit = Get-ChildItem -LiteralPath $root -Recurse -Filter pg_dump.exe -ErrorAction SilentlyContinue |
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
if (-not $dbUrl) {
    throw "DATABASE_URL not found in $EnvPath"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$ts = Get-Date -Format 'yyyyMMdd_HHmmss'

if ($dbUrl -match '^(sqlite:|sqlite:///)' ) {
    $sqliteRel = $dbUrl -replace '^sqlite:/{0,3}', ''
    $sqliteRel = $sqliteRel.TrimStart('/')
    if (-not $sqliteRel) { throw "Unsupported sqlite DATABASE_URL: $dbUrl" }
    $src = Join-Path (Get-Location) $sqliteRel
    if (-not (Test-Path -LiteralPath $src)) { throw "SQLite database file not found: $src" }
    $dst = Join-Path $OutDir ("sqlite_{0}_{1}.db" -f ([IO.Path]::GetFileNameWithoutExtension($sqliteRel)), $ts)
    Copy-Item -LiteralPath $src -Destination $dst -Force
    Write-Host "OK: SQLite backup created: $dst"
    exit 0
}

if ($dbUrl -notmatch '^postgres') {
    throw "Unsupported DATABASE_URL scheme (expected postgres... or sqlite...): $dbUrl"
}

$pgDump = Resolve-PgDump $PgDumpPath
if (-not $pgDump) {
    throw "pg_dump not found. Install PostgreSQL client tools or pass -PgDumpPath 'C:\\path\\to\\pg_dump.exe'."
}

$info = Parse-PostgresUrl $dbUrl
if (-not $info.User) { throw "DATABASE_URL missing username: $dbUrl" }

$plainOutFile = Join-Path $OutDir ("postgres_{0}_{1}.sql" -f $info.Db, $ts)
$customOutFile = Join-Path $OutDir ("postgres_{0}_{1}.dump" -f $info.Db, $ts)

$oldPgPassword = $env:PGPASSWORD
try {
    if ($info.Pass) { $env:PGPASSWORD = $info.Pass }

    if ($Format -in @('plain','both')) {
        & $pgDump `
            -h $info.Host `
            -p $info.Port `
            -U $info.User `
            -d $info.Db `
            --no-owner `
            --no-privileges `
            --format=p `
            --file $plainOutFile
    }

    if ($Format -in @('custom','both')) {
        & $pgDump `
            -h $info.Host `
            -p $info.Port `
            -U $info.User `
            -d $info.Db `
            --no-owner `
            --no-privileges `
            --format=c `
            --file $customOutFile
    }
} finally {
    $env:PGPASSWORD = $oldPgPassword
}

if ($Format -eq 'plain') {
    Write-Host "OK: Postgres backup created: $plainOutFile"
} elseif ($Format -eq 'custom') {
    Write-Host "OK: Postgres backup created: $customOutFile"
} else {
    Write-Host "OK: Postgres backups created:"
    Write-Host " - $plainOutFile"
    Write-Host " - $customOutFile"
}
