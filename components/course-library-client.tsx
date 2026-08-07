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
import { Plus, Edit, Trash2, MapPin, Flag, Loader2, AlertCircle, Info, Lock, Unlock, Activity } from 'lucide-react'
import Link from 'next/link'
import { TeeForm, TEE_COLOURS, type TeePayload } from '@/components/tee-form'
import { HoleSetup } from '@/lib/stableford'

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
  locked: boolean
  tees: Tee[]
  usageCount: number
}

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

  // Tee modal state (the form itself lives in the shared <TeeForm>)
  const [teeModalOpen, setTeeModalOpen] = useMobileDialog()
  const [editingTee, setEditingTee] = useState<Tee | null>(null)
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null)
  const [savingTee, setSavingTee] = useState(false)
  const [teeError, setTeeError] = useState<string | null>(null)
  const [togglingLockId, setTogglingLockId] = useState<string | null>(null)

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
    setTeeError(null)
    setTeeModalOpen(true)
  }

  const openEditTee = (courseId: string, tee: Tee) => {
    setEditingTee(tee)
    setSelectedCourseId(courseId)
    setTeeError(null)
    setTeeModalOpen(true)
  }

  const handleTeeSubmit = async (payload: TeePayload) => {
    if (!selectedCourseId) return
    setSavingTee(true)
    setTeeError(null)

    try {
      const url = editingTee
        ? `/api/admin/courses/${selectedCourseId}/tees/${editingTee.id}`
        : `/api/admin/courses/${selectedCourseId}/tees`

      const response = await fetch(url, {
        method: editingTee ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save tee')
      }

      setTeeModalOpen(false)
      fetchCourses()
    } catch (err: any) {
      setTeeError(err.message)
    } finally {
      setSavingTee(false)
    }
  }

  const toggleLock = async (course: Course) => {
    setTogglingLockId(course.id)
    try {
      const response = await fetch(`/api/admin/courses/${course.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locked: !course.locked }),
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to update lock')
      }
      fetchCourses()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setTogglingLockId(null)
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
      <div className="flex justify-between items-center gap-2">
        <div>
          <p className="text-gray-600">
            {courses.length} course{courses.length !== 1 ? 's' : ''} in library
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/courses/activity">
            <Button variant="outline" data-testid="course-activity-link">
              <Activity className="w-4 h-4 mr-2" />
              Activity
            </Button>
          </Link>
          <Button onClick={openAddCourse} className="bg-green-600 hover:bg-green-700">
            <Plus className="w-4 h-4 mr-2" />
            Add Course
          </Button>
        </div>
      </div>

      {/* Data freshness notice */}
      <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <p>
          Course ratings and stroke indexes may change. Always verify against the scorecard on the day.
          Members can add and correct courses too (every change is logged under Activity) — lock a
          course to make it admin-only.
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
                      <h3 className="font-semibold text-gray-900 text-sm sm:text-base flex items-center gap-1.5">
                        {course.name}
                        {course.locked && <Lock className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" data-testid={`locked-icon-${course.id}`} />}
                      </h3>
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
                  <div className="flex gap-2 flex-wrap">
                    <Button variant="outline" size="sm" onClick={() => openEditCourse(course)}>
                      <Edit className="w-4 h-4 mr-1" />
                      Edit Course
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleLock(course)}
                      disabled={togglingLockId === course.id}
                      className={course.locked ? 'text-amber-700 border-amber-300 hover:bg-amber-50' : ''}
                      title={course.locked
                        ? 'Locked - members cannot edit this course. Click to unlock.'
                        : 'Unlocked - members can add tees and fix mistakes. Click to lock.'}
                      data-testid={`lock-toggle-${course.id}`}
                    >
                      {togglingLockId === course.id ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : course.locked ? (
                        <Lock className="w-4 h-4 mr-1" />
                      ) : (
                        <Unlock className="w-4 h-4 mr-1" />
                      )}
                      {course.locked ? 'Locked' : 'Unlocked'}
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
          <TeeForm
            key={`${selectedCourseId}-${editingTee?.id ?? 'new'}`}
            initialTee={editingTee}
            copySources={!editingTee
              ? courses.find(c => c.id === selectedCourseId)?.tees.map(t => ({ id: t.id, name: t.name, holes: t.holes }))
              : undefined}
            saving={savingTee}
            externalError={teeError}
            onSubmit={handleTeeSubmit}
            onCancel={() => setTeeModalOpen(false)}
          />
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
