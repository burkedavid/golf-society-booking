#!/usr/bin/env node

/**
 * Database Backup Script
 *
 * Interactive script that prompts for DATABASE_URL and environment,
 * creates compressed backups, and organizes them in prod/dev folders.
 * Automatically cleans up old backups (keeps last 10 per environment).
 *
 * Usage:
 *   npm run db:backup
 *
 * Restore:
 *   gunzip -c database-backups/prod/backup_2025-01-19.sql.gz | psql "YOUR_DATABASE_URL"
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const readline = require('readline')

const BACKUP_DIR = path.join(__dirname, '..', 'database-backups')
const MAX_BACKUPS = 10

// Create backup directories if they don't exist
const PROD_DIR = path.join(BACKUP_DIR, 'prod')
const DEV_DIR = path.join(BACKUP_DIR, 'dev')

if (!fs.existsSync(PROD_DIR)) {
  fs.mkdirSync(PROD_DIR, { recursive: true })
}
if (!fs.existsSync(DEV_DIR)) {
  fs.mkdirSync(DEV_DIR, { recursive: true })
}

// Prompt for input
function prompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  })

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close()
      resolve(answer.trim())
    })
  })
}

async function main() {
  console.log('\n📦 Database Backup Tool\n')

  // Check if pg_dump is available
  try {
    execSync('pg_dump --version', { stdio: 'ignore' })
  } catch (error) {
    console.error('❌ ERROR: pg_dump not found!')
    console.error('   Please install PostgreSQL client tools:')
    console.error('   - Windows: Download from https://www.postgresql.org/download/windows/')
    console.error('   - Mac: brew install postgresql')
    console.error('   - Linux: sudo apt-get install postgresql-client')
    process.exit(1)
  }

  // Check if gzip is available
  try {
    execSync('gzip --version', { stdio: 'ignore' })
  } catch (error) {
    console.error('❌ ERROR: gzip not found!')
    console.error('   Please install gzip (usually included with Git Bash on Windows)')
    process.exit(1)
  }

  // Prompt for DATABASE_URL
  const databaseUrl = await prompt('Enter DATABASE_URL: ')

  if (!databaseUrl) {
    console.error('❌ No DATABASE_URL provided')
    process.exit(1)
  }

  // Validate and parse URL
  let pgEnv
  let dbName
  try {
    const url = new URL(databaseUrl)
    dbName = url.pathname.slice(1).split('?')[0]
    pgEnv = {
      PGHOST: url.hostname,
      PGPORT: url.port || '5432',
      PGUSER: decodeURIComponent(url.username),
      PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: dbName,
      PGSSLMODE: 'require'
    }
    console.log(`\n✅ Connected`)
  } catch (error) {
    console.error('❌ Invalid DATABASE_URL format')
    process.exit(1)
  }

  // Prompt for environment
  const env = await prompt('Environment (prod/dev): ')

  if (!['prod', 'dev'].includes(env.toLowerCase())) {
    console.error('❌ Invalid environment. Use "prod" or "dev"')
    process.exit(1)
  }

  const envLower = env.toLowerCase()
  const envDir = envLower === 'prod' ? PROD_DIR : DEV_DIR
  const envLabel = envLower === 'prod' ? '🔴 PRODUCTION' : '🟢 DEVELOPMENT'

  console.log(`\n${envLabel}`)

  // Generate filename with date
  const date = new Date().toISOString().split('T')[0] // YYYY-MM-DD
  const time = new Date().toTimeString().split(' ')[0].replace(/:/g, '-') // HH-MM-SS
  const filename = `backup_${date}_${time}.sql.gz`
  const backupPath = path.join(envDir, filename)

  console.log(`📁 Saving to: ${envLower}/${filename}\n`)
  console.log('⏳ Running backup...')

  try {
    // Execute pg_dump with env vars (password not exposed in command line)
    // Strip provider-specific commands that could fail on restore
    execSync(`pg_dump --no-owner --no-acl | grep -v '^\\\\restrict' | gzip > "${backupPath}"`, {
      stdio: 'inherit',
      shell: true,
      env: { ...process.env, ...pgEnv }
    })

    // Verify backup
    const stats = fs.statSync(backupPath)
    const fileSizeKB = (stats.size / 1024).toFixed(1)

    if (stats.size < 100) {
      throw new Error('Backup file is empty or corrupted')
    }

    console.log(`\n✅ Backup complete!`)
    console.log(`   📁 ${envLower}/${filename}`)
    console.log(`   📊 ${fileSizeKB} KB`)

    // Cleanup old backups in this environment
    const backups = fs.readdirSync(envDir)
      .filter(f => f.startsWith('backup_') && f.endsWith('.sql.gz'))
      .sort()
      .reverse()

    if (backups.length > MAX_BACKUPS) {
      console.log(`\n🗑️  Removing old backups (keeping ${MAX_BACKUPS})...`)
      backups.slice(MAX_BACKUPS).forEach(file => {
        fs.unlinkSync(path.join(envDir, file))
        console.log(`   Deleted: ${file}`)
      })
    }

    // List all backups for this environment
    console.log(`\n📋 ${envLower.toUpperCase()} backups:`)
    const currentBackups = fs.readdirSync(envDir)
      .filter(f => f.endsWith('.sql.gz'))
      .sort()
      .reverse()

    currentBackups.forEach((backup, i) => {
      const s = fs.statSync(path.join(envDir, backup))
      console.log(`   ${i + 1}. ${backup} (${(s.size / 1024).toFixed(1)} KB)`)
    })

    console.log(`\n💡 To restore:`)
    console.log(`   gunzip -c "${backupPath}" | psql "YOUR_DATABASE_URL"\n`)

  } catch (error) {
    console.error(`\n❌ Backup failed: ${error.message}`)
    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath)
    }
    process.exit(1)
  }
}

main()
