'use client'

import { useState, useEffect } from 'react'
import { useMobileDialog } from '@/hooks/use-mobile-dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Plus, Edit, Trash2, MapPin, Flag, Loader2, AlertCircle, Info } from 'lucide-react'

// Empty template for new tees - user must fill in actual course data
const emptyHoles = (holeCount: 9 | 18): HoleSetup[] => Array.from({ length: holeCount }, (_, i) => ({
  hole: i + 1,
  par: 4,  // Default to par 4, user will change
  strokeIndex: 0,  // Must be filled in
}))

interface HoleSetup {
  hole: number
  par: number
  strokeIndex: number
  yards?: number
  name?: string
}

interface Tee {
  id: string
  name: string
  colour: string | null
  gender: string
  courseRating: number | null
  slopeRating: number | null
  par: number
  holes: HoleSetup[]
}

interface Course {
  id: string
  name: string
  location: string | null
  tees: Tee[]
  usageCount: number
}

const TEE_COLOURS = [
  { value: 'white', label: 'White', color: 'bg-white border-gray-300' },
  { value: 'yellow', label: 'Yellow', color: 'bg-yellow-400' },
  { value: 'blue', label: 'Blue', color: 'bg-blue-500' },
  { value: 'red', label: 'Red', color: 'bg-red-500' },
  { value: 'green', label: 'Green', color: 'bg-green-500' },
  { value: 'black', label: 'Black', color: 'bg-black' },
  { value: 'gold', label: 'Gold', color: 'bg-yellow-600' },
]

