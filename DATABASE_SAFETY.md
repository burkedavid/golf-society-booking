# Database Safety System

This document explains the comprehensive safety system that protects your production data from accidental deletion or corruption.

## Overview

The database safety system provides:
- **Environment detection** - Identifies production vs development databases
- **User confirmation** - Requires explicit "yes" before dangerous operations
- **Production blocking** - Prevents destructive operations in production
- **Clear warnings** - Shows what database you're connected to before executing

## How It Works

### Safety Module (`lib/db-safety.js`)

The safety module provides:

1. **`isProductionDatabase()`** - Detects production environments by checking:
   - `NODE_ENV === 'production'`
   - DATABASE_URL contains keywords: `neon.tech`, `vercel.app`, `.prod`, `production`, AWS, Azure, GCP
   - NOT localhost/127.0.0.1

2. **`checkDatabaseSafety()`** - Main safety check that:
   - Displays environment info and database connection
   - Blocks production if `allowProduction: false`
   - Requires user to type "yes" to confirm
   - Returns `true` if safe to proceed, `false` otherwise

### Protected Scripts

#### 1. Development Seed (`npm run db:seed`)
**Script**: `prisma/seed.js`

**What it does**:
- Deletes all outings and menus (`deleteMany()`)
- Creates seed users, events, and menus
- Useful for development testing

**Safety**:
- ❌ **Blocked in production** (contains `deleteMany()`)
- ✅ **Requires confirmation** in development
- Alternative: Use `npm run db:seed:production` for production

**Example output**:
```
======================================================================
🛡️  DATABASE SAFETY CHECK
======================================================================
Operation: npm run db:seed
Environment: development
Database: postgresql://****@localhost:5432/golf_society_dev
Production Database: ✅ NO
======================================================================

⚠️  WARNING: This operation will modify or delete database data!

Are you sure you want to run 'npm run db:seed'?

Type 'yes' to confirm:
```

#### 2. Database Reset (`npm run db:reset`)
**Script**: `scripts/reset-to-seed.js`

**What it does**:
- Runs `prisma db push --force-reset` (drops all tables)
- Re-runs seed script
- Completely wipes database

**Safety**:
- ❌ **Blocked in production** (extremely destructive)
- ✅ **Requires confirmation** in development

#### 3. Database Push (`npm run db:push`)
**Script**: `scripts/safe-db-push.js`

**What it does**:
- Syncs Prisma schema to database
- Bypasses migrations (not recommended for production)

**Safety**:
- ❌ **Blocked in production** (bypasses migrations)
- ✅ **Requires confirmation** in development
- Alternative: Use migrations for production (`npx prisma migrate dev`)

**Override**: If you absolutely must use this in development without confirmation:
```bash
npm run db:push:unsafe
```

#### 4. Migration Reset (`npm run db:migrate:reset`)
**Script**: `scripts/safe-migrate-reset.js`

**What it does**:
- Deletes ALL data
- Drops all tables
- Reapplies all migrations
- Runs seed scripts

**Safety**:
- ❌ **Blocked in production** (nuclear option)
- ✅ **Requires confirmation** in development

**Override**: If you absolutely must use this in development without confirmation:
```bash
npm run db:migrate:reset:unsafe
```

#### 5. Production Seed (`npm run db:seed:production`)
**Script**: `prisma/seed-production.js`

**What it does**:
- Creates admin user from environment variables
- Seeds common menu options using upsert (safe)
- Does NOT delete any data
- Safe to run multiple times

**Safety**:
- ✅ **Allowed in production** (uses safe upsert patterns)
- ✅ **Requires confirmation** (double-check before running)
- Does NOT contain any `deleteMany()` operations

## Usage Guide

### Safe Commands

These commands have built-in safety checks:

```bash
# Development - Seed database (requires confirmation)
npm run db:seed

# Development - Reset to clean state (requires confirmation)
npm run db:reset

# Development - Push schema changes (requires confirmation)
npm run db:push

# Development - Reset migrations (requires confirmation)
npm run db:migrate:reset

# Production - Seed initial data (requires confirmation)
npm run db:seed:production
```

### Unsafe Override Commands

Use these ONLY if you understand the risks:

```bash
# Skip safety checks for db push (development only)
npm run db:push:unsafe

# Skip safety checks for migration reset (development only)
npm run db:migrate:reset:unsafe
```

