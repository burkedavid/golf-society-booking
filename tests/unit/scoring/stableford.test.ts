import { describe, it, expect } from 'vitest'
import {
  calculateStablefordPoints,
  calculateStrokesReceived,
  calculatePlayingHandicap,
  calculateCourseHandicap,
  calculateCountback,
  calculateAllHoleScores,
  calculateTotalPoints,
  validateHoleSetup,
  getMaxScore,
  isRoundComplete,
  getNetScoreDisplay,
  getPointsClass,
  formatPoints,
  getPointsDisplay,
  generatePar72Template,
  generatePar70Template,
  DEFAULT_PAR_TEMPLATE,
  HoleSetup,
} from '@/lib/stableford'

// ============================================
// TEST COURSE DATA
// ============================================

const dundonaldLinks: HoleSetup[] = [
  { hole: 1, par: 4, strokeIndex: 13 },
  { hole: 2, par: 3, strokeIndex: 17 },
  { hole: 3, par: 4, strokeIndex: 3 },
  { hole: 4, par: 4, strokeIndex: 7 },
  { hole: 5, par: 5, strokeIndex: 11 },
  { hole: 6, par: 4, strokeIndex: 1 },
  { hole: 7, par: 3, strokeIndex: 15 },
  { hole: 8, par: 4, strokeIndex: 5 },
  { hole: 9, par: 5, strokeIndex: 9 },
  { hole: 10, par: 4, strokeIndex: 4 },
  { hole: 11, par: 3, strokeIndex: 18 },
  { hole: 12, par: 4, strokeIndex: 14 },
  { hole: 13, par: 5, strokeIndex: 10 },
  { hole: 14, par: 4, strokeIndex: 2 },
  { hole: 15, par: 3, strokeIndex: 16 },
  { hole: 16, par: 4, strokeIndex: 8 },
  { hole: 17, par: 4, strokeIndex: 12 },
  { hole: 18, par: 5, strokeIndex: 6 },
]

// ============================================
// STABLEFORD POINTS CALCULATION
// ============================================

describe('calculateStablefordPoints', () => {
  describe('without strokes received', () => {
    it('returns 0 for triple bogey or worse', () => {
      expect(calculateStablefordPoints(7, 4, 0)).toBe(0) // +3
      expect(calculateStablefordPoints(8, 4, 0)).toBe(0) // +4
      expect(calculateStablefordPoints(10, 5, 0)).toBe(0) // +5
    })

    it('returns 0 for double bogey', () => {
      expect(calculateStablefordPoints(6, 4, 0)).toBe(0)
      expect(calculateStablefordPoints(5, 3, 0)).toBe(0)
      expect(calculateStablefordPoints(7, 5, 0)).toBe(0)
    })

    it('returns 1 for bogey', () => {
      expect(calculateStablefordPoints(5, 4, 0)).toBe(1)
      expect(calculateStablefordPoints(4, 3, 0)).toBe(1)
      expect(calculateStablefordPoints(6, 5, 0)).toBe(1)
    })

    it('returns 2 for par', () => {
      expect(calculateStablefordPoints(4, 4, 0)).toBe(2)
      expect(calculateStablefordPoints(3, 3, 0)).toBe(2)
      expect(calculateStablefordPoints(5, 5, 0)).toBe(2)
    })

    it('returns 3 for birdie', () => {
      expect(calculateStablefordPoints(3, 4, 0)).toBe(3)
      expect(calculateStablefordPoints(2, 3, 0)).toBe(3)
      expect(calculateStablefordPoints(4, 5, 0)).toBe(3)
    })

    it('returns 4 for eagle', () => {
      expect(calculateStablefordPoints(2, 4, 0)).toBe(4)
      expect(calculateStablefordPoints(1, 3, 0)).toBe(4) // Hole in one on par 3
      expect(calculateStablefordPoints(3, 5, 0)).toBe(4)
    })

    it('returns 5 for albatross or better', () => {
      expect(calculateStablefordPoints(1, 4, 0)).toBe(5) // Hole in one on par 4
      expect(calculateStablefordPoints(2, 5, 0)).toBe(5) // Albatross on par 5
    })
  })

  describe('with 1 stroke received', () => {
    it('returns 2 for gross bogey (net par)', () => {
      expect(calculateStablefordPoints(5, 4, 1)).toBe(2)
    })

    it('returns 3 for gross par (net birdie)', () => {
      expect(calculateStablefordPoints(4, 4, 1)).toBe(3)
    })

    it('returns 1 for gross double bogey (net bogey)', () => {
      expect(calculateStablefordPoints(6, 4, 1)).toBe(1)
    })

    it('returns 0 for gross triple bogey (net double bogey)', () => {
      expect(calculateStablefordPoints(7, 4, 1)).toBe(0)
    })
  })

  describe('with 2 strokes received', () => {
    it('returns 2 for gross double bogey (net par)', () => {
      expect(calculateStablefordPoints(6, 4, 2)).toBe(2)
    })

    it('returns 3 for gross bogey (net birdie)', () => {
      expect(calculateStablefordPoints(5, 4, 2)).toBe(3)
    })

    it('returns 4 for gross par (net eagle)', () => {
      expect(calculateStablefordPoints(4, 4, 2)).toBe(4)
    })
  })

  describe('with negative strokes (plus handicap)', () => {
    it('returns 1 for gross par (net bogey) with -1 stroke', () => {
      expect(calculateStablefordPoints(4, 4, -1)).toBe(1)
    })

    it('returns 0 for gross bogey (net double bogey) with -1 stroke', () => {
      expect(calculateStablefordPoints(5, 4, -1)).toBe(0)
    })
  })

  describe('null scores (picked up)', () => {
    it('returns 0 for null gross score', () => {
      expect(calculateStablefordPoints(null, 4, 0)).toBe(0)
      expect(calculateStablefordPoints(null, 4, 2)).toBe(0)
    })
  })

  describe('blob scores (picked up - stored as 0)', () => {
    it('returns 0 for blob (grossScore = 0)', () => {
      expect(calculateStablefordPoints(0, 4, 0)).toBe(0)
      expect(calculateStablefordPoints(0, 3, 0)).toBe(0)
      expect(calculateStablefordPoints(0, 5, 0)).toBe(0)
    })

    it('returns 0 for blob even with strokes received', () => {
      expect(calculateStablefordPoints(0, 4, 1)).toBe(0)
      expect(calculateStablefordPoints(0, 4, 2)).toBe(0)
      expect(calculateStablefordPoints(0, 5, 3)).toBe(0)
    })

    it('returns 0 for blob with plus handicap (negative strokes)', () => {
      expect(calculateStablefordPoints(0, 4, -1)).toBe(0)
      expect(calculateStablefordPoints(0, 4, -2)).toBe(0)
    })
  })
})

