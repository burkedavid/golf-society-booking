/**
 * Shared zod schemas for course/tee create + update.
 *
 * Single source used by BOTH the admin routes (/api/admin/courses/...) and the
 * member routes (/api/courses/...) so validation can never drift between them.
 */

import { z } from 'zod'

export const courseSchema = z.object({
  name: z.string().min(1, 'Course name is required'),
  location: z.string().optional().nullable(),
})

// Admin PUT may also toggle `locked`; member routes must strip it before parsing
// or ignore the field (members can never lock/unlock).
export const updateCourseSchema = z.object({
  name: z.string().min(1).optional(),
  location: z.string().optional().nullable(),
  locked: z.boolean().optional(),
})

export const holeSetupSchema = z.object({
  hole: z.number().min(1).max(18),
  par: z.number().min(3).max(5),
  strokeIndex: z.number().min(1).max(18),
  yards: z.number().optional(),
  name: z.string().optional(),
})

// Tee create (9- or 18-hole courses; par range depends on hole count)
export const teeSchema = z.object({
  name: z.string().min(1, 'Tee name is required'),
  colour: z.string().optional().nullable(),
  gender: z.enum(['mens', 'ladies']).default('mens'),
  courseRating: z.number().optional().nullable(),
  slopeRating: z.number().min(55).max(155).optional().nullable(),
  par: z.number().min(25).max(80),
  holes: z.array(holeSetupSchema).refine(
    holes => holes.length === 9 || holes.length === 18,
    { message: 'A tee must have exactly 9 or 18 holes' }
  ),
}).superRefine((tee, ctx) => {
  const isNine = tee.holes.length === 9
  const [min, max] = isNine ? [25, 45] : [60, 80]
  if (tee.par < min || tee.par > max) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['par'],
      message: `Par must be between ${min} and ${max} for a ${tee.holes.length}-hole course`
    })
  }
})

// Tee update (all fields optional; par range checked when both par + holes present)
export const updateTeeSchema = z.object({
  name: z.string().min(1).optional(),
  colour: z.string().optional().nullable(),
  gender: z.enum(['mens', 'ladies']).optional(),
  courseRating: z.number().optional().nullable(),
  slopeRating: z.number().min(55).max(155).optional().nullable(),
  par: z.number().min(25).max(80).optional(),
  holes: z.array(holeSetupSchema).refine(
    holes => holes.length === 9 || holes.length === 18,
    { message: 'A tee must have exactly 9 or 18 holes' }
  ).optional(),
}).superRefine((tee, ctx) => {
  if (tee.par === undefined || tee.holes === undefined) return
  const isNine = tee.holes.length === 9
  const [min, max] = isNine ? [25, 45] : [60, 80]
  if (tee.par < min || tee.par > max) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['par'],
      message: `Par must be between ${min} and ${max} for a ${tee.holes.length}-hole course`
    })
  }
})

/** 403 copy shown to members on locked courses. */
export const LOCKED_COURSE_MESSAGE =
  "This course is locked - contact the secretary if you've spotted a genuine mistake"

/** 403 copy shown to members on tees linked to society outings. */
export const TEE_IN_USE_MESSAGE =
  'This tee is used by a society outing - contact the secretary if something needs correcting'
