#!/usr/bin/env node
/**
 * Helper script to run commands with .env.docker environment
 * Usage: node scripts/with-docker-env.cjs <command>
 * Example: node scripts/with-docker-env.cjs "npx prisma db push"
 */

const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

// Load .env.docker
const envPath = path.join(__dirname, '..', '.env.docker')
if (!fs.existsSync(envPath)) {
  console.error('❌ .env.docker not found')
  process.exit(1)
}

const envContent = fs.readFileSync(envPath, 'utf8')
const envVars = {}

envContent.split('\n').forEach(line => {
  line = line.trim()
  if (line && !line.startsWith('#')) {
    const match = line.match(/^([^=]+)=(.*)$/)
    if (match) {
      let value = match[2].trim()
      // Remove quotes if present
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      envVars[match[1].trim()] = value
    }
  }
})

// Get command from arguments
const args = process.argv.slice(2)
if (args.length === 0) {
  console.error('Usage: node scripts/with-docker-env.cjs <command>')
  process.exit(1)
}

const command = args.join(' ')
console.log(`🐳 Running with Docker env: ${command}\n`)

// Determine shell based on platform
const isWindows = process.platform === 'win32'
const shell = isWindows ? 'cmd' : '/bin/sh'
const shellFlag = isWindows ? '/c' : '-c'

// Run command with merged environment
const child = spawn(shell, [shellFlag, command], {
  env: { ...process.env, ...envVars },
  stdio: 'inherit',
  cwd: path.join(__dirname, '..')
})

child.on('close', code => {
  process.exit(code)
})
