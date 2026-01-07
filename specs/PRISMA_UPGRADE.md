# Prisma Upgrade Plan (5.7.1 → 6.x/7.x)

**Created**: January 2026
**Status**: Pending
**Current Version**: 5.7.1 (both `@prisma/client` and `prisma`)

## Current Configuration

| Item | Current Value |
|------|---------------|
| Prisma | 5.7.1 |
| Node.js | 20.x (Vercel) |
| TypeScript | 5.8.3 |
| `type: module` | Yes |
| tsconfig target | ES5 |
| tsconfig module | esnext |
| Provider | prisma-client-js |
| Database | PostgreSQL (Neon) |
| Driver adapter | None |

## Version Comparison

| Requirement | Prisma 6 | Prisma 7 |
|-------------|----------|----------|
| Node.js | 18.18+ / 20.9+ ✓ | 20.19+ ✓ |
| TypeScript | 5.1.0+ ✓ | 5.4.0+ ✓ |
| `type: module` | Not required | Required ✓ |
| tsconfig target | Any | ES2023 (change needed) |
| tsconfig module | Any | ESNext (already set) |
| Provider | prisma-client-js | prisma-client (new) |
| Driver adapter | Optional | **Required** |
| Config file | schema.prisma | prisma.config.ts (new) |

---

## Prisma 6 Upgrade (Recommended First Step)

### Breaking Changes

#### 1. Node.js Version Requirements
- Minimum: 18.18.0+ or 20.9.0+ or 22.11.0+
- No support for versions 16, 17, 19, or 21
- **Our status**: ✅ Vercel uses 20.x

#### 2. TypeScript Requirement
- Minimum: 5.1.0
- **Our status**: ✅ Have 5.8.3

#### 3. PostgreSQL Implicit Many-to-Many Relations
- Underlying relation table structure changes from unique index to primary key
- **Our status**: ✅ No implicit m-n relations in schema

#### 4. Buffer Replaced with Uint8Array
- `Bytes` fields now use `Uint8Array` instead of Node.js `Buffer`
- **Our status**: ✅ No `Bytes` fields in schema

#### 5. NotFoundError Removal
- `NotFoundError` class removed
- Replace with checking `PrismaClientKnownRequestError` with code `P2025`
- **Our status**: ⚠️ Need to verify no usage in codebase

#### 6. Reserved Model Names
- Cannot use `async`, `await`, or `using` as model names
- **Our status**: ✅ Not using these names

#### 7. PostgreSQL Full-Text Search
- Preview feature renamed from `fullTextSearch` to `fullTextSearchPostgres`
- **Our status**: ✅ Not using full-text search

### Features Promoted to GA
- `fullTextIndex` - remove from `previewFeatures`
- `fullTextSearch` - for MySQL only

### Upgrade Steps

```bash
# 1. Update packages
npm install @prisma/client@6
npm install -D prisma@6

# 2. Create isolated migration for any schema changes
npx prisma migrate dev --name upgrade-to-v6

# 3. Test application
npm run dev
npm run test
```

---

## Prisma 7 Upgrade (High Risk - Defer)

### Critical Breaking Changes

#### 1. ES Module Only
- Prisma 7 ships exclusively as ES module
- Must have `"type": "module"` in package.json
- **Our status**: ✅ Already set

#### 2. tsconfig Changes Required
```json
{
  "compilerOptions": {
    "module": "ESNext",
    "target": "ES2023"
  }
}
```
- **Our status**: ❌ Currently using `"target": "es5"`

#### 3. Provider Change (Major)
The `prisma-client-js` provider is deprecated. Must migrate to `prisma-client` with explicit output:

```prisma
// OLD (current)
generator client {
  provider = "prisma-client-js"
}

// NEW (required for v7)
generator client {
  provider = "prisma-client"
  output   = "./generated/prisma"
}
```

#### 4. Import Path Changes (Major)
All imports must change:

```typescript
// OLD (current)
import { PrismaClient } from '@prisma/client'

// NEW (required for v7)
import { PrismaClient } from './generated/prisma/client'
```

**Impact**: Every file that imports from `@prisma/client` needs updating.

#### 5. Driver Adapter Required (Major)
All databases now require explicit driver adapters:

```typescript
// NEW requirement for PostgreSQL
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
```

**New dependency**: `@prisma/adapter-pg`

#### 6. prisma.config.ts Required (Major)
New config file at project root:

```typescript
// prisma.config.ts
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: env('DATABASE_URL') },
})
```

#### 7. SSL Certificate Validation
SSL now validates certificates by default. May cause `P1010` errors with Neon.

**Workaround if needed**:
```typescript
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
```

#### 8. Environment Variables
dotenv no longer loaded automatically. Must explicitly load:

```typescript
import 'dotenv/config'
```

### Removed Features in v7

| Feature | Alternative |
|---------|-------------|
| Client middleware API | Use Client Extensions |
| Metrics extension | Use driver adapter or extensions |
| Auto seeding during migrations | Run `npx prisma db seed` explicitly |
| `--skip-generate`, `--skip-seed` flags | Run commands manually |
| `prisma migrate dev` auto-generation | Generate explicitly |
| `prisma db execute --schema/--url` | Use new syntax |

### Known Issues in v7

**Enum Mapping Bug**: Generated TypeScript enums use `@map` values instead of schema names, causing failures. Workaround:

```typescript
await prisma.suggestion.create({
  data: { status: "PENDING" as any }
});
```

### MongoDB Not Supported
Prisma ORM 7 does not yet support MongoDB.

---

## Recommendation

### Phase 1: Upgrade to Prisma 6 (Low Risk)
- Minimal breaking changes
- Silences deprecation warnings
- Safe for production

### Phase 2: Upgrade to Prisma 7 (Future)
Wait until:
- Enum bug is fixed
- More community adoption
- Neon SSL issues documented
- Migration tooling improves

---

## Files That Would Need Changes for v7

A full v7 upgrade would require changes to:

1. **tsconfig.json** - Update target to ES2023
2. **prisma/schema.prisma** - Change provider and add output
3. **lib/db.ts** - Add driver adapter setup
4. **Every file importing from `@prisma/client`** - Update import paths
5. **New file: prisma.config.ts** - Database configuration

### Estimated Import Changes

Files importing from `@prisma/client`:
- `lib/db.ts`
- All API routes in `app/api/`
- Various server components
- Seed scripts

---

## References

- [Prisma 6 Upgrade Guide](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-6)
- [Prisma 7 Upgrade Guide](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7)
- [Prisma GitHub Releases](https://github.com/prisma/prisma/releases)