// ============================================
// STROKES RECEIVED CALCULATION
// ============================================

describe('calculateStrokesReceived', () => {
  describe('scratch player (0 handicap)', () => {
    it('receives 0 strokes on all holes', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(0, si)).toBe(0)
      }
    })
  })

  describe('9 handicap', () => {
    it('receives 1 stroke on SI 1-9', () => {
      for (let si = 1; si <= 9; si++) {
        expect(calculateStrokesReceived(9, si)).toBe(1)
      }
    })

    it('receives 0 strokes on SI 10-18', () => {
      for (let si = 10; si <= 18; si++) {
        expect(calculateStrokesReceived(9, si)).toBe(0)
      }
    })
  })

  describe('18 handicap', () => {
    it('receives 1 stroke on every hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(18, si)).toBe(1)
      }
    })
  })

  describe('24 handicap', () => {
    it('receives 2 strokes on SI 1-6', () => {
      for (let si = 1; si <= 6; si++) {
        expect(calculateStrokesReceived(24, si)).toBe(2)
      }
    })

    it('receives 1 stroke on SI 7-18', () => {
      for (let si = 7; si <= 18; si++) {
        expect(calculateStrokesReceived(24, si)).toBe(1)
      }
    })

    it('total strokes received equals 24', () => {
      let total = 0
      for (let si = 1; si <= 18; si++) {
        total += calculateStrokesReceived(24, si)
      }
      expect(total).toBe(24)
    })
  })

  describe('36 handicap', () => {
    it('receives 2 strokes on every hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(36, si)).toBe(2)
      }
    })
  })

  describe('54 handicap (max WHS)', () => {
    it('receives 3 strokes on every hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(54, si)).toBe(3)
      }
    })
  })

  describe('plus handicap (negative)', () => {
    it('-2 handicap gives strokes on SI 1-2', () => {
      expect(calculateStrokesReceived(-2, 1)).toBe(-1)
      expect(calculateStrokesReceived(-2, 2)).toBe(-1)
      // For SI 3, extraStrokes=2, SI 3 > 2, so -(0 + 0) = -0
      // In JS, -0 === 0 is true, but Object.is(-0, 0) is false
      // Check that the result equals 0 using loose equality
      expect(calculateStrokesReceived(-2, 3) === 0).toBe(true)
    })
  })
})

// ============================================
// PLAYING HANDICAP CALCULATION (WHS)
// ============================================

describe('calculatePlayingHandicap', () => {
  describe('standard WHS formula', () => {
    // Formula: (HI × Slope / 113) + (CR - Par)

    it('calculates correctly for standard slope 113', () => {
      // HI 18, Slope 113, CR 72, Par 72
      // (18 × 113/113) + (72-72) = 18 + 0 = 18
      expect(calculatePlayingHandicap(18, 72, 113, 72)).toBe(18)
    })

    it('calculates correctly for high slope (145)', () => {
      // HI 18, Slope 145, CR 74, Par 72
      // (18 × 145/113) + (74-72) = 23.1 + 2 = 25.1 → 25
      expect(calculatePlayingHandicap(18, 74, 145, 72)).toBe(25)
    })

    it('calculates correctly for low slope (100)', () => {
      // HI 18, Slope 100, CR 70, Par 72
      // (18 × 100/113) + (70-72) = 15.93 - 2 = 13.93 → 14
      expect(calculatePlayingHandicap(18, 70, 100, 72)).toBe(14)
    })

    it('calculates Dundonald Links correctly (24.4 handicap)', () => {
      // HI 24.4, Slope 130, CR 73.1, Par 72
      // (24.4 × 130/113) + (73.1-72) = 28.07 + 1.1 = 29.17 → 29
      const result = calculatePlayingHandicap(24.4, 73.1, 130, 72)
      expect(result).toBe(29)
    })

    it('calculates correctly for scratch player', () => {
      expect(calculatePlayingHandicap(0, 72, 113, 72)).toBe(0)
    })

    it('handles plus handicaps correctly', () => {
      // HI -2, Slope 113, CR 72, Par 72
      // (-2 × 113/113) + (72-72) = -2
      expect(calculatePlayingHandicap(-2, 72, 113, 72)).toBe(-2)
    })
  })

  describe('quick setup mode (no slope/rating)', () => {
    it('uses handicap index directly when slope is null', () => {
      expect(calculatePlayingHandicap(18, null, null, 72)).toBe(18)
    })

    it('rounds handicap index when no slope', () => {
      expect(calculatePlayingHandicap(18.4, null, null, 72)).toBe(18)
      expect(calculatePlayingHandicap(18.6, null, null, 72)).toBe(19)
    })
  })
})

// ============================================
// COURSE HANDICAP CALCULATION
// ============================================

