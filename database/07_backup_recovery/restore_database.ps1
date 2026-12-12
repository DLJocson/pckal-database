<#
.SYNOPSIS
Restores a PCKAL SQL dump into a separate test database.
.PARAMETER DumpFile
SQL dump created by backup_database.ps1.
.PARAMETER TargetDatabase
Separate restore database. Default: pckal_db_restore_test.
.PARAMETER HostName
MySQL server host. Default: 127.0.0.1.
.PARAMETER Port
MySQL server port. Default: 3306.
.PARAMETER User
MySQL login user.
.PARAMETER Password
Optional SecureString password. Prefer MYSQL_PWD or -Credential.
.PARAMETER Credential
Optional PSCredential.
.PARAMETER Recreate
Drops and recreates the target database after confirmation.
.PARAMETER Verify
Runs verify_restore.sql after restoration.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$DumpFile,
    [string]$TargetDatabase = 'pckal_db_restore_test',
    [string]$HostName = '127.0.0.1',
    [int]$Port = 3306,
    [string]$User = 'root',
    [System.Security.SecureString]$Password,
    [System.Management.Automation.PSCredential]$Credential,
    [switch]$Recreate,
    [switch]$Verify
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

$resolvedDump = (Resolve-Path $DumpFile).Path
$mysql = Get-Command mysql -ErrorAction Stop
$previousMysqlPwd = $env:MYSQL_PWD

try {
    if (-not [string]::IsNullOrWhiteSpace($Password)) {
        $env:MYSQL_PWD = $Password
    }

    $baseArguments = @(
        "--host=$HostName",
        "--port=$Port",
        "--user=$User"
    )

    $escapedTarget = $TargetDatabase.Replace('`', '``')
    if ($Recreate) {
        & $mysql.Source @baseArguments -e "DROP DATABASE IF EXISTS ``$escapedTarget``; CREATE DATABASE ``$escapedTarget`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to recreate $TargetDatabase."
        }
    }
    else {
        & $mysql.Source @baseArguments -e "CREATE DATABASE IF NOT EXISTS ``$escapedTarget`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to prepare $TargetDatabase."
        }
    }

    $dumpText = [IO.File]::ReadAllText($resolvedDump)
    $dumpText = [regex]::Replace(
        $dumpText,
        'DEFINER=`[^`]+`@`[^`]+`',
        'DEFINER=CURRENT_USER'
    )

    $tempFile = Join-Path ([IO.Path]::GetTempPath()) ("pckal_restore_" + [guid]::NewGuid().ToString('N') + '.sql')
    [IO.File]::WriteAllText($tempFile, $dumpText, [Text.UTF8Encoding]::new($false))

    try {
        Get-Content -Raw $tempFile | & $mysql.Source @baseArguments $TargetDatabase
        if ($LASTEXITCODE -ne 0) {
            throw "Restore failed with exit code $LASTEXITCODE."
        }
    }
    finally {
        Remove-Item -Force $tempFile -ErrorAction SilentlyContinue
    }

    Write-Output "Restored $resolvedDump into $TargetDatabase"

    if ($Verify) {
        $verifyFile = Join-Path $PSScriptRoot 'verify_restore.sql'
        if (-not (Test-Path $verifyFile)) {
            throw "Verification script not found: $verifyFile"
        }
        $verifyText = [IO.File]::ReadAllText($verifyFile)
        $verifyTemp = Join-Path ([IO.Path]::GetTempPath()) ("pckal_verify_" + [guid]::NewGuid().ToString('N') + '.sql')
        [IO.File]::WriteAllText($verifyTemp, $verifyText, [Text.UTF8Encoding]::new($false))
        try {
            Get-Content -Raw $verifyTemp | & $mysql.Source @baseArguments $TargetDatabase
            if ($LASTEXITCODE -ne 0) {
                throw "Verification script failed with exit code $LASTEXITCODE."
            }
        }
        finally {
            Remove-Item -Force $verifyTemp -ErrorAction SilentlyContinue
        }
    }
}
finally {
    $env:MYSQL_PWD = $previousMysqlPwd
}
