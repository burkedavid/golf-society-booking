'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Utensils, Plus, Trash2, Save, X, ChefHat } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface MenuItem {
  id?: string
  name: string
  description?: string
  dietary?: string[]
  allergens?: string[]
}

interface MenuManagementModalProps {
  outingId: string
  outingName: string
  currentMenu: {
    starterOptions: string
    mainCourseOptions: string
    dessertOptions: string
  } | null
}

export function MenuManagementModal({ outingId, outingName, currentMenu }: MenuManagementModalProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Parse current menu or initialize empty
  const parseMenuOptions = (jsonString: string): MenuItem[] => {
    try {
      return JSON.parse(jsonString || '[]')
    } catch {
      return []
    }
  }

  const [starters, setStarters] = useState<MenuItem[]>([])
  const [mainCourses, setMainCourses] = useState<MenuItem[]>([])
  const [desserts, setDesserts] = useState<MenuItem[]>([])

  // Load current menu when modal opens
  useEffect(() => {
    if (open && currentMenu) {
      setStarters(parseMenuOptions(currentMenu.starterOptions))
      setMainCourses(parseMenuOptions(currentMenu.mainCourseOptions))
      setDesserts(parseMenuOptions(currentMenu.dessertOptions))
    } else if (open && !currentMenu) {
      // Initialize with empty arrays if no menu exists
      setStarters([])
      setMainCourses([])
      setDesserts([])
    }
  }, [open, currentMenu])

  const addMenuItem = (category: 'starters' | 'mainCourses' | 'desserts') => {
    const newItem: MenuItem = {
      name: '',
      description: '',
      allergens: []
    }

    if (category === 'starters') {
      setStarters([...starters, newItem])
    } else if (category === 'mainCourses') {
      setMainCourses([...mainCourses, newItem])
    } else {
      setDesserts([...desserts, newItem])
    }
  }

  const removeMenuItem = (category: 'starters' | 'mainCourses' | 'desserts', index: number) => {
    if (category === 'starters') {
      setStarters(starters.filter((_, i) => i !== index))
    } else if (category === 'mainCourses') {
      setMainCourses(mainCourses.filter((_, i) => i !== index))
    } else {
      setDesserts(desserts.filter((_, i) => i !== index))
    }
  }

  const updateMenuItem = (
    category: 'starters' | 'mainCourses' | 'desserts',
    index: number,
    field: keyof MenuItem,
    value: string
  ) => {
    const updateArray = (items: MenuItem[]) => {
      const updated = [...items]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    }

    if (category === 'starters') {
      setStarters(updateArray(starters))
    } else if (category === 'mainCourses') {
      setMainCourses(updateArray(mainCourses))
    } else {
      setDesserts(updateArray(desserts))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Validate that main courses and desserts have at least one item
      if (mainCourses.length === 0 || mainCourses.some(item => !item.name.trim())) {
        alert('Please add at least one main course with a name')
        setLoading(false)
        return
      }

      if (desserts.length === 0 || desserts.some(item => !item.name.trim())) {
        alert('Please add at least one dessert with a name')
        setLoading(false)
        return
      }

      // Check starters if any exist
      if (starters.some(item => !item.name.trim())) {
        alert('All starter items must have a name')
        setLoading(false)
        return
      }

      const response = await fetch(`/api/admin/outings/${outingId}/menu`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          starterOptions: starters.filter(item => item.name.trim()),
          mainCourseOptions: mainCourses.filter(item => item.name.trim()),
          dessertOptions: desserts.filter(item => item.name.trim())
        }),
      })

      if (response.ok) {
        setOpen(false)
        router.refresh()
      } else {
        const error = await response.json()
        alert(`Update failed: ${error.message || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Error updating menu:', error)
      alert('An error occurred while updating the menu')
    } finally {
      setLoading(false)
    }
  }

  const renderMenuCategory = (
    title: string,
    items: MenuItem[],
    category: 'starters' | 'mainCourses' | 'desserts',
    color: string
  ) => (
    <Card className={`border-2 ${color}`}>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg flex items-center">
            <Utensils className="w-5 h-5 mr-2" />
            {title}
          </CardTitle>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => addMenuItem(category)}
            className="text-green-600 border-green-200 hover:bg-green-50"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 && (
          <p className="text-gray-500 italic text-sm text-center py-4">
            No items yet. Click "Add" to create one.
          </p>
        )}
        {items.map((item, index) => (
          <div key={index} className="border rounded-lg p-3 bg-white space-y-2">
            <div className="flex justify-between items-start">
              <div className="flex-1 space-y-2">
                <div>
                  <Label htmlFor={`${category}-name-${index}`} className="text-xs">
                    Dish Name *
                  </Label>
                  <Input
                    id={`${category}-name-${index}`}
                    value={item.name}
                    onChange={(e) => updateMenuItem(category, index, 'name', e.target.value)}
                    placeholder="e.g., Roast Beef, Chocolate Cake"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor={`${category}-description-${index}`} className="text-xs">
                    Description (optional)
                  </Label>
                  <Textarea
                    id={`${category}-description-${index}`}
                    value={item.description || ''}
                    onChange={(e) => updateMenuItem(category, index, 'description', e.target.value)}
                    placeholder="e.g., Served with Yorkshire pudding and seasonal vegetables"
                    className="mt-1"
                    rows={2}
                  />
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => removeMenuItem(category, index)}
                className="text-red-600 hover:bg-red-50 ml-2"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="bg-white/10 border-white/20 text-white hover:bg-white/20"
          data-testid="manage-menu-button"
        >
          <ChefHat className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline ml-2">Manage Menu</span>
          <span className="sm:hidden ml-1 text-xs">Menu</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <ChefHat className="w-5 h-5 mr-2 text-orange-600" />
            Manage Menu Options - {outingName}
          </DialogTitle>
          <DialogDescription>
            Add, edit, or remove menu items for this event. These options will be available for member and guest meal selections.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Starters */}
            {renderMenuCategory('Starters', starters, 'starters', 'border-orange-200')}

            {/* Main Courses */}
            {renderMenuCategory('Main Courses', mainCourses, 'mainCourses', 'border-green-200')}

            {/* Desserts */}
            {renderMenuCategory('Desserts', desserts, 'desserts', 'border-blue-200')}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between items-center pt-4 border-t">
            <p className="text-sm text-gray-600">
              * Main courses and desserts are required. Starters are optional.
            </p>
            <div className="flex space-x-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={loading}
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="bg-orange-600 hover:bg-orange-700 text-white"
              >
                <Save className="w-4 h-4 mr-2" />
                {loading ? 'Saving...' : 'Save Menu'}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