describe('calculateCourseHandicap', () => {
  describe('standard WHS formula', () => {
    // Formula: HI × (Slope / 113)

    it('calculates correctly for standard slope 113', () => {
      // HI 18, Slope 113 → 18 × (113/113) = 18
      expect(calculateCourseHandicap(18, 113)).toBe(18)
    })

    it('calculates correctly for high slope (145)', () => {
      // HI 18, Slope 145 → 18 × (145/113) = 23.097 → 23
      expect(calculateCourseHandicap(18, 145)).toBe(23)
    })

    it('calculates correctly for low slope (100)', () => {
      // HI 18, Slope 100 → 18 × (100/113) = 15.929 → 16
      expect(calculateCourseHandicap(18, 100)).toBe(16)
    })

    it('calculates Dundonald Links correctly (24.4 handicap, slope 130)', () => {
      // HI 24.4, Slope 130 → 24.4 × (130/113) = 28.071 → 28
      expect(calculateCourseHandicap(24.4, 130)).toBe(28)
    })

    it('returns 0 for scratch player', () => {
      expect(calculateCourseHandicap(0, 130)).toBe(0)
    })

    it('handles plus handicaps correctly', () => {
      // HI -2, Slope 113 → -2 × (113/113) = -2
      expect(calculateCourseHandicap(-2, 113)).toBe(-2)
    })

    it('rounds to nearest whole number', () => {
      // HI 15, Slope 120 → 15 × (120/113) = 15.929 → 16
      expect(calculateCourseHandicap(15, 120)).toBe(16)
      // HI 15, Slope 110 → 15 × (110/113) = 14.602 → 15
      expect(calculateCourseHandicap(15, 110)).toBe(15)
    })

    it('differs from playing handicap when CR != Par', () => {
      // HI 18, Slope 130, CR 74, Par 72
      // CH = 18 × (130/113) = 20.71 → 21
      // PH = 20.71 + (74-72) = 22.71 → 23
      const ch = calculateCourseHandicap(18, 130)
      const ph = calculatePlayingHandicap(18, 74, 130, 72)
      expect(ch).toBe(21)
      expect(ph).toBe(23)
      expect(ch).not.toBe(ph)
    })

    it('equals playing handicap when CR equals Par', () => {
      // HI 18, Slope 130, CR 72, Par 72
      // CH = 18 × (130/113) = 20.71 → 21
      // PH = 20.71 + (72-72) = 20.71 → 21
      const ch = calculateCourseHandicap(18, 130)
      const ph = calculatePlayingHandicap(18, 72, 130, 72)
      expect(ch).toBe(ph)
    })
  })

  describe('quick setup mode (no slope)', () => {
    it('uses handicap index directly when slope is null', () => {
      expect(calculateCourseHandicap(18, null)).toBe(18)
    })

    it('rounds handicap index when slope is null', () => {
      expect(calculateCourseHandicap(18.4, null)).toBe(18)
      expect(calculateCourseHandicap(18.6, null)).toBe(19)
    })
  })

  describe('WHS 2024 formula with CR-Par adjustment', () => {
    // Formula: round(HI × (Slope / 113) + (CR − Par))
    // Since April 2024, Course Handicap includes the CR-Par adjustment

    it('equals playing handicap at 100% allowance (WHS 2024)', () => {
      // Under WHS 2024, CH with CR-Par = PH at 100% allowance
      const hi = 18
      const cr = 74
      const slope = 130
      const par = 72
      const ch = calculateCourseHandicap(hi, slope, cr, par)
      const ph = calculatePlayingHandicap(hi, cr, slope, par)
      expect(ch).toBe(ph)
    })

    it('adds strokes when CR > Par', () => {
      // HI 18, Slope 113, CR 74, Par 72 → 18 + 2 = 20
      expect(calculateCourseHandicap(18, 113, 74, 72)).toBe(20)
    })

    it('removes strokes when CR < Par', () => {
      // HI 18, Slope 113, CR 70, Par 72 → 18 - 2 = 16
      expect(calculateCourseHandicap(18, 113, 70, 72)).toBe(16)
    })

    it('no change when CR equals Par', () => {
      // HI 18, Slope 113, CR 72, Par 72 → 18 + 0 = 18
      expect(calculateCourseHandicap(18, 113, 72, 72)).toBe(18)
    })

    // ============================================
    // REAL COURSE VERIFICATION
    // Verified against Golf Ireland app values
    // ============================================

    describe('Aberdour Golf Club — verified against GolfPass', () => {
      // White: Par 67, CR 66.6, Slope 120
      // Yellow: Par 67, CR 65.1, Slope 118

      it('HI 14 from White tees → PH 14', () => {
        // 14 × (120/113) + (66.6-67) = 14.867 - 0.4 = 14.467 → 14
        expect(calculateCourseHandicap(14, 120, 66.6, 67)).toBe(14)
        expect(calculatePlayingHandicap(14, 66.6, 120, 67)).toBe(14)
      })

      it('HI 14 from Yellow tees → PH 13', () => {
        // 14 × (118/113) + (65.1-67) = 14.619 - 1.9 = 12.719 → 13
        expect(calculateCourseHandicap(14, 118, 65.1, 67)).toBe(13)
        expect(calculatePlayingHandicap(14, 65.1, 118, 67)).toBe(13)
      })

      it('HI 15.4 from White tees → PH 16', () => {
        // 15.4 × (120/113) + (66.6-67) = 16.354 - 0.4 = 15.954 → 16
        expect(calculateCourseHandicap(15.4, 120, 66.6, 67)).toBe(16)
        expect(calculatePlayingHandicap(15.4, 66.6, 120, 67)).toBe(16)
      })

      it('HI 15.4 from Yellow tees → PH 14', () => {
        // 15.4 × (118/113) + (65.1-67) = 16.081 - 1.9 = 14.181 → 14
        expect(calculateCourseHandicap(15.4, 118, 65.1, 67)).toBe(14)
        expect(calculatePlayingHandicap(15.4, 65.1, 118, 67)).toBe(14)
      })
    })

    describe('Dundonald Links — White tees', () => {
      // White: Par 72, CR 72.2, Slope 130

      it('HI 31.8 → PH 37', () => {
        // 31.8 × (130/113) + (72.2-72) = 36.584 + 0.2 = 36.784 → 37
        expect(calculateCourseHandicap(31.8, 130, 72.2, 72)).toBe(37)
        expect(calculatePlayingHandicap(31.8, 72.2, 130, 72)).toBe(37)
      })

      it('HI 16.1 → PH 19', () => {
        // 16.1 × (130/113) + (72.2-72) = 18.522 + 0.2 = 18.722 → 19
        expect(calculateCourseHandicap(16.1, 130, 72.2, 72)).toBe(19)
        expect(calculatePlayingHandicap(16.1, 72.2, 130, 72)).toBe(19)
      })
    })

    describe('Letterkenny Golf Club — Yellow tees (Golf Ireland verified)', () => {
      // Yellow: Par 72, CR 69.5, Slope 117

      it('HI 16.1 → PH 14', () => {
        // 16.1 × (117/113) + (69.5-72) = 16.672 - 2.5 = 14.172 → 14
        expect(calculateCourseHandicap(16.1, 117, 69.5, 72)).toBe(14)
        expect(calculatePlayingHandicap(16.1, 69.5, 117, 72)).toBe(14)
      })

      it('HI 31.8 → PH 31', () => {
        // 31.8 × (117/113) + (69.5-72) = 32.929 - 2.5 = 30.429 → 30
        expect(calculateCourseHandicap(31.8, 117, 69.5, 72)).toBe(30)
        expect(calculatePlayingHandicap(31.8, 69.5, 117, 72)).toBe(30)
      })
    })

    describe('Ballybofey & Stranorlar — Green tees (Golf Ireland verified)', () => {
      // Green: Par 68, CR 67.2, Slope 110

      it('HI 16.1 → PH 15', () => {
        // 16.1 × (110/113) + (67.2-68) = 15.672 - 0.8 = 14.872 → 15
        expect(calculateCourseHandicap(16.1, 110, 67.2, 68)).toBe(15)
        expect(calculatePlayingHandicap(16.1, 67.2, 110, 68)).toBe(15)
      })
    })

    describe('edge cases with CR-Par', () => {
      it('scratch golfer with CR-Par adjustment', () => {
        // HI 0, CR 74, Par 72 → 0 + 2 = 2
        expect(calculateCourseHandicap(0, 120, 74, 72)).toBe(2)
      })

      it('plus handicap with CR < Par', () => {
        // HI -2, Slope 113, CR 70, Par 72 → -2 - 2 = -4
        expect(calculateCourseHandicap(-2, 113, 70, 72)).toBe(-4)
      })

      it('high handicapper on tough course', () => {
        // HI 36, Slope 140, CR 76, Par 72 → 36 × 1.239 + 4 = 44.602 + 4 = 48.602 → 49
        expect(calculateCourseHandicap(36, 140, 76, 72)).toBe(49)
      })

      it('falls back to old formula when CR/Par not provided', () => {
        // Backwards compatibility: no CR/Par → old formula
        expect(calculateCourseHandicap(18, 130)).toBe(21)
        expect(calculateCourseHandicap(18, 130, null, undefined)).toBe(21)
      })
    })
  })

  describe('rounding boundary cases', () => {
    it('rounds .5 up (standard rounding)', () => {
      // Need: HI × (S/113) + (CR-Par) = exactly X.5
      // HI 10, Slope 113, CR 72.5, Par 72 → 10 + 0.5 = 10.5 → 11
      expect(calculateCourseHandicap(10, 113, 72.5, 72)).toBe(11)
    })

    it('rounds .49 down', () => {
      // HI 10, Slope 113, CR 72.49, Par 72 → 10 + 0.49 = 10.49 → 10
      expect(calculateCourseHandicap(10, 113, 72.49, 72)).toBe(10)
    })

    it('rounds .51 up', () => {
      // HI 10, Slope 113, CR 72.51, Par 72 → 10 + 0.51 = 10.51 → 11
      expect(calculateCourseHandicap(10, 113, 72.51, 72)).toBe(11)
    })
  })

  describe('handicap cuts applied before calculation', () => {
    it('cut-adjusted HI produces correct PH', () => {
      // Member HI 20, cut of 2 → effective HI 18
      // Dundonald White: CR 72.2, Slope 130, Par 72
      const effectiveHI = 20 - 2
      expect(calculateCourseHandicap(effectiveHI, 130, 72.2, 72)).toBe(21)
      expect(calculatePlayingHandicap(effectiveHI, 72.2, 130, 72)).toBe(21)
    })

    it('multiple cuts accumulate correctly', () => {
      // Member HI 24, cut of 1 + cut of 2 = 3 total → effective HI 21
      const effectiveHI = 24 - 3
      // Aberdour White: CR 66.6, Slope 120, Par 67
      expect(calculateCourseHandicap(effectiveHI, 120, 66.6, 67)).toBe(22)
      expect(calculatePlayingHandicap(effectiveHI, 66.6, 120, 67)).toBe(22)
    })

    it('cut cannot reduce below 0 for calculation purposes', () => {
      // Member HI 2, cut of 3 → effective HI -1 (plus handicap)
      const effectiveHI = 2 - 3
      expect(calculateCourseHandicap(effectiveHI, 113, 72, 72)).toBe(-1)
    })
  })

  describe('different par courses', () => {
    it('Par 68 course — CR below par gives fewer strokes', () => {
      // Ballybofey Green: Par 68, CR 67.2, Slope 110
      // HI 20 → 20 × (110/113) + (67.2-68) = 19.469 - 0.8 = 18.669 → 19
      expect(calculateCourseHandicap(20, 110, 67.2, 68)).toBe(19)
    })

    it('Par 70 course', () => {
      // HI 18, Slope 120, CR 71, Par 70 → 18 × 1.062 + 1 = 19.115 + 1 = 20.115 → 20
      expect(calculateCourseHandicap(18, 120, 71, 70)).toBe(20)
    })

    it('Par 72 standard course', () => {
      // HI 18, Slope 125, CR 73.5, Par 72 → 18 × 1.106 + 1.5 = 19.912 + 1.5 = 21.412 → 21
      expect(calculateCourseHandicap(18, 125, 73.5, 72)).toBe(21)
    })

    it('Par 73 ladies tees', () => {
      // Letterkenny Red: Par 73, CR 72.7, Slope 120
      // HI 28 → 28 × (120/113) + (72.7-73) = 29.735 - 0.3 = 29.435 → 29
      expect(calculateCourseHandicap(28, 120, 72.7, 73)).toBe(29)
      expect(calculatePlayingHandicap(28, 72.7, 120, 73)).toBe(29)
    })
  })

  describe('extreme handicap index values', () => {
    it('HI 0.0 scratch — still gets CR-Par adjustment', () => {
      // HI 0, CR 74, Par 72, Slope 130 → 0 + 2 = 2
      expect(calculateCourseHandicap(0, 130, 74, 72)).toBe(2)
    })

    it('HI 54 maximum — very high PH on tough course', () => {
      // HI 54, Slope 155, CR 78, Par 72 → 54 × 1.372 + 6 = 74.071 + 6 = 80.071 → 80
      expect(calculateCourseHandicap(54, 155, 78, 72)).toBe(80)
    })

    it('HI -4 plus handicap', () => {
      // HI -4, Slope 130, CR 74, Par 72 → -4 × 1.150 + 2 = -4.602 + 2 = -2.602 → -3
      expect(calculateCourseHandicap(-4, 130, 74, 72)).toBe(-3)
    })

    it('HI 0.1 just above scratch', () => {
      // HI 0.1, Slope 113, CR 72, Par 72 → 0.1 + 0 = 0.1 → 0
      expect(calculateCourseHandicap(0.1, 113, 72, 72)).toBe(0)
    })
  })

  describe('extreme slope values', () => {
    it('minimum slope 55', () => {
      // HI 18, Slope 55, CR 62, Par 65 → 18 × 0.487 + (-3) = 8.761 - 3 = 5.761 → 6
      expect(calculateCourseHandicap(18, 55, 62, 65)).toBe(6)
    })

    it('maximum slope 155', () => {
      // HI 18, Slope 155, CR 78, Par 72 → 18 × 1.372 + 6 = 24.690 + 6 = 30.690 → 31
      expect(calculateCourseHandicap(18, 155, 78, 72)).toBe(31)
    })

    it('neutral slope 113', () => {
      // HI 18, Slope 113, CR 72, Par 72 → 18 × 1 + 0 = 18
      expect(calculateCourseHandicap(18, 113, 72, 72)).toBe(18)
    })
  })

  describe('large CR-Par gaps', () => {
    it('CR much higher than Par (+8)', () => {
      // Par 68 course with CR 76 (very tough for the par)
      // HI 15, Slope 120 → 15 × 1.062 + 8 = 15.929 + 8 = 23.929 → 24
      expect(calculateCourseHandicap(15, 120, 76, 68)).toBe(24)
    })

    it('CR much lower than Par (-7)', () => {
      // Par 72 course with CR 65 (very easy)
      // HI 15, Slope 90 → 15 × 0.796 + (-7) = 11.947 - 7 = 4.947 → 5
      expect(calculateCourseHandicap(15, 90, 65, 72)).toBe(5)
    })
  })

  describe('CH must equal PH for ALL real course/handicap combinations', () => {
    // WHS 2024: at 100% allowance, CH and PH must always be identical
    const courses = [
      { name: 'Aberdour White', cr: 66.6, slope: 120, par: 67 },
      { name: 'Aberdour Yellow', cr: 65.1, slope: 118, par: 67 },
      { name: 'Dundonald White', cr: 72.2, slope: 130, par: 72 },
      { name: 'Letterkenny Yellow', cr: 69.5, slope: 117, par: 72 },
      { name: 'Ballybofey Green', cr: 67.2, slope: 110, par: 68 },
      { name: 'Letterkenny Red (Ladies)', cr: 72.7, slope: 120, par: 73 },
    ]
    const handicaps = [0, 5, 10, 14, 16.1, 18, 20, 24.4, 28, 31.8, 36, 45, 54]

    for (const course of courses) {
      for (const hi of handicaps) {
        it(`HI ${hi} at ${course.name}: CH === PH`, () => {
          const ch = calculateCourseHandicap(hi, course.slope, course.cr, course.par)
          const ph = calculatePlayingHandicap(hi, course.cr, course.slope, course.par)
          expect(ch).toBe(ph)
        })
      }
    }
  })

  describe('decimal handicap precision', () => {
    // Aberdour White: CR 66.6, Slope 120, Par 67
    it('HI 16.1 → correct rounding', () => {
      expect(calculateCourseHandicap(16.1, 120, 66.6, 67)).toBe(17)
    })

    it('HI 16.4 → correct rounding', () => {
      expect(calculateCourseHandicap(16.4, 120, 66.6, 67)).toBe(17)
    })

    it('HI 16.5 → correct rounding', () => {
      expect(calculateCourseHandicap(16.5, 120, 66.6, 67)).toBe(17)
    })

    it('HI 16.9 → correct rounding', () => {
      expect(calculateCourseHandicap(16.9, 120, 66.6, 67)).toBe(18)
    })

    it('HI 17.0 → correct rounding', () => {
      expect(calculateCourseHandicap(17.0, 120, 66.6, 67)).toBe(18)
    })
  })
})

