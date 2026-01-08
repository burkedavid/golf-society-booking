#!/usr/bin/env node

/**
 * Database Backup Script for Neon PostgreSQL
 *
 * This script creates a backup of your Neon database and saves it locally.
 * Backups are stored in the database-backups/ folder with timestamps.
 *
 * Usage:
 *   npm run db:backup              # Backup current DATABASE_URL
 *   npm run db:backup production   # Backup production database
 *   npm run db:backup development  # Backup development database
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

// Load environment variables
require('dotenv').config({ path: '.env.local' })
require('dotenv').config({ path: '.env' })

const BACKUP_DIR = path.join(__dirname, '..', 'database-backups')

// Create backup directory if it doesn't exist
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true })
  console.log(`✅ Created backup directory: ${BACKUP_DIR}`)
}

// Get environment argument (production, development, or default)
const environment = process.argv[2] || 'default'

// Determine which DATABASE_URL to use
let databaseUrl = process.env.DATABASE_URL

if (environment === 'production' && process.env.DATABASE_URL_PRODUCTION) {
  databaseUrl = process.env.DATABASE_URL_PRODUCTION
  console.log('🔵 Using PRODUCTION database URL')
} else if (environment === 'development' && process.env.DATABASE_URL_DEVELOPMENT) {
  databaseUrl = process.env.DATABASE_URL_DEVELOPMENT
  console.log('🟢 Using DEVELOPMENT database URL')
} else {
  console.log('🔵 Using default DATABASE_URL')
}

if (!databaseUrl) {
  console.error('❌ ERROR: DATABASE_URL not found in environment variables')
  console.error('   Make sure you have DATABASE_URL set in .env or .env.local')
  process.exit(1)
}

// Generate filename with timestamp
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0]
const envLabel = environment === 'default' ? '' : `_${environment}`
const filename = `backup${envLabel}_${timestamp}.sql`
const backupPath = path.join(BACKUP_DIR, filename)

console.log(`\n📦 Starting database backup...`)
console.log(`   Environment: ${environment}`)
console.log(`   File: ${filename}\n`)

try {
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

  // Execute pg_dump
  // Note: We use --no-owner and --no-acl to avoid permission issues when restoring
  const command = `pg_dump "${databaseUrl}" --no-owner --no-acl > "${backupPath}"`

  console.log('⏳ Running pg_dump...')
  execSync(command, {
    stdio: 'inherit',
    shell: true
  })

  // Check if backup was created and has content
  const stats = fs.statSync(backupPath)
  const fileSizeMB = (stats.size / 1024 / 1024).toFixed(2)

  console.log(`\n✅ Backup completed successfully!`)
  console.log(`   📁 Location: ${backupPath}`)
  console.log(`   📊 Size: ${fileSizeMB} MB`)
  console.log(`   🕐 Timestamp: ${new Date().toLocaleString('en-GB')}`)

  // List all backups
  const backups = fs.readdirSync(BACKUP_DIR)
    .filter(file => file.endsWith('.sql'))
    .sort()
    .reverse()

  console.log(`\n📋 All backups in ${BACKUP_DIR}:`)
  backups.forEach((backup, index) => {
    const backupStats = fs.statSync(path.join(BACKUP_DIR, backup))
    const sizeMB = (backupStats.size / 1024 / 1024).toFixed(2)
    const date = new Date(backupStats.mtime).toLocaleString('en-GB')
    console.log(`   ${index + 1}. ${backup} (${sizeMB} MB) - ${date}`)
  })

  console.log(`\n💡 To restore this backup, use:`)
  console.log(`   psql "YOUR_DATABASE_URL" < "${backupPath}"`)
  console.log(`\n⚠️  Note: Backups are stored locally and excluded from git`)

} catch (error) {
  console.error(`\n❌ Backup failed!`)
  console.error(`   Error: ${error.message}`)

  // Clean up partial backup file if it exists
  if (fs.existsSync(backupPath)) {
    fs.unlinkSync(backupPath)
    console.error(`   Cleaned up partial backup file`)
  }

  process.exit(1)
}
