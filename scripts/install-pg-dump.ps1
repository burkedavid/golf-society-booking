# PostgreSQL Client Tools Installer for Windows
# This script installs pg_dump using Chocolatey package manager

Write-Host "`n=== PostgreSQL Client Tools Installer ===" -ForegroundColor Cyan
Write-Host "This will install pg_dump and other PostgreSQL client tools (psql, pg_restore, etc.)`n" -ForegroundColor Yellow

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "ERROR: This script needs to run as Administrator!" -ForegroundColor Red
    Write-Host "`nPlease:" -ForegroundColor Yellow
    Write-Host "  1. Right-click on PowerShell" -ForegroundColor White
    Write-Host "  2. Select 'Run as Administrator'" -ForegroundColor White
    Write-Host "  3. Navigate back to this folder and run: .\scripts\install-pg-dump.ps1`n" -ForegroundColor White
    Read-Host "Press Enter to exit"
    exit 1
}

# Check if pg_dump already exists
Write-Host "Checking if pg_dump is already installed..." -ForegroundColor Cyan
$pgDumpExists = Get-Command pg_dump -ErrorAction SilentlyContinue

if ($pgDumpExists) {
    $version = & pg_dump --version
    Write-Host "✅ pg_dump is already installed: $version" -ForegroundColor Green
    Write-Host "`nYou're all set! You can now run:" -ForegroundColor Cyan
    Write-Host "  npm run db:backup`n" -ForegroundColor White
    Read-Host "Press Enter to exit"
    exit 0
}

# Ensure Chocolatey is in PATH for this session
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

# Check if Chocolatey is accessible
Write-Host "Checking for Chocolatey..." -ForegroundColor Cyan
$chocoPath = "$env:ProgramData\chocolatey\bin\choco.exe"

if (Test-Path $chocoPath) {
    Write-Host "✅ Chocolatey found at: $chocoPath" -ForegroundColor Green
    $chocoCmd = $chocoPath
}
else {
    $chocoCmd = Get-Command choco -ErrorAction SilentlyContinue
    if ($chocoCmd) {
        Write-Host "✅ Chocolatey found in PATH" -ForegroundColor Green
        $chocoCmd = $chocoCmd.Source
    }
    else {
        Write-Host "❌ Chocolatey not found. Please install it manually:" -ForegroundColor Red
        Write-Host "   https://chocolatey.org/install`n" -ForegroundColor Yellow
        Read-Host "Press Enter to exit"
        exit 1
    }
}

# Install PostgreSQL client tools
Write-Host "`nInstalling PostgreSQL client tools..." -ForegroundColor Cyan
Write-Host "(This includes pg_dump, psql, pg_restore, and other utilities)" -ForegroundColor Gray
Write-Host "This may take a few minutes...`n" -ForegroundColor Gray

try {
    # Use the full path to choco
    Write-Host "Running: & '$chocoCmd' install postgresql16 -y --force" -ForegroundColor Gray
    $output = & $chocoCmd install postgresql16 -y --force 2>&1
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "`n✅ PostgreSQL client tools installed successfully!" -ForegroundColor Green
    }
    else {
        Write-Host "`n⚠️  Installation completed with warnings" -ForegroundColor Yellow
        Write-Host "Output: $output" -ForegroundColor Gray
    }
    
    # Refresh environment variables
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
    
    # Wait a moment for files to settle
    Start-Sleep -Seconds 2
    
    # Verify installation
    Write-Host "`nVerifying installation..." -ForegroundColor Cyan
    
    # Check common installation paths
    $possiblePaths = @(
        "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe",
        "C:\Program Files\PostgreSQL\15\bin\pg_dump.exe",
        "C:\Program Files\PostgreSQL\14\bin\pg_dump.exe",
        "C:\Program Files (x86)\PostgreSQL\16\bin\pg_dump.exe"
    )
    
    $foundPath = $null
    foreach ($path in $possiblePaths) {
        if (Test-Path $path) {
            $foundPath = $path
            break
        }
    }
    
    if ($foundPath) {
        Write-Host "✅ pg_dump found at: $foundPath" -ForegroundColor Green
        
        # Test pg_dump version
        $version = & $foundPath --version
        Write-Host "✅ Version: $version" -ForegroundColor Green
    }
    else {
        # Try from PATH
        $pgDumpPath = Get-Command pg_dump -ErrorAction SilentlyContinue
        if ($pgDumpPath) {
            Write-Host "✅ pg_dump found at: $($pgDumpPath.Source)" -ForegroundColor Green
            $version = & pg_dump --version
            Write-Host "✅ Version: $version" -ForegroundColor Green
        }
        else {
            Write-Host "⚠️  pg_dump not immediately available in PATH" -ForegroundColor Yellow
            Write-Host "You need to:" -ForegroundColor Yellow
            Write-Host "  1. Close this PowerShell window" -ForegroundColor White
            Write-Host "  2. Open a NEW PowerShell window (not as admin)" -ForegroundColor White
            Write-Host "  3. Test with: pg_dump --version" -ForegroundColor White
        }
    }
    
    Write-Host "`n=== Installation Complete! ===" -ForegroundColor Green
    Write-Host "`nYou can now use database backup commands:" -ForegroundColor Cyan
    Write-Host "  npm run db:backup       # Backup default database" -ForegroundColor White
    Write-Host "  npm run db:backup:prod  # Backup production database" -ForegroundColor White
    Write-Host "  npm run db:backup:dev   # Backup development database" -ForegroundColor White
    
    Write-Host "`n⚠️  IMPORTANT: Close ALL PowerShell windows and open a new one" -ForegroundColor Yellow
    Write-Host "   to ensure pg_dump is available in your PATH.`n" -ForegroundColor Yellow
}
catch {
    Write-Host "`n❌ Failed to install PostgreSQL: $_" -ForegroundColor Red
    Write-Host "`nTroubleshooting:" -ForegroundColor Yellow
    Write-Host "  1. Try manually: & '$chocoCmd' install postgresql16 -y" -ForegroundColor White
    Write-Host "  2. Or download from: https://www.postgresql.org/download/windows/" -ForegroundColor White
    Write-Host "  3. Check Chocolatey is working: & '$chocoCmd' --version" -ForegroundColor White
    Read-Host "`nPress Enter to exit"
    exit 1
}

Read-Host "`nPress Enter to exit"