## Production Workflow

### Initial Production Setup

```bash
# 1. Set production DATABASE_URL environment variable
export DATABASE_URL="your-production-neon-connection"

# 2. Set admin credentials
export ADMIN_EMAIL="admin@irishgolfsocietyscotland.com"
export ADMIN_PASSWORD="your-secure-password"
export ADMIN_NAME="Your Name"

# 3. Run production seed (one time only)
npm run db:seed:production
```

### Schema Changes in Production

```bash
# 1. Create migration locally
npx prisma migrate dev --name add_new_feature

# 2. Test locally
npm run dev

# 3. Commit migration files
git add prisma/migrations/
git commit -m "feat: add new feature"

# 4. Push to production (Vercel)
git push

# Vercel build script automatically runs:
# - prisma generate
# - prisma migrate deploy (applies new migrations safely)
# - next build
```

## Testing the Safety System

Test that production blocking works:

```bash
# Temporarily set production-like DATABASE_URL
export DATABASE_URL="postgresql://user:pass@db.neon.tech/prod_db"
export NODE_ENV="production"

# Try to run seed (should be blocked)
npm run db:seed

# Expected output:
# ❌ OPERATION BLOCKED!
# This operation (npm run db:seed) is NEVER allowed on production databases.
```

Test that confirmation works in development:

```bash
# Set development DATABASE_URL
export DATABASE_URL="postgresql://localhost:5432/dev_db"
unset NODE_ENV

# Run seed (should ask for confirmation)
npm run db:seed

# Expected: Prompt asking you to type 'yes'
# Type anything else to cancel
```

## Environment Variables Reference

### Production Detection

The system checks for these patterns in `DATABASE_URL`:
- `neon.tech` - Neon PostgreSQL
- `vercel.app` - Vercel Postgres
- `.prod`, `-prod.`, `production` - Production keywords
- `aws.com`, `azure.com`, `gcp.com` - Cloud providers

It also checks `NODE_ENV`:
- `production` - Production environment

**Not considered production**:
- `localhost`
- `127.0.0.1`
- Local database connections

## What Can Still Go Wrong?

Even with safety checks, be aware:

1. **Direct Prisma Commands** - If you run `npx prisma db push` directly, you bypass safety
   - Solution: Always use npm scripts

2. **Multiple DATABASE_URLs** - If you have both `.env` and `.env.local`, wrong one might be used
   - Solution: Check which file is active

3. **Production URL in Local .env** - If you accidentally put production URL in `.env.local`
   - Solution: Safety system will detect and block, but be careful!

4. **Bypassing Confirmation** - If you use `:unsafe` scripts in production
   - Solution: Safety system still blocks based on environment

## Quick Reference

| Command | Production? | Confirmation? | Description |
|---------|-------------|---------------|-------------|
| `npm run db:seed` | ❌ Blocked | ✅ Required | Seed development data |
| `npm run db:reset` | ❌ Blocked | ✅ Required | Reset to clean state |
| `npm run db:push` | ❌ Blocked | ✅ Required | Sync schema (dev only) |
| `npm run db:migrate:reset` | ❌ Blocked | ✅ Required | Reset migrations |
| `npm run db:seed:production` | ✅ Allowed | ✅ Required | Seed production safely |
| `npm run db:push:unsafe` | ❌ Blocked | ❌ None | Skip confirmation (dev only) |

## Files in Safety System

- `lib/db-safety.js` - Core safety module
- `prisma/seed.js` - Development seed (destructive)
- `prisma/seed-production.js` - Production seed (safe)
- `scripts/reset-to-seed.js` - Database reset (destructive)
- `scripts/safe-db-push.js` - Safe wrapper for db push
- `scripts/safe-migrate-reset.js` - Safe wrapper for migrate reset
- `package.json` - npm scripts with safety wrappers

## Summary

The safety system provides multiple layers of protection:

1. ✅ **Environment detection** - Knows if you're in production
2. ✅ **Production blocking** - Prevents destructive operations
3. ✅ **User confirmation** - Double-check before proceeding
4. ✅ **Clear warnings** - Shows exactly what will happen
5. ✅ **Safe alternatives** - Provides production-safe scripts

**Bottom line**: It's now very difficult to accidentally wipe production data! 🎉
