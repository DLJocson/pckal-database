<#
.SYNOPSIS
Creates a complete SQL dump of the PCKAL MySQL database.
.PARAMETER SourceDatabase
Database to back up. Default: pckal_db.
.PARAMETER OutputDirectory
Directory for timestamped dump and checksum files.
.PARAMETER HostName
MySQL server host. Default: 127.0.0.1.
.PARAMETER Port
MySQL server port. Default: 3306.
.PARAMETER User
MySQL login user.
.PARAMETER Password
Optional SecureString password. Prefer setting MYSQL_PWD or entering through Get-Credential.
.PARAMETER Credential
Optional PSCredential. The password is supplied only to the current process.
#>
[CmdletBinding()]
param(
    [string]$SourceDatabase = 'pckal_db',
    [string]$OutputDirectory = (Join-Path $PSScriptRoot 'backups'),
    [string]$HostName = '127.0.0.1',
    [int]$Port = 3306,
    [string]$User = 'root',
    [System.Security.SecureString]$Password,
    [System.Management.Automation.PSCredential]$Credential
)

$ErrorActionPreference = 'Stop'

if ($Credential) {
    $User = $Credential.UserName
    $Password = $Credential.GetNetworkCredential().Password
}
elseif ($Password) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Password)
    try {
        $Password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}
else {
    $Password = $env:MYSQL_PWD
}

$dump = Get-Command mysqldump -ErrorAction Stop
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null

$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$dumpFile = Join-Path $OutputDirectory "$SourceDatabase`_$stamp.sql"

$arguments = @(
    "--host=$HostName",
    "--port=$Port",
    "--user=$User",
    '--single-transaction',
    '--routines',
    '--triggers',
    '--events',
    '--hex-blob',
    '--no-tablespaces',
    $SourceDatabase
)

$previousMysqlPwd = $env:MYSQL_PWD
try {
    if (-not [string]::IsNullOrWhiteSpace($Password)) {
        $env:MYSQL_PWD = $Password
    }

    & $dump.Source @arguments | Set-Content -Encoding UTF8 -NoNewline $dumpFile
    if ($LASTEXITCODE -ne 0) {
        throw "mysqldump failed with exit code $LASTEXITCODE."
    }
}
finally {
    $env:MYSQL_PWD = $previousMysqlPwd
}

if ((Get-Item $dumpFile).Length -eq 0) {
    Remove-Item -Force $dumpFile
    throw 'Backup failed: mysqldump produced an empty file.'
}

$checksum = Get-FileHash -Algorithm SHA256 $dumpFile
Set-Content -Encoding ASCII "$dumpFile.sha256" "$($checksum.Hash)  $([IO.Path]::GetFileName($dumpFile))"

Write-Output "Backup created: $dumpFile"
Write-Output "SHA-256: $($checksum.Hash)"