export function CourseLibraryClient() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Course modal state
  const [courseModalOpen, setCourseModalOpen] = useMobileDialog()
  const [editingCourse, setEditingCourse] = useState<Course | null>(null)
  const [courseName, setCourseName] = useState('')
  const [courseLocation, setCourseLocation] = useState('')
  const [savingCourse, setSavingCourse] = useState(false)

  // Tee modal state
  const [teeModalOpen, setTeeModalOpen] = useMobileDialog()
  const [editingTee, setEditingTee] = useState<Tee | null>(null)
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null)
  const [teeName, setTeeName] = useState('')
  const [teeColour, setTeeColour] = useState('')
  const [teeGender, setTeeGender] = useState('mens')
  const [teeCourseRating, setTeeCourseRating] = useState('')
  const [teeSlopeRating, setTeeSlopeRating] = useState('')
  const [teePar, setTeePar] = useState('72')
  const [teeHoleCount, setTeeHoleCount] = useState<9 | 18>(18)
  const [teeHoles, setTeeHoles] = useState<HoleSetup[]>(emptyHoles(18))
  const [savingTee, setSavingTee] = useState(false)

  // Delete confirmation state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deletingItem, setDeletingItem] = useState<{ type: 'course' | 'tee'; id: string; name: string; courseId?: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    fetchCourses()
  }, [])

  const fetchCourses = async () => {
    try {
      const response = await fetch('/api/admin/courses')
      if (!response.ok) throw new Error('Failed to fetch courses')
      const data = await response.json()
      setCourses(data.courses)
    } catch (err) {
      setError('Failed to load courses')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const openAddCourse = () => {
    setEditingCourse(null)
    setCourseName('')
    setCourseLocation('')
    setCourseModalOpen(true)
  }

  const openEditCourse = (course: Course) => {
    setEditingCourse(course)
    setCourseName(course.name)
    setCourseLocation(course.location || '')
    setCourseModalOpen(true)
  }

  const saveCourse = async () => {
    if (!courseName.trim()) return
    setSavingCourse(true)

    try {
      const url = editingCourse
        ? `/api/admin/courses/${editingCourse.id}`
        : '/api/admin/courses'

      const response = await fetch(url, {
        method: editingCourse ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: courseName.trim(),
          location: courseLocation.trim() || null,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save course')
      }

      setCourseModalOpen(false)
      fetchCourses()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSavingCourse(false)
    }
  }

  const openAddTee = (courseId: string) => {
    setEditingTee(null)
    setSelectedCourseId(courseId)
    setTeeName('')
    setTeeColour('')
    setTeeGender('mens')
    setTeeCourseRating('')
    setTeeSlopeRating('')
    setTeePar('72')
    setTeeHoleCount(18)
    setTeeHoles(emptyHoles(18))
    setError(null)
    setTeeModalOpen(true)
  }

  const openEditTee = (courseId: string, tee: Tee) => {
    setEditingTee(tee)
    setSelectedCourseId(courseId)
    setTeeName(tee.name)
    setTeeColour(tee.colour || '')
    setTeeGender(tee.gender)
    setTeeCourseRating(tee.courseRating?.toString() || '')
    setTeeSlopeRating(tee.slopeRating?.toString() || '')
    setTeePar(tee.par.toString())
    const holes = tee.holes || emptyHoles(18)
    setTeeHoleCount(holes.length === 9 ? 9 : 18)
    setTeeHoles(holes)
    setError(null)
    setTeeModalOpen(true)
  }

  // Switch a new tee between 9 and 18 holes (resizes the grid, keeps entered data)
  const changeHoleCount = (count: 9 | 18) => {
    if (count === teeHoleCount) return
    setTeeHoleCount(count)
    setTeeHoles(prev => {
      if (count === 9) return prev.slice(0, 9)
      return [...prev, ...emptyHoles(18).slice(prev.length)]
    })
    // Nudge the par default when the field still holds the other format's default
    setTeePar(prev => {
      if (count === 9 && prev === '72') return '35'
      if (count === 18 && prev === '35') return '72'
      return prev
    })
  }

  // Validate stroke indexes are complete and unique
  const validateHoles = (): string | null => {
    const holeCount = teeHoles.length
    const strokeIndexes = teeHoles.map(h => h.strokeIndex)
    const hasEmpty = strokeIndexes.some(si => si === 0)
    if (hasEmpty) {
      return 'Please fill in all Stroke Index (SI) values'
    }

    const uniqueSI = new Set(strokeIndexes)
    if (uniqueSI.size !== holeCount) {
      return `Each Stroke Index must be unique (1-${holeCount})`
    }

    const missing: number[] = []
    for (let i = 1; i <= holeCount; i++) {
      if (!strokeIndexes.includes(i)) missing.push(i)
    }
    if (missing.length > 0) {
      return `Missing Stroke Indexes: ${missing.join(', ')}`
    }

    return null
  }

  const saveTee = async () => {
    if (!teeName.trim() || !selectedCourseId) return

    const validationError = validateHoles()
    if (validationError) {
      setError(validationError)
      return
    }

    setSavingTee(true)

    try {
      const url = editingTee
        ? `/api/admin/courses/${selectedCourseId}/tees/${editingTee.id}`
        : `/api/admin/courses/${selectedCourseId}/tees`

      const response = await fetch(url, {
        method: editingTee ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: teeName.trim(),
          colour: teeColour || null,
          gender: teeGender,
          courseRating: teeCourseRating ? parseFloat(teeCourseRating) : null,
          slopeRating: teeSlopeRating ? parseInt(teeSlopeRating) : null,
          par: calculateParFromHoles(),
          holes: teeHoles,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save tee')
      }

      setTeeModalOpen(false)
      fetchCourses()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSavingTee(false)
    }
  }

  const confirmDelete = (type: 'course' | 'tee', id: string, name: string, courseId?: string) => {
    setDeletingItem({ type, id, name, courseId })
    setDeleteModalOpen(true)
  }

  const executeDelete = async () => {
    if (!deletingItem) return
    setDeleting(true)

    try {
      const url = deletingItem.type === 'course'
        ? `/api/admin/courses/${deletingItem.id}`
        : `/api/admin/courses/${deletingItem.courseId}/tees/${deletingItem.id}`

      const response = await fetch(url, { method: 'DELETE' })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to delete')
      }

      setDeleteModalOpen(false)
      setDeletingItem(null)
      fetchCourses()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const updateHole = (index: number, field: keyof HoleSetup, value: number | string) => {
    setTeeHoles(prev => prev.map((hole, i) =>
      i === index ? { ...hole, [field]: value } : hole
    ))
  }

  const calculateParFromHoles = () => {
    return teeHoles.reduce((sum, hole) => sum + hole.par, 0)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && !teeModalOpen && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <p className="text-red-700">{error}</p>
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            &times;
          </button>
        </div>
      )}

      {/* Add Course Button */}
      <div className="flex justify-between items-center">
        <div>
          <p className="text-gray-600">
            {courses.length} course{courses.length !== 1 ? 's' : ''} in library
          </p>
        </div>
        <Button onClick={openAddCourse} className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 mr-2" />
          Add Course
        </Button>
      </div>

      {/* Data freshness notice */}
      <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <p>
          Course ratings and stroke indexes may change. Always verify against the scorecard on the day.
        </p>
      </div>

      {/* Courses List */}
      {courses.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MapPin className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No courses yet</h3>
            <p className="text-gray-500">Add your first golf course using the button above</p>
          </CardContent>
        </Card>
      ) : (
        <Accordion type="single" collapsible className="space-y-4">
          {courses.map(course => (
            <AccordionItem key={course.id} value={course.id} className="bg-white border rounded-lg shadow-sm">
              <AccordionTrigger className="px-4 sm:px-6 py-3 sm:py-4 hover:no-underline">
                <div className="flex items-center justify-between w-full pr-2 gap-2">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <MapPin className="w-5 h-5 text-green-600 flex-shrink-0" />
                    <div className="text-left min-w-0">
                      <h3 className="font-semibold text-gray-900 text-sm sm:text-base">{course.name}</h3>
                      {course.location && (
                        <p className="text-xs sm:text-sm text-gray-500 truncate">{course.location}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 text-xs text-gray-500">
                    <span className="whitespace-nowrap">{course.tees.length} tee{course.tees.length !== 1 ? 's' : ''}</span>
                    {course.usageCount > 0 && (
                      <>
                        <span className="hidden sm:inline">•</span>
                        <span className="whitespace-nowrap hidden sm:inline">{course.usageCount} outing{course.usageCount !== 1 ? 's' : ''}</span>
                      </>
                    )}
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-4">
                <div className="border-t pt-4 space-y-4">
                  {/* Course Actions */}
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEditCourse(course)}>
                      <Edit className="w-4 h-4 mr-1" />
                      Edit Course
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => confirmDelete('course', course.id, course.name)}
                      disabled={course.usageCount > 0}
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Delete
                    </Button>
                  </div>

                  {/* Tees Section */}
                  <div>
                    <div className="flex justify-between items-center mb-3">
                      <h4 className="font-medium text-gray-900">Tees</h4>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openAddTee(course.id)}
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Add Tee
                      </Button>
                    </div>

                    {course.tees.length === 0 ? (
                      <p className="text-gray-500 text-sm">No tees configured yet</p>
                    ) : (
                      <div className="space-y-2">
                        {course.tees.map(tee => (
                          <div
                            key={tee.id}
                            className="p-3 bg-gray-50 rounded-lg"
                          >
                            {/* Top row: Name and actions */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div
                                  className={`w-4 h-4 rounded-full border flex-shrink-0 ${
                                    TEE_COLOURS.find(c => c.value === tee.colour)?.color || 'bg-gray-200'
                                  }`}
                                />
                                <span className="font-medium">{tee.name}</span>
                                <span className="text-gray-500 text-xs">
                                  ({tee.gender === 'mens' ? 'M' : 'L'})
                                </span>
                              </div>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0"
                                  onClick={() => openEditTee(course.id, tee)}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                                  onClick={() => confirmDelete('tee', tee.id, tee.name, course.id)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                            {/* Stats row */}
                            <div className="flex gap-2 mt-2 flex-wrap">
                              {(tee.holes?.length ?? 18) === 9 && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">
                                  9 holes
                                </span>
                              )}
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                                Par {tee.par}
                              </span>
                              {tee.courseRating && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                                  CR {tee.courseRating}
                                </span>
                              )}
                              {tee.slopeRating && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                                  Slope {tee.slopeRating}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      {/* Course Modal */}
      <Dialog open={courseModalOpen} onOpenChange={setCourseModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCourse ? 'Edit Course' : 'Add Course'}</DialogTitle>
            <DialogDescription>
              {editingCourse ? 'Update the course details' : 'Add a new golf course to your library'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="courseName">Course Name *</Label>
              <Input
                id="courseName"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="e.g. St Andrews Old Course"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="courseLocation">Location</Label>
              <Input
                id="courseLocation"
                value={courseLocation}
                onChange={(e) => setCourseLocation(e.target.value)}
                placeholder="e.g. St Andrews, Scotland"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCourseModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={saveCourse}
              disabled={!courseName.trim() || savingCourse}
              className="bg-green-600 hover:bg-green-700"
            >
              {savingCourse && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingCourse ? 'Save Changes' : 'Add Course'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tee Modal */}
      <Dialog open={teeModalOpen} onOpenChange={setTeeModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTee ? 'Edit Tee' : 'Add Tee'}</DialogTitle>
            <DialogDescription>
              Configure tee details and hole-by-hole setup
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            {/* Basic Tee Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="teeName">Tee Name *</Label>
                <Input
                  id="teeName"
                  value={teeName}
                  onChange={(e) => setTeeName(e.target.value)}
                  placeholder="e.g. White"
                  className="h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="teeColour">Colour</Label>
                <Select value={teeColour} onValueChange={setTeeColour}>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder="Select colour" />
                  </SelectTrigger>
                  <SelectContent>
                    {TEE_COLOURS.map(colour => (
                      <SelectItem key={colour.value} value={colour.value}>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full border ${colour.color}`} />
                          {colour.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="teeGender">Gender</Label>
                <Select value={teeGender} onValueChange={setTeeGender}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mens">Mens</SelectItem>
                    <SelectItem value="ladies">Ladies</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="teeCourseRating">Course Rating</Label>
                <Input
                  id="teeCourseRating"
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  value={teeCourseRating}
                  onChange={(e) => setTeeCourseRating(e.target.value)}
                  placeholder="e.g. 72.5"
                  className="h-11"
                  style={{ fontSize: '16px' }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="teeSlopeRating">Slope Rating</Label>
                <Input
                  id="teeSlopeRating"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={teeSlopeRating}
                  onChange={(e) => setTeeSlopeRating(e.target.value)}
                  placeholder="e.g. 130"
                  className="h-11"
                  style={{ fontSize: '16px' }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="teePar">Total Par</Label>
                <Input
                  id="teePar"
                  type="number"
                  value={calculateParFromHoles()}
                  disabled
                  className="bg-gray-100 h-11"
                />
                <p className="text-xs text-gray-500">Auto-calculated from holes</p>
              </div>
            </div>

            {/* Hole Setup */}
            <div className="space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-3">
                  <Label>Hole Setup</Label>
                  {/* 9 / 18 hole selector */}
                  <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                    {([9, 18] as const).map(count => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => changeHoleCount(count)}
                        className={`px-3 py-1.5 text-sm font-medium min-h-[36px] ${
                          teeHoleCount === count
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {count} holes
                      </button>
                    ))}
                  </div>
                </div>
                <div className="text-sm space-x-3">
                  <span className="text-gray-500">Par: {calculateParFromHoles()}</span>
                  {(() => {
                    const filledSI = teeHoles.filter(h => h.strokeIndex > 0).length
                    if (filledSI === teeHoleCount) {
                      return <span className="text-green-600">SI: ✓ Complete</span>
                    }
                    return <span className="text-amber-600">SI: {filledSI}/{teeHoleCount} filled</span>
                  })()}
                </div>
              </div>

              {/* Mobile: Vertical card layout */}
              <div className="md:hidden space-y-4">
                {/* Front 9 (all holes for a 9-hole course) */}
                <div className="space-y-2">
                  <h5 className="text-sm font-medium text-gray-700 sticky top-0 bg-white py-1">{teeHoleCount === 18 ? 'Front 9' : 'Holes 1-9'}</h5>
                  <div className="grid grid-cols-3 gap-2">
                    {teeHoles.slice(0, 9).map((hole, i) => (
                      <div key={i} className="bg-gray-50 rounded-lg p-3 space-y-2">
                        <div className="text-center font-semibold text-gray-700">Hole {i + 1}</div>
                        <div className="space-y-1">
                          <Label className="text-xs text-gray-500">Par</Label>
                          <Select
                            value={hole.par.toString()}
                            onValueChange={(v) => updateHole(i, 'par', parseInt(v))}
                          >
                            <SelectTrigger className="h-10">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="3">3</SelectItem>
                              <SelectItem value="4">4</SelectItem>
                              <SelectItem value="5">5</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-gray-500">SI</Label>
                          <Input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={2}
                            value={hole.strokeIndex || ''}
                            placeholder="-"
                            onChange={(e) => updateHole(i, 'strokeIndex', parseInt(e.target.value) || 0)}
                            className="h-10 text-center"
                            style={{ fontSize: '16px' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Back 9 (18-hole courses only) */}
                {teeHoleCount === 18 && (
                <div className="space-y-2">
                  <h5 className="text-sm font-medium text-gray-700 sticky top-0 bg-white py-1">Back 9</h5>
                  <div className="grid grid-cols-3 gap-2">
                    {teeHoles.slice(9, 18).map((hole, i) => (
                      <div key={i} className="bg-gray-50 rounded-lg p-3 space-y-2">
                        <div className="text-center font-semibold text-gray-700">Hole {i + 10}</div>
                        <div className="space-y-1">
                          <Label className="text-xs text-gray-500">Par</Label>
                          <Select
                            value={hole.par.toString()}
                            onValueChange={(v) => updateHole(i + 9, 'par', parseInt(v))}
                          >
                            <SelectTrigger className="h-10">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="3">3</SelectItem>
                              <SelectItem value="4">4</SelectItem>
                              <SelectItem value="5">5</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-gray-500">SI</Label>
                          <Input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={2}
                            value={hole.strokeIndex || ''}
                            placeholder="-"
                            onChange={(e) => updateHole(i + 9, 'strokeIndex', parseInt(e.target.value) || 0)}
                            className="h-10 text-center"
                            style={{ fontSize: '16px' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                )}
              </div>

              {/* Desktop: Horizontal table layout */}
              <div className="hidden md:block space-y-4">
                {/* Front 9 (all holes for a 9-hole course) */}
                <div className="space-y-2">
                  <h5 className="text-sm font-medium text-gray-700">{teeHoleCount === 18 ? 'Front 9' : 'Holes 1-9'}</h5>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-2 py-1 text-left">Hole</th>
                          {[1,2,3,4,5,6,7,8,9].map(n => (
                            <th key={n} className="px-2 py-1 text-center w-16">{n}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="px-2 py-1 font-medium">Par</td>
                          {teeHoles.slice(0, 9).map((hole, i) => (
                            <td key={i} className="px-1 py-1">
                              <Select
                                value={hole.par.toString()}
                                onValueChange={(v) => updateHole(i, 'par', parseInt(v))}
                              >
                                <SelectTrigger className="h-8 w-14">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="3">3</SelectItem>
                                  <SelectItem value="4">4</SelectItem>
                                  <SelectItem value="5">5</SelectItem>
                                </SelectContent>
                              </Select>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-2 py-1 font-medium">SI</td>
                          {teeHoles.slice(0, 9).map((hole, i) => (
                            <td key={i} className="px-1 py-1">
                              <Input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={2}
                                value={hole.strokeIndex || ''}
                                placeholder="-"
                                onChange={(e) => updateHole(i, 'strokeIndex', parseInt(e.target.value) || 0)}
                                className="h-8 w-14 text-center px-1"
                                style={{ fontSize: '16px' }}
                              />
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Back 9 (18-hole courses only) */}
                {teeHoleCount === 18 && (
                <div className="space-y-2">
                  <h5 className="text-sm font-medium text-gray-700">Back 9</h5>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-2 py-1 text-left">Hole</th>
                          {[10,11,12,13,14,15,16,17,18].map(n => (
                            <th key={n} className="px-2 py-1 text-center w-16">{n}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="px-2 py-1 font-medium">Par</td>
                          {teeHoles.slice(9, 18).map((hole, i) => (
                            <td key={i} className="px-1 py-1">
                              <Select
                                value={hole.par.toString()}
                                onValueChange={(v) => updateHole(i + 9, 'par', parseInt(v))}
                              >
                                <SelectTrigger className="h-8 w-14">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="3">3</SelectItem>
                                  <SelectItem value="4">4</SelectItem>
                                  <SelectItem value="5">5</SelectItem>
                                </SelectContent>
                              </Select>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-2 py-1 font-medium">SI</td>
                          {teeHoles.slice(9, 18).map((hole, i) => (
                            <td key={i} className="px-1 py-1">
                              <Input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={2}
                                value={hole.strokeIndex || ''}
                                placeholder="-"
                                onChange={(e) => updateHole(i + 9, 'strokeIndex', parseInt(e.target.value) || 0)}
                                className="h-8 w-14 text-center px-1"
                                style={{ fontSize: '16px' }}
                              />
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                )}
              </div>
            </div>
          </div>
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
              <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
                &times;
              </button>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTeeModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={saveTee}
              disabled={!teeName.trim() || savingTee}
              className="bg-green-600 hover:bg-green-700"
            >
              {savingTee && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTee ? 'Save Changes' : 'Add Tee'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {deletingItem?.type === 'course' ? 'the course' : 'the tee'} "{deletingItem?.name}"?
              {deletingItem?.type === 'course' && ' This will also delete all tees associated with this course.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={executeDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
