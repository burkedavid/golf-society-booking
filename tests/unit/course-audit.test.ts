import { describe, it, expect } from 'vitest'
import { diffCourse, diffTee, type FieldChange, type HolesChange } from '@/lib/course-audit'
import { type HoleSetup } from '@/lib/stableford'

const holes18 = (): HoleSetup[] =>
  Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 }))

const baseTee = () => ({
  name: 'White',
  colour: 'white',
  gender: 'mens',
  courseRating: 72.0 as number | null,
  slopeRating: 125 as number | null,
  par: 72,
  holes: holes18(),
})

describe('diffCourse', () => {
  it('captures changed fields with before/after', () => {
    const changes = diffCourse(
      { name: 'Old GC', location: 'Ayr', locked: false },
      { name: 'New GC', location: 'Ayr', locked: true }
    )
    expect(changes.name).toEqual({ from: 'Old GC', to: 'New GC' })
    expect(changes.locked).toEqual({ from: false, to: true })
    expect(changes.location).toBeUndefined() // unchanged
  })

  it('ignores fields not present in the update', () => {
    const changes = diffCourse(
      { name: 'GC', location: 'Ayr', locked: false },
      { location: null }
    )
    expect(changes.location).toEqual({ from: 'Ayr', to: null })
    expect(Object.keys(changes)).toEqual(['location'])
  })

  it('empty when nothing changed', () => {
    expect(diffCourse(
      { name: 'GC', location: null, locked: false },
      { name: 'GC', location: null }
    )).toEqual({})
  })
})

describe('diffTee', () => {
  it('scalar changes recorded with before/after', () => {
    const changes = diffTee(baseTee(), { slopeRating: 130, courseRating: 71.5 })
    expect(changes.slopeRating).toEqual({ from: 125, to: 130 })
    expect(changes.courseRating).toEqual({ from: 72.0, to: 71.5 })
    expect(changes.holes).toBeUndefined()
  })

  it('the anti-cheat case: a quiet stroke-index change is itemised per hole', () => {
    const tampered = holes18()
    tampered[6] = { ...tampered[6], strokeIndex: 2 } // hole 7: SI 7 -> 2
    tampered[3] = { ...tampered[3], par: 5 } // hole 4: par 4 -> 5
    const changes = diffTee(baseTee(), { holes: tampered })
    const holesChange = changes.holes as HolesChange
    expect(holesChange.changed).toContain('hole 7: SI 7 → 2')
    expect(holesChange.changed).toContain('hole 4: par 4 → 5')
    expect(holesChange.changed).toHaveLength(2)
  })

  it('9↔18 hole count changes are flagged', () => {
    const nine = holes18().slice(0, 9)
    const changes = diffTee(baseTee(), { holes: nine })
    const holesChange = changes.holes as HolesChange
    expect(holesChange.holeCount).toEqual({ from: 18, to: 9 })
    expect(holesChange.changed.filter(c => c.includes('removed'))).toHaveLength(9)
  })

  it('identical holes produce no holes entry', () => {
    const changes = diffTee(baseTee(), { holes: holes18(), par: 72 })
    expect(changes.holes).toBeUndefined()
    expect(changes.par).toBeUndefined()
  })

  it('null-to-value rating transitions are captured', () => {
    const tee = { ...baseTee(), courseRating: null, slopeRating: null }
    const changes = diffTee(tee, { courseRating: 70.1, slopeRating: 118 })
    expect((changes.courseRating as FieldChange).from).toBeNull()
    expect((changes.courseRating as FieldChange).to).toBe(70.1)
  })
})