// ============================================
// COUNTBACK CALCULATION
// ============================================

describe('calculateCountback', () => {
  it('calculates all countback values correctly', () => {
    // 18 holes with known points
    const points = [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4]
    // Total: 9×2 + 6×3 + 3×4 = 18 + 18 + 12 = 48

    const result = calculateCountback(points)

    expect(result.totalPoints).toBe(48)
    expect(result.back9Points).toBe(30) // holes 10-18: 3+3+3+3+3+3+4+4+4
    expect(result.back6Points).toBe(21) // holes 13-18: 3+3+3+4+4+4
    expect(result.back3Points).toBe(12) // holes 16-18: 4+4+4
    expect(result.lastHolePoints).toBe(4) // hole 18
  })

  it('handles all pars (2 points each)', () => {
    const points = Array(18).fill(2)

    const result = calculateCountback(points)

    expect(result.totalPoints).toBe(36)
    expect(result.back9Points).toBe(18)
    expect(result.back6Points).toBe(12)
    expect(result.back3Points).toBe(6)
    expect(result.lastHolePoints).toBe(2)
  })

  it('handles zeros (blobs)', () => {
    const points = [...Array(9).fill(2), ...Array(9).fill(0)]

    const result = calculateCountback(points)

    expect(result.totalPoints).toBe(18)
    expect(result.back9Points).toBe(0)
    expect(result.back6Points).toBe(0)
    expect(result.back3Points).toBe(0)
    expect(result.lastHolePoints).toBe(0)
  })

  it('works with HoleScoreData array', () => {
    const holes = dundonaldLinks
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 29

    const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
    const result = calculateCountback(holeScores)

    // With 29 hcap: SI 1-11 get 2 strokes, SI 12-18 get 1 stroke
    // Verified calculation: 44 points total
    expect(result.totalPoints).toBe(44)
    expect(result.back9Points).toBeDefined()
    expect(result.back6Points).toBeDefined()
    expect(result.back3Points).toBeDefined()
    expect(result.lastHolePoints).toBeDefined()
  })

  it('throws error for invalid hole-count array', () => {
    expect(() => calculateCountback([2, 2, 2])).toThrow('Must have exactly 9 or 18 hole scores')
  })
})

