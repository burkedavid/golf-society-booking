'use client'

import { Label } from '@/components/ui/label'
import { Check } from 'lucide-react'

interface MenuItem {
  id?: string
  name: string
  description?: string
  dietary?: string[]
  allergens?: string[]
}

interface MealSelectionCardProps {
  label: string
  options: MenuItem[]
  value: string
  onChange: (value: string) => void
  required?: boolean
  name: string
}

export function MealSelectionCard({
  label,
  options,
  value,
  onChange,
  required = false,
  name
}: MealSelectionCardProps) {
  if (options.length === 0) return null

  return (
    <div className="space-y-3">
      <Label className="font-medium text-sm sm:text-base flex items-center">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </Label>
      <div className="space-y-2">
        {options.map((option, index) => {
          // Defensive: ensure we have a valid option object
          if (!option || typeof option !== 'object') {
            console.error('Invalid menu option:', option)
            return null
          }

          // Defensive: convert name to string and use as value
          const optionValue = String(option.name || '')
          const isSelected = value === optionValue

          // Defensive: ensure description and allergens are proper types
          const description = option.description && typeof option.description === 'string'
            ? option.description
            : ''
          const allergens = Array.isArray(option.allergens)
            ? option.allergens.filter(a => typeof a === 'string')
            : []

          return (
            <div key={index} className="relative">
              <input
                type="radio"
                id={`${name}-${index}`}
                name={name}
                value={optionValue}
                checked={isSelected}
                onChange={(e) => onChange(e.target.value)}
                required={required}
                className="peer sr-only"
                data-testid={`${name}-radio-${index}`}
              />
              <label
                htmlFor={`${name}-${index}`}
                data-testid={`${name}-option-${index}`}
                className={`
                  block rounded-lg border-2 p-4 sm:p-4 cursor-pointer transition-all active-press
                  ${isSelected
                    ? 'border-green-500 bg-green-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
                  }
                `}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <div className="flex-1">
                        <p className={`font-semibold text-base sm:text-base ${isSelected ? 'text-green-900' : 'text-gray-900'}`}>
                          {optionValue}
                        </p>
                        {description && (
                          <p className={`text-sm sm:text-base mt-1 leading-relaxed ${isSelected ? 'text-green-700' : 'text-gray-600'}`}>
                            {description}
                          </p>
                        )}
                        {allergens.length > 0 && (
                          <p className="text-sm text-orange-600 mt-2 font-medium">
                            ⚠️ Contains: {allergens.join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex-shrink-0 ml-3">
                    <div className={`
                      w-6 h-6 sm:w-6 sm:h-6 rounded-full border-2 flex items-center justify-center transition-all
                      ${isSelected
                        ? 'border-green-500 bg-green-500'
                        : 'border-gray-300'
                      }
                    `}>
                      {isSelected && <Check className="w-4 h-4 sm:w-4 sm:h-4 text-white" />}
                    </div>
                  </div>
                </div>
              </label>
            </div>
          )
        })}
      </div>
    </div>
  )
}
