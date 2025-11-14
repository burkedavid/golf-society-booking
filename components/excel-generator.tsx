'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FileSpreadsheet, Download, Loader2 } from 'lucide-react'

interface Guest {
  name: string
  email?: string
  phone?: string
  handicap?: string
}

interface Booking {
  id: string
  user: {
    name: string
    email: string
    phone?: string
    memberNumber: string
  }
  guests: string
  memberMeals: string
  guestMeals: string
  totalCost: number
  createdAt: Date
  memberHandicap?: number
  paymentStatus: string
}

interface Outing {
  id: string
  name: string
  description?: string
  date: Date
  time?: string
  venue?: string
  capacity: number
  memberPrice: number
  guestPrice: number
  registrationDeadline: Date
}

interface ExcelGeneratorProps {
  outing: Outing
  bookings: Booking[]
}

export function ExcelGenerator({ outing, bookings }: ExcelGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false)

  const generateExcel = async () => {
    setIsGenerating(true)

    try {
      // Dynamic import to avoid SSR issues
      const XLSX = await import('xlsx')

      // Prevent empty bookings array
      if (bookings.length === 0) {
        alert('No bookings to generate Excel for')
        return
      }

      // Create a new workbook
      const workbook = XLSX.utils.book_new()

      // ============================================
      // Sheet 1: Outing Details
      // ============================================
      const outingData = [
        ['Irish Golf Society Scotland - Outing Details'],
        [],
        ['Event Name', outing.name],
        ['Date', new Date(outing.date).toLocaleDateString('en-GB', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })],
        ['Time', outing.time || 'TBC'],
        ['Venue', outing.venue || 'TBC'],
        ['Capacity', `${outing.capacity} players`],
        ['Member Price', `£${outing.memberPrice.toFixed(2)}`],
        ['Guest Price', `£${outing.guestPrice.toFixed(2)}`],
        ['Registration Deadline', new Date(outing.registrationDeadline).toLocaleDateString('en-GB')],
        [],
        ['Booking Summary'],
        ['Total Bookings', bookings.length],
        ['Total People', bookings.reduce((sum, booking) => {
          const guests = JSON.parse(booking.guests || '[]')
          return sum + 1 + guests.length
        }, 0)],
        ['Available Spaces', outing.capacity - bookings.reduce((sum, booking) => {
          const guests = JSON.parse(booking.guests || '[]')
          return sum + 1 + guests.length
        }, 0)],
        ['Total Revenue', `£${bookings.reduce((sum, booking) => sum + booking.totalCost, 0).toFixed(2)}`]
      ]

      const outingSheet = XLSX.utils.aoa_to_sheet(outingData)

      // Set column widths for outing sheet
      outingSheet['!cols'] = [
        { wch: 25 },
        { wch: 50 }
      ]

      XLSX.utils.book_append_sheet(workbook, outingSheet, 'Outing Details')

      // ============================================
      // Sheet 2: Meal Summary for Kitchen
      // ============================================
      const mealTotals = {
        starter: {} as Record<string, number>,
        mainCourse: {} as Record<string, number>,
        dessert: {} as Record<string, number>
      }

      const specialRequests: string[] = []

      bookings.forEach((booking) => {
        const memberMeals = JSON.parse(booking.memberMeals || '{}')
        if (memberMeals.starter) {
          mealTotals.starter[memberMeals.starter] = (mealTotals.starter[memberMeals.starter] || 0) + 1
        }
        if (memberMeals.mainCourse) {
          mealTotals.mainCourse[memberMeals.mainCourse] = (mealTotals.mainCourse[memberMeals.mainCourse] || 0) + 1
        }
        if (memberMeals.dessert) {
          mealTotals.dessert[memberMeals.dessert] = (mealTotals.dessert[memberMeals.dessert] || 0) + 1
        }
        if (memberMeals.specialRequests?.trim()) {
          specialRequests.push(`${booking.user.name}: ${memberMeals.specialRequests}`)
        }

        const guests = JSON.parse(booking.guests || '[]')
        const guestMeals = JSON.parse(booking.guestMeals || '[]')
        guestMeals.forEach((guestMeal: any, index: number) => {
          if (guestMeal.starter) {
            mealTotals.starter[guestMeal.starter] = (mealTotals.starter[guestMeal.starter] || 0) + 1
          }
          if (guestMeal.mainCourse) {
            mealTotals.mainCourse[guestMeal.mainCourse] = (mealTotals.mainCourse[guestMeal.mainCourse] || 0) + 1
          }
          if (guestMeal.dessert) {
            mealTotals.dessert[guestMeal.dessert] = (mealTotals.dessert[guestMeal.dessert] || 0) + 1
          }
          if (guestMeal.specialRequests?.trim()) {
            const guestName = guests[index]?.name || `Guest ${index + 1}`
            specialRequests.push(`${guestName} (Guest of ${booking.user.name}): ${guestMeal.specialRequests}`)
          }
        })
      })

      const mealSummaryData: any[] = [
        ['Meal Summary for Kitchen'],
        []
      ]

      // Starters
      if (Object.keys(mealTotals.starter).length > 0) {
        mealSummaryData.push(['Starter Orders'])
        mealSummaryData.push(['Starter', 'Quantity'])
        Object.entries(mealTotals.starter)
          .sort(([,a], [,b]) => (b as number) - (a as number))
          .forEach(([dish, count]) => {
            mealSummaryData.push([dish, count])
          })
        mealSummaryData.push([])
      }

      // Main Courses
      if (Object.keys(mealTotals.mainCourse).length > 0) {
        mealSummaryData.push(['Main Course Orders'])
        mealSummaryData.push(['Dish', 'Quantity'])
        Object.entries(mealTotals.mainCourse)
          .sort(([,a], [,b]) => (b as number) - (a as number))
          .forEach(([dish, count]) => {
            mealSummaryData.push([dish, count])
          })
        mealSummaryData.push([])
      }

      // Desserts
      if (Object.keys(mealTotals.dessert).length > 0) {
        mealSummaryData.push(['Dessert Orders'])
        mealSummaryData.push(['Dessert', 'Quantity'])
        Object.entries(mealTotals.dessert)
          .sort(([,a], [,b]) => (b as number) - (a as number))
          .forEach(([dish, count]) => {
            mealSummaryData.push([dish, count])
          })
        mealSummaryData.push([])
      }

      // Special Dietary Requirements
      if (specialRequests.length > 0) {
        mealSummaryData.push(['** SPECIAL DIETARY REQUIREMENTS **'])
        mealSummaryData.push(['#', 'Dietary Requirements & Special Requests'])
        specialRequests.forEach((req, index) => {
          mealSummaryData.push([index + 1, req])
        })
      }

      const mealSummarySheet = XLSX.utils.aoa_to_sheet(mealSummaryData)

      // Set column widths for meal summary sheet
      mealSummarySheet['!cols'] = [
        { wch: 40 },
        { wch: 60 }
      ]

      XLSX.utils.book_append_sheet(workbook, mealSummarySheet, 'Meal Summary')

      // ============================================
      // Sheet 3: Detailed Booking List
      // ============================================
      const bookingDetailsData: any[] = [
        ['Detailed Booking List'],
        [],
        ['#', 'Name', 'Type', 'Hcap', 'Starter', 'Main', 'Dessert', 'Dietary Info', 'Paid?', 'Amount']
      ]

      bookings.forEach((booking, index) => {
        const guests = JSON.parse(booking.guests || '[]')
        const memberMeals = JSON.parse(booking.memberMeals || '{}')
        const guestMeals = JSON.parse(booking.guestMeals || '[]')

        // Determine payment status display
        let paymentDisplay = 'Unpaid'
        const status = String(booking.paymentStatus || 'pending').toLowerCase().trim()
        if (status === 'paid') {
          paymentDisplay = 'Paid'
        } else if (status === 'pending' || status === '' || !booking.paymentStatus) {
          paymentDisplay = 'Unpaid'
        } else {
          paymentDisplay = status.toUpperCase()
        }

        // Member row
        bookingDetailsData.push([
          index + 1,
          booking.user.name,
          'Member',
          booking.memberHandicap?.toString() || 'N/A',
          memberMeals.starter || '-',
          memberMeals.mainCourse || 'N/A',
          memberMeals.dessert || 'N/A',
          memberMeals.specialRequests?.trim() || 'None',
          paymentDisplay,
          `£${booking.totalCost.toFixed(2)}`
        ])

        // Guest rows
        guests.forEach((guest: Guest, guestIndex: number) => {
          const guestMeal = guestMeals[guestIndex] || {}
          bookingDetailsData.push([
            '',
            guest.name,
            'Guest',
            guest.handicap?.toString() || 'N/A',
            guestMeal.starter || '-',
            guestMeal.mainCourse || 'N/A',
            guestMeal.dessert || 'N/A',
            guestMeal.specialRequests?.trim() || 'None',
            '-',
            '-'
          ])
        })
      })

      const bookingDetailsSheet = XLSX.utils.aoa_to_sheet(bookingDetailsData)

      // Set column widths for booking details sheet
      bookingDetailsSheet['!cols'] = [
        { wch: 5 },   // #
        { wch: 25 },  // Name
        { wch: 10 },  // Type
        { wch: 8 },   // Hcap
        { wch: 20 },  // Starter
        { wch: 20 },  // Main
        { wch: 20 },  // Dessert
        { wch: 40 },  // Dietary Info
        { wch: 10 },  // Paid?
        { wch: 12 }   // Amount
      ]

      XLSX.utils.book_append_sheet(workbook, bookingDetailsSheet, 'Booking Details')

      // Save the Excel file - use Blob approach for iOS compatibility
      const fileName = `${outing.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_booking_summary_${new Date().toISOString().split('T')[0]}.xlsx`

      // Write workbook to binary array
      const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })

      // Create Blob and download link
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })

      // Check if we're on iOS
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)

      if (isIOS) {
        // iOS Safari: Open in new tab, then user can save from there
        const url = URL.createObjectURL(blob)
        const newWindow = window.open(url, '_blank')
        if (newWindow) {
          // Give user instructions
          setTimeout(() => {
            alert('Your Excel file has opened in a new tab. Tap the download icon (down arrow) at the top right to save it to your Files app.')
          }, 500)
        } else {
          alert('Please enable pop-ups for this site to download Excel files on iOS.')
        }
        setTimeout(() => URL.revokeObjectURL(url), 10000)
      } else {
        // Desktop/Android: Direct download
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = fileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
      }

    } catch (error) {
      console.error('Error generating Excel:', error)
      alert('Error generating Excel file. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <Button
      onClick={generateExcel}
      disabled={isGenerating}
      className="bg-green-600 hover:bg-green-700 text-white"
      size="sm"
    >
      {isGenerating ? (
        <>
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          Generating...
        </>
      ) : (
        <>
          <FileSpreadsheet className="w-4 h-4 mr-2" />
          <span className="hidden sm:inline">Export to Excel</span>
          <span className="sm:hidden">Excel</span>
        </>
      )}
    </Button>
  )
}
