# Test Suite

Unit tests for the Golf Society Booking application's core business logic.

## Running Tests

```bash
# Run all tests
npm run test:run

# Run tests in watch mode (re-runs on file changes)
npm run test

# Run tests with coverage report
npm run test:coverage
```

## Test Structure

```
tests/
├── unit/
│   ├── bookings/
│   │   └── booking-validation.test.ts   # Booking rules & validation
│   ├── scoring/
│   │   └── stableford.test.ts           # Stableford scoring calculations
│   ├── matchplay/
│   │   └── bracket.test.ts              # Tournament bracket generation
│   ├── leaderboard/
│   │   └── leaderboard.test.ts          # Position calculation & prizes
│   └── utils/
│       ├── utils.test.ts                # General utilities
│       └── image-processing.test.ts     # Image validation
└── README.md
```

## Test Coverage Summary

| Module | Tests | Coverage | Description |
|--------|-------|----------|-------------|
| `lib/booking.ts` | 100 | 99.26% | Guest limits, capacity, meal validation, payment references |
| `lib/stableford.ts` | 113 | 97.93% | WHS handicap calculations, Stableford points, countback |
| `lib/matchplay.ts` | 71 | 100% | Bracket generation, seeding algorithm, match progression |
| `lib/leaderboard.ts` | 84 | 100% | Position calculation, tie detection, prize eligibility, guest podium validation |
| `lib/utils.ts` | 52 | 100% | Date formatting, JSON parsing, error handling |
| `lib/image-processing.ts` | 40 | 25.88% | Image signature validation (magic bytes) |

**Total: 426 tests**

## What's Tested

### P0: Core Booking & Scoring

**Booking Validation** (`booking-validation.test.ts`)
- Guest count limits (max 5 per booking)
- Outing capacity checks
- Registration deadline enforcement
- Meal selection requirements
- Payment reference generation (format: `SURNAME-EVENT-DATE-ID`)
- Cost calculations with member/guest pricing

**Stableford Scoring** (`stableford.test.ts`)
- Strokes received calculation (handicaps 0-54, plus handicaps)
- Stableford points (0-5 based on net score vs par)
- Playing handicap calculation (WHS formula with slope/rating)
- Countback tiebreaker values (back 9, back 6, back 3, last hole)
- Round completion detection
- Display helpers (Net Birdie, Net Eagle, etc.)
- Par 70/72 course templates

### P1: Matchplay Competitions

**Bracket Generation** (`bracket.test.ts`)
- Bracket size calculation (next power of 2)
- BYE allocation for non-power-of-2 entries
- Seeding algorithm (fold method - prevents top seeds meeting early)
- Round naming (Quarter-Final, Semi-Final, Final)
- Winner advancement logic
- Match result validation
- Competition status determination

### P2: Leaderboard & Prizes

**Leaderboard** (`leaderboard.test.ts`)
- Position calculation with ties
- Countback comparison (total → back 9 → back 6 → back 3 → last hole)
- Ordinal formatting (1st, 2nd, T3rd for ties)
- Prize eligibility (podium, best guest)
- Guest eligibility rules for podium prizes
- Tie detection at prize positions
- DNS (Did Not Start) player handling

### P3: Utilities

**Utils** (`utils.test.ts`)
- `cn()` - Tailwind class merging
- `formatDateUK()` - UK date formatting (DD/MM/YYYY)
- `safeJsonParse()` - Safe JSON parsing with fallback
- `handleApiError()` - API error mapping to HTTP status codes

**Image Processing** (`image-processing.test.ts`)
- Magic byte detection (JPEG, PNG, WebP signatures)
- Rejection of unsupported formats (GIF, BMP, PDF, etc.)
- File size and dimension validation constants

## What's Not Tested (Intentionally)

| File | Reason |
|------|--------|
| `lib/auth.ts` | NextAuth configuration - requires database mocking |
| `lib/db.ts` | Prisma singleton - no logic to test |
| `lib/haptics.ts` | Browser vibration API - needs jsdom environment |

## Key Test Patterns

### Testing Pure Functions
Most tests cover pure functions with no side effects:
```typescript
it('calculates Stableford points for par', () => {
  expect(calculateStablefordPoints(4, 4, 0)).toBe(2)
})
```

### Testing Validation Logic
Validation functions return `{ valid: boolean, errors: string[] }`:
```typescript
it('fails for too many guests', () => {
  const result = validateGuestCount(6, 5)
  expect(result.valid).toBe(false)
  expect(result.errors).toContain('Maximum 5 guests allowed')
})
```

### Testing Edge Cases
Each module includes edge case coverage:
- Boundary values (0, max limits)
- Null/undefined handling
- Invalid input rejection
- Tie scenarios in leaderboards
- BYE handling in brackets

## Adding New Tests

1. Create test file in appropriate `tests/unit/` subdirectory
2. Import from `@/lib/...` (path alias configured)
3. Follow existing patterns for describe/it structure
4. Run `npm run test:coverage` to verify coverage

```typescript
import { describe, it, expect } from 'vitest'
import { myFunction } from '@/lib/my-module'

describe('myFunction', () => {
  it('handles normal input', () => {
    expect(myFunction('input')).toBe('expected')
  })

  it('handles edge cases', () => {
    expect(myFunction(null)).toBe('fallback')
  })
})
```

## Configuration

Tests use Vitest with the following setup:
- **Framework**: Vitest 3.2.4
- **Coverage**: V8 provider
- **Path aliases**: `@/` maps to project root
- **Config**: `vitest.config.ts` in project root