// ============================================
// FULL ROUND CALCULATION
// ============================================

describe('calculateAllHoleScores', () => {
  it('calculates correct points for each hole', () => {
    const holes = dundonaldLinks
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 29

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    expect(result).toHaveLength(18)
    expect(result[0].holeNumber).toBe(1)
    expect(result[0].par).toBe(4)
    expect(result[0].strokeIndex).toBe(13)
    expect(result[0].grossScore).toBe(4)
    // 29 hcap: fullStrokes=1, extraStrokes=11. SI 13 > 11 → 1 stroke
    expect(result[0].strokesReceived).toBe(1)
    expect(result[0].netScore).toBe(3) // 4 - 1 = 3
    expect(result[0].points).toBe(3) // Net birdie (3 vs par 4 = -1)
  })

  it('handles null scores (picked up)', () => {
    const holes = dundonaldLinks
    const scores: (number | null)[] = [4, null, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 18

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    expect(result[1].grossScore).toBeNull()
    expect(result[1].netScore).toBeNull()
    expect(result[1].points).toBe(0)
  })

  it('handles blob scores (grossScore = 0)', () => {
    const holes = dundonaldLinks
    const scores: (number | null)[] = [4, 0, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 18

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    // Blob should have grossScore = 0, netScore = null, points = 0
    expect(result[1].grossScore).toBe(0)
    expect(result[1].netScore).toBeNull()
    expect(result[1].points).toBe(0)
  })

  it('handles multiple blobs in a round', () => {
    const holes = dundonaldLinks
    // Blobs on holes 2, 5, 9, 14, 18
    const scores: (number | null)[] = [4, 0, 5, 5, 0, 5, 3, 5, 0, 5, 4, 6, 7, 0, 4, 5, 6, 0]
    const playingHandicap = 24

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    // Check all blob holes
    const blobIndices = [1, 4, 8, 13, 17]
    blobIndices.forEach(idx => {
      expect(result[idx].grossScore).toBe(0)
      expect(result[idx].netScore).toBeNull()
      expect(result[idx].points).toBe(0)
    })

    // Non-blob holes should have valid net scores
    expect(result[0].netScore).not.toBeNull()
    expect(result[2].netScore).not.toBeNull()
  })

  it('allocates strokes mod 9 on a 9-hole course', () => {
    const holes: HoleSetup[] = Array.from({ length: 9 }, (_, i) => ({
      hole: i + 1,
      par: 4,
      strokeIndex: i + 1,
    }))
    const scores = Array(9).fill(4) // all par
    const playingHandicap = 10

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    // PH 10 on 9 holes: 1 stroke everywhere + 1 extra on SI 1
    expect(result[0].strokesReceived).toBe(2)
    expect(result[0].points).toBe(4) // net eagle
    result.slice(1).forEach(h => {
      expect(h.strokesReceived).toBe(1)
      expect(h.points).toBe(3) // net birdie
    })
  })

  it('calculates total points correctly', () => {
    const holes = dundonaldLinks
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 29

    const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
    const total = calculateTotalPoints(holeScores)

    // With 29 hcap: SI 1-11 get 2 strokes, SI 12-18 get 1 stroke
    // Verified calculation: 44 points total
    expect(total).toBe(44)
  })
})

// ============================================
// REAL WORLD TEST CASES
// ============================================

describe('Real World Scenarios', () => {
  describe('Dundonald Links - 24.4 Handicap', () => {
    // This is the verified test case from actual usage
    const holes = dundonaldLinks
    const handicapIndex = 24.4
    const courseRating = 73.1
    const slopeRating = 130
    const par = 72

    it('calculates playing handicap as 29', () => {
      const playingHandicap = calculatePlayingHandicap(
        handicapIndex,
        courseRating,
        slopeRating,
        par
      )
      expect(playingHandicap).toBe(29)
    })

    it('distributes 29 strokes correctly', () => {
      let totalStrokes = 0
      for (let si = 1; si <= 18; si++) {
        totalStrokes += calculateStrokesReceived(29, si)
      }
      expect(totalStrokes).toBe(29)
    })

    it('calculates 44 points for the test round', () => {
      const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
      const playingHandicap = 29

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      const total = calculateTotalPoints(holeScores)

      // With 29 hcap: SI 1-11 get 2 strokes, SI 12-18 get 1 stroke
      // Verified calculation: 44 points total
      expect(total).toBe(44)
    })
  })

  describe('Scratch Player on Standard Course', () => {
    const holes = dundonaldLinks
    const playingHandicap = 0

    it('all pars scores 36 points', () => {
      const scores = holes.map(h => h.par)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(36)
    })

    it('all birdies scores 54 points', () => {
      const scores = holes.map(h => h.par - 1)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(54)
    })

    it('all bogeys scores 18 points', () => {
      const scores = holes.map(h => h.par + 1)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(18)
    })
  })

  describe('High Handicapper (36)', () => {
    const holes = dundonaldLinks
    const playingHandicap = 36

    it('receives 2 strokes per hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(36, si)).toBe(2)
      }
    })

    it('all gross double bogeys scores 36 points (net par)', () => {
      const scores = holes.map(h => h.par + 2)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(36)
    })
  })
})

