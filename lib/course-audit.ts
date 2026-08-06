/**
 * Course/tee audit trail helpers.
 *
 * Every course or tee add/update (by member OR admin) is recorded in
 * CourseAuditLog with who did it and what changed (before/after), so the
 * admin can spot tampering - e.g. a stroke index quietly changed before a
 * casual round. Logging must never break the main write: logCourseActivity
 * swallows its own failures.
 */

import { prisma } from '@/lib/db'
import { HoleSetup } from '@/lib/stableford'

export type CourseAuditAction =
  | 'course_added'
  | 'course_updated'
  | 'course_locked'
  | 'course_unlocked'
  | 'tee_added'
  | 'tee_updated'

export interface FieldChange {
  from: string | number | boolean | null
  to: string | number | boolean | null
}

export type ChangeMap = Record<string, FieldChange | HolesChange>

export interface HolesChange {
  holeCount?: FieldChange
  changed: string[] // e.g. ["hole 7: SI 9 → 2", "hole 4: par 4 → 5"]
}

export async function logCourseActivity(entry: {
  userId: string
  userName: string
  userRole: string
  action: CourseAuditAction
  courseId?: string | null
  courseName: string
  teeId?: string | null
  teeName?: string | null
  changes?: ChangeMap | null
}): Promise<void> {
  try {
    await prisma.courseAuditLog.create({
      data: {
        userId: entry.userId,
        userName: entry.userName,
        userRole: entry.userRole,
        action: entry.action,
        courseId: entry.courseId ?? null,
        courseName: entry.courseName,
        teeId: entry.teeId ?? null,
        teeName: entry.teeName ?? null,
        changes: entry.changes ? (entry.changes as object) : undefined,
      },
    })
  } catch (error) {
    // Never fail the main write because the audit insert failed
    console.error('Course audit log failed:', error)
  }
}

function fieldDiff(
  changes: ChangeMap,
  field: string,
  from: string | number | boolean | null | undefined,
  to: string | number | boolean | null | undefined
) {
  const a = from ?? null
  const b = to ?? null
  if (b === undefined) return
  if (a !== b) changes[field] = { from: a, to: b }
}

/** Diff for course updates (name/location/locked). `after` fields may be undefined = unchanged. */
export function diffCourse(
  before: { name: string; location: string | null; locked: boolean },
  after: { name?: string; location?: string | null; locked?: boolean }
): ChangeMap {
  const changes: ChangeMap = {}
  if (after.name !== undefined) fieldDiff(changes, 'name', before.name, after.name)
  if (after.location !== undefined) fieldDiff(changes, 'location', before.location, after.location)
  if (after.locked !== undefined) fieldDiff(changes, 'locked', before.locked, after.locked)
  return changes
}

/**
 * Diff for tee updates. Scalar fields as {from, to}; the holes array is
 * summarised per hole ("hole 7: SI 9 → 2") - the anti-cheat centrepiece.
 */
export function diffTee(
  before: {
    name: string
    colour: string | null
    gender: string
    courseRating: number | null
    slopeRating: number | null
    par: number
    holes: HoleSetup[]
  },
  after: {
    name?: string
    colour?: string | null
    gender?: string
    courseRating?: number | null
    slopeRating?: number | null
    par?: number
    holes?: HoleSetup[]
  }
): ChangeMap {
  const changes: ChangeMap = {}
  if (after.name !== undefined) fieldDiff(changes, 'name', before.name, after.name)
  if (after.colour !== undefined) fieldDiff(changes, 'colour', before.colour, after.colour)
  if (after.gender !== undefined) fieldDiff(changes, 'gender', before.gender, after.gender)
  if (after.courseRating !== undefined)
    fieldDiff(changes, 'courseRating', before.courseRating, after.courseRating)
  if (after.slopeRating !== undefined)
    fieldDiff(changes, 'slopeRating', before.slopeRating, after.slopeRating)
  if (after.par !== undefined) fieldDiff(changes, 'par', before.par, after.par)

  if (after.holes !== undefined) {
    const holesChange = diffHoles(before.holes, after.holes)
    if (holesChange) changes.holes = holesChange
  }
  return changes
}

function diffHoles(before: HoleSetup[], after: HoleSetup[]): HolesChange | null {
  const changed: string[] = []
  const holesChange: HolesChange = { changed }

  if (before.length !== after.length) {
    holesChange.holeCount = { from: before.length, to: after.length }
  }

  const byHole = new Map(before.map(h => [h.hole, h]))
  for (const holeAfter of after) {
    const holeBefore = byHole.get(holeAfter.hole)
    if (!holeBefore) {
      changed.push(`hole ${holeAfter.hole}: added (par ${holeAfter.par}, SI ${holeAfter.strokeIndex})`)
      continue
    }
    if (holeBefore.par !== holeAfter.par) {
      changed.push(`hole ${holeAfter.hole}: par ${holeBefore.par} → ${holeAfter.par}`)
    }
    if (holeBefore.strokeIndex !== holeAfter.strokeIndex) {
      changed.push(`hole ${holeAfter.hole}: SI ${holeBefore.strokeIndex} → ${holeAfter.strokeIndex}`)
    }
  }
  for (const holeBefore of before) {
    if (!after.some(h => h.hole === holeBefore.hole)) {
      changed.push(`hole ${holeBefore.hole}: removed`)
    }
  }

  return changed.length > 0 || holesChange.holeCount ? holesChange : null
}
