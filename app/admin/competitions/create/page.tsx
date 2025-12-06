'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ArrowLeft, Trophy, Calendar, Users, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'

export default function CreateCompetitionPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    startDate: '',
    endDate: '',
    entryDeadline: '',
    maxEntries: ''
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const response = await fetch('/api/admin/competitions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description || undefined,
          startDate: formData.startDate,
          endDate: formData.endDate || undefined,
          entryDeadline: formData.entryDeadline,
          maxEntries: formData.maxEntries ? parseInt(formData.maxEntries) : undefined
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to create competition')
      }

      const { competition } = await response.json()

      toast({
        title: 'Competition created',
        description: `${formData.name} has been created successfully. Redirecting...`
      })

      // Use window.location for reliable redirect
      setTimeout(() => {
        window.location.href = `/admin/competitions/${competition.id}`
      }, 500)
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Calculate suggested entry deadline (7 days before start)
  const suggestEntryDeadline = () => {
    if (formData.startDate) {
      const start = new Date(formData.startDate)
      start.setDate(start.getDate() - 7)
      return start.toISOString().split('T')[0]
    }
    return ''
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-indigo-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-800 via-purple-700 to-indigo-800 shadow-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-4 sm:py-6 space-y-3 sm:space-y-0">
            <div className="flex items-center space-x-2 sm:space-x-4">
              <Link href="/admin/competitions">
                <Button variant="ghost" size="sm" className="text-white hover:bg-purple-700">
                  <ArrowLeft className="w-4 h-4 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">Back to Competitions</span>
                  <span className="sm:hidden">Back</span>
                </Button>
              </Link>
              <div>
                <h1 className="text-xl sm:text-3xl font-bold text-white flex items-center">
                  <Trophy className="w-5 h-5 sm:w-8 sm:h-8 mr-2 sm:mr-3 text-purple-200" />
                  Create Competition
                </h1>
                <p className="text-purple-100 text-sm sm:text-base">
                  Set up a new matchplay tournament
                </p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <Card className="shadow-xl border-0 bg-white/90 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-t-lg p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-2xl flex items-center">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
              Competition Details
            </CardTitle>
            <CardDescription className="text-purple-100 text-sm sm:text-base">
              Fill in the details for your new matchplay competition
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Name */}
              <div className="space-y-2">
                <Label htmlFor="name">Competition Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Spring Matchplay Championship 2025"
                  required
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional description of the competition..."
                  rows={3}
                />
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date *</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                    min={formData.startDate}
                  />
                </div>
              </div>

              {/* Entry Deadline */}
              <div className="space-y-2">
                <Label htmlFor="entryDeadline">Entry Deadline *</Label>
                <div className="flex gap-2">
                  <Input
                    id="entryDeadline"
                    type="date"
                    value={formData.entryDeadline}
                    onChange={(e) => setFormData(prev => ({ ...prev, entryDeadline: e.target.value }))}
                    max={formData.startDate}
                    required
                    className="flex-1"
                  />
                  {formData.startDate && !formData.entryDeadline && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setFormData(prev => ({ ...prev, entryDeadline: suggestEntryDeadline() }))}
                    >
                      Suggest
                    </Button>
                  )}
                </div>
                <p className="text-xs text-gray-500">
                  Members can enter until this date. Must be before start date.
                </p>
              </div>

              {/* Max Entries */}
              <div className="space-y-2">
                <Label htmlFor="maxEntries">Maximum Entries</Label>
                <Input
                  id="maxEntries"
                  type="number"
                  value={formData.maxEntries}
                  onChange={(e) => setFormData(prev => ({ ...prev, maxEntries: e.target.value }))}
                  placeholder="Leave blank for no limit"
                  min="2"
                  max="128"
                />
                <p className="text-xs text-gray-500">
                  Common sizes: 8, 16, 32, 64. Leave blank for no limit.
                </p>
              </div>

              {/* Submit */}
              <div className="flex justify-end gap-3 pt-4">
                <Link href="/admin/competitions">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Trophy className="w-4 h-4 mr-2" />
                      Create Competition
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