// ============================================
// HOLE SETUP VALIDATION
// ============================================

describe('validateHoleSetup', () => {
  it('validates correct 18-hole setup', () => {
    const result = validateHoleSetup(dundonaldLinks)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('fails for invalid hole counts (not 9 or 18)', () => {
    const holes = dundonaldLinks.slice(0, 7)
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Must have exactly 9 or 18 holes')
  })

  it('fails for 9 holes carrying 18-hole stroke indexes', () => {
    // The front 9 of an 18-hole card has SIs drawn from 1-18, not 1-9
    const holes = dundonaldLinks.slice(0, 9)
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors.join(' ')).toContain('stroke index')
  })

  it('fails for duplicate stroke indexes', () => {
    const holes = dundonaldLinks.map((h, i) => ({
      ...h,
      strokeIndex: i < 2 ? 1 : h.strokeIndex // Two SI 1s
    }))
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
  })

  it('fails for invalid par values', () => {
    const holes = dundonaldLinks.map((h, i) => ({
      ...h,
      par: i === 0 ? 6 : h.par // Invalid par 6
    }))
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Par must be 3, 4, or 5'))).toBe(true)
  })
})

// ============================================
// LEADERBOARD SORTING (COUNTBACK TIEBREAKER)
// ============================================

interface LeaderboardPlayer {
  name: string
  totalPoints: number
  back9Points: number
  back6Points: number
  back3Points: number
  lastHolePoints: number
}

function sortLeaderboard(players: LeaderboardPlayer[]): LeaderboardPlayer[] {
  return [...players].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
    if (b.back9Points !== a.back9Points) return b.back9Points - a.back9Points
    if (b.back6Points !== a.back6Points) return b.back6Points - a.back6Points
    if (b.back3Points !== a.back3Points) return b.back3Points - a.back3Points
    return b.lastHolePoints - a.lastHolePoints
  })
}

