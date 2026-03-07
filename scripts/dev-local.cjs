#!/usr/bin/env node
/**
 * Run Next.js dev server against local Docker PostgreSQL.
 * Usage: npm run dev:local
 *
 * Requires: npm run docker:up (to start the container first)
 */

const { spawn } = require('child_process')
const path = require('path')

const LOCAL_DB = 'postgresql://postgres:postgres@127.0.0.1:5434/golf_society_test'

console.log('🐳 Starting dev server with Local Docker DB\n')

const isWindows = process.platform === 'win32'
const child = spawn(
  isWindows ? 'cmd' : '/bin/sh',
  [isWindows ? '/c' : '-c', 'npx next dev'],
  {
    env: { ...process.env, DATABASE_URL: LOCAL_DB },
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  }
)

child.on('close', code => process.exit(code))
