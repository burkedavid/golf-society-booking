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
    startMonth: '',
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
          startDate: formData.startMonth ? `${formData.startMonth}-01` : undefined,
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

  // Calculate suggested entry deadline (7 days before start month)
  const suggestEntryDeadline = () => {
    if (formData.startMonth) {
      const start = new Date(`${formData.startMonth}-01`)
      start.setDate(start.getDate() - 7)
      return start.toISOString().split('T')[0]
    }
    return ''
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/admin/competitions" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="sm:hidden w-8 h-8 rounded-full text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" className="hidden sm:flex text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Competitions
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-3xl font-bold text-white flex items-center">
                  <Trophy className="w-5 h-5 sm:w-8 sm:h-8 mr-1 sm:mr-3 text-yellow-400 flex-shrink-0" />
                  <span className="truncate">Create Competition</span>
                </h1>
                <p className="text-green-100 text-xs sm:text-base truncate">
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
          <CardHeader className="bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-t-lg p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-2xl flex items-center">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3 text-yellow-400" />
              Competition Details
            </CardTitle>
            <CardDescription className="text-green-100 text-sm sm:text-base">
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
                  <Label htmlFor="startMonth">Start Month *</Label>
                  <Input
                    id="startMonth"
                    type="month"
                    value={formData.startMonth}
                    onChange={(e) => setFormData(prev => ({ ...prev, startMonth: e.target.value }))}
                    required
                    style={{ fontSize: '16px' }}
                  />
                  <p className="text-xs text-gray-500">The month competition play begins.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                    style={{ fontSize: '16px' }}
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
                    required
                    className="flex-1"
                    style={{ fontSize: '16px' }}
                  />
                  {formData.startMonth && !formData.entryDeadline && (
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
                  Members can enter until this date.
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
                  className="bg-emerald-600 hover:bg-emerald-700"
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
