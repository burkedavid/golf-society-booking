# Installing pg_dump on Windows

## Quick Setup (Recommended)

### Option 1: Automated Install Script

1. **Open PowerShell as Administrator**:
   - Press `Win + X`
   - Click "Windows PowerShell (Admin)" or "Terminal (Admin)"

2. **Navigate to your project**:
   ```powershell
   cd C:\Users\david.burke\GitProjects\golf-society-booking
   ```

3. **Run the install script**:
   ```powershell
   .\scripts\install-pg-dump.ps1
   ```

4. **Close and reopen PowerShell** after installation completes

5. **Test it works**:
   ```powershell
   pg_dump --version
   ```

6. **Run your first backup**:
   ```powershell
   npm run db:backup
   ```

---

## Manual Installation (Alternative)

If the script doesn't work, you can install manually:

### Using Chocolatey

1. **Install Chocolatey** (if not already installed):
   - Open PowerShell as Administrator
   - Run:
     ```powershell
     Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
     ```

2. **Install PostgreSQL client tools**:
   ```powershell
   choco install postgresql16 -y
   ```

3. **Close and reopen PowerShell**

4. **Verify**:
   ```powershell
   pg_dump --version
   ```

### Using Official PostgreSQL Installer

1. **Download** from: https://www.postgresql.org/download/windows/

2. **Run installer** and select **only** these components:
   - ✅ Command Line Tools
   - ✅ pgAdmin (optional)
   - ❌ PostgreSQL Server (uncheck this - you don't need it)

3. **Add to PATH** (if not automatic):
   - Search for "Environment Variables" in Windows
   - Edit "Path" under System Variables
   - Add: `C:\Program Files\PostgreSQL\16\bin`

4. **Restart PowerShell**

5. **Verify**:
   ```powershell
   pg_dump --version
   ```

---

## Using Your Backups

### Create Backups

```powershell
# Backup default database
npm run db:backup

# Backup production database
npm run db:backup:prod

# Backup development database
npm run db:backup:dev
```

### Restore a Backup

```powershell
# Restore from a specific backup file
psql "YOUR_DATABASE_URL" < database-backups/backup_2025-01-14T10-30-00.sql
```

### List All Backups

Backups are stored in: `database-backups/`

```powershell
# List all backups
ls database-backups
```

---

## Troubleshooting

### "pg_dump is not recognized"

**Solution**: PATH not updated yet
1. Close all PowerShell windows
2. Open a new PowerShell
3. Try again

If still not working:
```powershell
# Refresh environment variables
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
```

### "Access Denied" or Permission Errors

**Solution**: Run PowerShell as Administrator
1. Press `Win + X`
2. Select "Windows PowerShell (Admin)"

### Installation Fails

**Solution**: Try the official installer method instead of Chocolatey

### Connection Errors During Backup

**Solution**: Check your DATABASE_URL
1. Make sure `.env` or `.env.local` has `DATABASE_URL` set
2. Verify the connection string is correct
3. Test connection: `psql "YOUR_DATABASE_URL" -c "SELECT 1;"`

---

## What Gets Installed?

The installation adds these PostgreSQL client tools:

- **pg_dump** - Create database backups
- **pg_restore** - Restore from backups
- **psql** - Interactive PostgreSQL terminal
- **pg_basebackup** - Physical database backups
- Other utilities

**Note**: This does NOT install PostgreSQL server - just the client tools for connecting to remote databases (like your Neon database).

---

## Next Steps

Once pg_dump is installed:

1. ✅ Test with: `npm run db:backup`
2. ✅ Check backups in `database-backups/` folder
3. ✅ Set up regular backup schedule (recommended: before major changes)
4. ✅ Keep production and development backups separate using the specific commands

**Backups are stored locally** and are automatically excluded from git (via `.gitignore`).