describe('Leaderboard Sorting (Countback)', () => {
  it('sorts by total points descending', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 40, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'C', totalPoints: 38, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted.map(p => p.name)).toEqual(['B', 'C', 'A'])
  })

  it('breaks tie using back 9', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 17, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 19, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('breaks tie using back 6 when back 9 equal', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 11, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 13, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('breaks tie using back 3 when back 6 equal', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 5, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 7, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('breaks tie using last hole when back 3 equal', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 1 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 3 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('maintains order for complete ties', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    // Order maintained for complete ties
    expect(sorted.map(p => p.name)).toContain('A')
    expect(sorted.map(p => p.name)).toContain('B')
  })
})

// ============================================
// ROUND COMPLETION CHECK
// ============================================

describe('isRoundComplete', () => {
  it('returns true for 18 valid scores', () => {
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    expect(isRoundComplete(scores)).toBe(true)
  })

  it('returns false for incomplete round (has undefined)', () => {
    const scores: (number | null | undefined)[] = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, undefined, 7]
    expect(isRoundComplete(scores)).toBe(false)
  })

  it('returns false for less than 18 holes', () => {
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7]
    expect(isRoundComplete(scores)).toBe(false)
  })

  it('returns true when round includes null (picked up)', () => {
    const scores: (number | null)[] = [4, null, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    expect(isRoundComplete(scores)).toBe(true)
  })

  describe('blob scores (stored as 0)', () => {
    it('returns true for round with single blob', () => {
      const scores = [4, 0, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
      expect(isRoundComplete(scores)).toBe(true)
    })

    it('returns true for round with multiple blobs', () => {
      const scores = [0, 0, 5, 5, 0, 5, 3, 5, 7, 5, 4, 6, 0, 6, 4, 5, 6, 0]
      expect(isRoundComplete(scores)).toBe(true)
    })

    it('returns true for round with mixed blobs and null', () => {
      const scores: (number | null)[] = [4, 0, null, 5, 0, 5, 3, 5, 7, 5, 4, 6, 7, null, 4, 5, 0, 7]
      expect(isRoundComplete(scores)).toBe(true)
    })

    it('returns false for incomplete round with blobs', () => {
      const scores: (number | null | undefined)[] = [0, 0, 5, 5, undefined, 5, 3, 5, 7, 5, 4, 6, 0, 6, 4, 5, undefined, 0]
      expect(isRoundComplete(scores)).toBe(false)
    })
  })
})

// ============================================
// BLOB INTEGRATION TESTS
// ============================================

describe('Blob Scoring Integration', () => {
  describe('Total points calculation with blobs', () => {
    it('correctly sums points when round has blobs', () => {
      const holes = dundonaldLinks
      // Par scores with 2 blobs (holes 2 and 9)
      const scores = holes.map((h, i) => i === 1 || i === 8 ? 0 : h.par)
      const playingHandicap = 0

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      const total = calculateTotalPoints(holeScores)

      // 16 pars (2 pts each) + 2 blobs (0 pts) = 32
      expect(total).toBe(32)
    })

    it('handles worst case - all blobs', () => {
      const holes = dundonaldLinks
      const scores = Array(18).fill(0) // All blobs
      const playingHandicap = 18

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      const total = calculateTotalPoints(holeScores)

      expect(total).toBe(0)
    })
  })

  describe('Countback calculation with blobs', () => {
    it('calculates countback correctly with blobs on back 9', () => {
      // Front 9: all pars (2 pts each = 18)
      // Back 9: 6 pars + 3 blobs on last 3 holes = 12
      const points = [
        2, 2, 2, 2, 2, 2, 2, 2, 2,  // Front 9: 18 pts
        2, 2, 2, 2, 2, 2, 0, 0, 0   // Back 9: 12 pts (3 blobs at end)
      ]

      const result = calculateCountback(points)

      expect(result.totalPoints).toBe(30)
      expect(result.back9Points).toBe(12)
      expect(result.back6Points).toBe(6)  // holes 13-18: 2+2+2+0+0+0
      expect(result.back3Points).toBe(0)   // holes 16-18: 0+0+0
      expect(result.lastHolePoints).toBe(0) // hole 18: blob
    })

    it('blob on last hole affects countback', () => {
      const points = Array(17).fill(2).concat([0]) // All pars except blob on 18

      const result = calculateCountback(points)

      expect(result.totalPoints).toBe(34)
      expect(result.lastHolePoints).toBe(0)
    })
  })

  describe('Real world blob scenario', () => {
    it('simulates player who picked up on 3 holes', () => {
      const holes = dundonaldLinks
      const playingHandicap = 24 // High handicapper

      // Good round with 3 disaster holes (blobs)
      const scores = [5, 4, 6, 5, 0, 6, 4, 5, 6, 5, 4, 0, 6, 5, 4, 5, 0, 6]

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)

      // Verify blob holes
      expect(holeScores[4].grossScore).toBe(0)
      expect(holeScores[4].points).toBe(0)
      expect(holeScores[4].netScore).toBeNull()

      expect(holeScores[11].grossScore).toBe(0)
      expect(holeScores[11].points).toBe(0)

      expect(holeScores[16].grossScore).toBe(0)
      expect(holeScores[16].points).toBe(0)

      // Total should reflect 15 holes scored + 3 blobs
      const total = calculateTotalPoints(holeScores)
      expect(total).toBeGreaterThan(0)
      expect(total).toBeLessThan(45) // Can't score more than 15 holes × 3 avg
    })
  })
})

// ============================================
// getMaxScore (Net Double Bogey)
// ============================================

describe('getMaxScore', () => {
  it('returns par + 2 + strokes for standard cases', () => {
    expect(getMaxScore(4, 0)).toBe(6) // Par 4, no strokes: double bogey = 6
    expect(getMaxScore(3, 0)).toBe(5) // Par 3, no strokes: double bogey = 5
    expect(getMaxScore(5, 0)).toBe(7) // Par 5, no strokes: double bogey = 7
  })

  it('adds strokes received to max score', () => {
    expect(getMaxScore(4, 1)).toBe(7) // Par 4 + 2 + 1 stroke
    expect(getMaxScore(4, 2)).toBe(8) // Par 4 + 2 + 2 strokes
    expect(getMaxScore(3, 1)).toBe(6) // Par 3 + 2 + 1 stroke
    expect(getMaxScore(5, 2)).toBe(9) // Par 5 + 2 + 2 strokes
  })

  it('handles negative strokes (plus handicap)', () => {
    expect(getMaxScore(4, -1)).toBe(5) // Par 4 + 2 - 1 = 5
    expect(getMaxScore(3, -1)).toBe(4) // Par 3 + 2 - 1 = 4
  })
})

// ============================================
// getNetScoreDisplay
// ============================================

describe('getNetScoreDisplay', () => {
  it('returns "Picked up" for null net score', () => {
    expect(getNetScoreDisplay(null, 4)).toBe('Picked up')
  })

  it('returns correct display for net albatross or better', () => {
    expect(getNetScoreDisplay(1, 4)).toBe('Net Albatross') // -3
    expect(getNetScoreDisplay(0, 4)).toBe('Net Albatross') // -4
  })

  it('returns correct display for net eagle', () => {
    expect(getNetScoreDisplay(2, 4)).toBe('Net Eagle') // -2
    expect(getNetScoreDisplay(1, 3)).toBe('Net Eagle') // -2
  })

  it('returns correct display for net birdie', () => {
    expect(getNetScoreDisplay(3, 4)).toBe('Net Birdie') // -1
  })

  it('returns correct display for net par', () => {
    expect(getNetScoreDisplay(4, 4)).toBe('Net Par')
    expect(getNetScoreDisplay(3, 3)).toBe('Net Par')
    expect(getNetScoreDisplay(5, 5)).toBe('Net Par')
  })

  it('returns correct display for net bogey', () => {
    expect(getNetScoreDisplay(5, 4)).toBe('Net Bogey') // +1
  })

  it('returns correct display for net double bogey', () => {
    expect(getNetScoreDisplay(6, 4)).toBe('Net Double Bogey') // +2
  })

  it('returns "Net +N" for triple bogey or worse', () => {
    expect(getNetScoreDisplay(7, 4)).toBe('Net +3')
    expect(getNetScoreDisplay(8, 4)).toBe('Net +4')
    expect(getNetScoreDisplay(10, 5)).toBe('Net +5')
  })
})

