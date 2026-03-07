#!/usr/bin/env node
/**
 * Run a command against the local Docker PostgreSQL database.
 * Always uses 127.0.0.1:5434 - no env file switching needed.
 *
 * Usage: node scripts/with-docker-env.cjs <command>
 * Example: node scripts/with-docker-env.cjs "npx prisma db push"
 */

const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const LOCAL_DB = 'postgresql://postgres:postgres@127.0.0.1:5434/golf_society_test'

// Load shared config from .env (everything except DATABASE_URL)
const envPath = path.join(__dirname, '..', '.env')
const envVars = {}

if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8')
  content.split('\n').forEach(line => {
    line = line.trim()
    if (line && !line.startsWith('#')) {
      const match = line.match(/^([^=]+)=(.*)$/)
      if (match) {
        let value = match[2].trim()
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1)
        }
        envVars[match[1].trim()] = value
      }
    }
  })
}

// Get command from arguments
const args = process.argv.slice(2)
if (args.length === 0) {
  console.error('Usage: node scripts/with-docker-env.cjs <command>')
  process.exit(1)
}

const command = args.join(' ')
console.log(`🐳 Running with Local Docker DB: ${command}\n`)

// Determine shell based on platform
const isWindows = process.platform === 'win32'
const shell = isWindows ? 'cmd' : '/bin/sh'
const shellFlag = isWindows ? '/c' : '-c'

// Force DATABASE_URL to local Docker - always overrides
const child = spawn(shell, [shellFlag, command], {
  env: { ...process.env, ...envVars, DATABASE_URL: LOCAL_DB },
  stdio: 'inherit',
  cwd: path.join(__dirname, '..')
})

child.on('close', code => {
  process.exit(code)
})