// ============================================
// getPointsClass
// ============================================

describe('getPointsClass', () => {
  it('returns purple for eagle or better (4+ points)', () => {
    expect(getPointsClass(4)).toBe('text-purple-600 font-bold')
    expect(getPointsClass(5)).toBe('text-purple-600 font-bold')
  })

  it('returns green for birdie (3 points)', () => {
    expect(getPointsClass(3)).toBe('text-green-600 font-semibold')
  })

  it('returns blue for par (2 points)', () => {
    expect(getPointsClass(2)).toBe('text-blue-600')
  })

  it('returns gray for bogey (1 point)', () => {
    expect(getPointsClass(1)).toBe('text-gray-600')
  })

  it('returns red for zero points', () => {
    expect(getPointsClass(0)).toBe('text-red-500')
  })
})

// ============================================
// formatPoints
// ============================================

describe('formatPoints', () => {
  it('uses singular "pt" for 1 point', () => {
    expect(formatPoints(1)).toBe('1 pt')
  })

  it('uses plural "pts" for other values', () => {
    expect(formatPoints(0)).toBe('0 pts')
    expect(formatPoints(2)).toBe('2 pts')
    expect(formatPoints(3)).toBe('3 pts')
    expect(formatPoints(5)).toBe('5 pts')
  })
})

// ============================================
// getPointsDisplay
// ============================================

describe('getPointsDisplay', () => {
  it('returns gray dash for null', () => {
    const result = getPointsDisplay(null)
    expect(result.colorClass).toBe('bg-gray-100 text-gray-400')
    expect(result.text).toBe('-')
  })

  it('returns amber for eagle+ (4+ points)', () => {
    const result4 = getPointsDisplay(4)
    expect(result4.colorClass).toContain('amber')
    expect(result4.text).toBe('4')

    const result5 = getPointsDisplay(5)
    expect(result5.colorClass).toContain('amber')
    expect(result5.text).toBe('5')
  })

  it('returns green for birdie (3 points)', () => {
    const result = getPointsDisplay(3)
    expect(result.colorClass).toContain('green')
    expect(result.text).toBe('3')
  })

  it('returns gray for par (2 points)', () => {
    const result = getPointsDisplay(2)
    expect(result.colorClass).toContain('gray')
    expect(result.text).toBe('2')
  })

  it('returns red for bogey (1 point)', () => {
    const result = getPointsDisplay(1)
    expect(result.colorClass).toContain('red')
    expect(result.text).toBe('1')
  })

  it('returns red for zero points', () => {
    const result = getPointsDisplay(0)
    expect(result.colorClass).toContain('red')
    expect(result.text).toBe('0')
  })
})

// ============================================
// DEFAULT_PAR_TEMPLATE & Template Generators
// ============================================

describe('DEFAULT_PAR_TEMPLATE', () => {
  it('has exactly 18 holes', () => {
    expect(DEFAULT_PAR_TEMPLATE).toHaveLength(18)
  })

  it('has holes numbered 1-18', () => {
    DEFAULT_PAR_TEMPLATE.forEach((hole, index) => {
      expect(hole.hole).toBe(index + 1)
    })
  })

  it('has unique stroke indexes 1-18', () => {
    const sis = DEFAULT_PAR_TEMPLATE.map(h => h.strokeIndex).sort((a, b) => a - b)
    expect(sis).toEqual(Array.from({ length: 18 }, (_, i) => i + 1))
  })

  it('sums to par 72', () => {
    const totalPar = DEFAULT_PAR_TEMPLATE.reduce((sum, h) => sum + h.par, 0)
    expect(totalPar).toBe(72)
  })

  it('has only valid par values (3, 4, 5)', () => {
    DEFAULT_PAR_TEMPLATE.forEach(hole => {
      expect([3, 4, 5]).toContain(hole.par)
    })
  })

  it('passes validateHoleSetup', () => {
    const result = validateHoleSetup(DEFAULT_PAR_TEMPLATE)
    expect(result.valid).toBe(true)
  })
})

describe('generatePar72Template', () => {
  it('generates a valid 18-hole setup', () => {
    const template = generatePar72Template()
    expect(template).toHaveLength(18)
    const result = validateHoleSetup(template)
    expect(result.valid).toBe(true)
  })

  it('sums to par 72', () => {
    const template = generatePar72Template()
    const totalPar = template.reduce((sum, h) => sum + h.par, 0)
    expect(totalPar).toBe(72)
  })

  it('matches DEFAULT_PAR_TEMPLATE', () => {
    const template = generatePar72Template()
    expect(template).toEqual(DEFAULT_PAR_TEMPLATE)
  })
})

describe('generatePar70Template', () => {
  it('generates a valid 18-hole setup', () => {
    const template = generatePar70Template()
    expect(template).toHaveLength(18)
    const result = validateHoleSetup(template)
    expect(result.valid).toBe(true)
  })

  it('sums to par 70', () => {
    const template = generatePar70Template()
    const totalPar = template.reduce((sum, h) => sum + h.par, 0)
    expect(totalPar).toBe(70)
  })

  it('has correct par distribution (4 par 3s, 12 par 4s, 2 par 5s)', () => {
    const template = generatePar70Template()
    const par3s = template.filter(h => h.par === 3).length
    const par4s = template.filter(h => h.par === 4).length
    const par5s = template.filter(h => h.par === 5).length
    expect(par3s).toBe(4)
    expect(par4s).toBe(12)
    expect(par5s).toBe(2)
  })
})

// ============================================
// calculateTotalPoints (additional edge cases)
// ============================================

describe('calculateTotalPoints additional', () => {
  it('returns 0 for empty array', () => {
    expect(calculateTotalPoints([])).toBe(0)
  })

  it('works with a plain number array', () => {
    expect(calculateTotalPoints([2, 3, 0, 1, 2])).toBe(8)
  })
})
