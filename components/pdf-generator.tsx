'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FileText, Download, Loader2 } from 'lucide-react'
import { calculatePlayingHandicap } from '@/lib/stableford'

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
    handicap: number
    handicapCut: number
  }
  guests: string
  memberMeals: string
  guestMeals: string
  totalCost: number
  createdAt: Date
  memberHandicap?: number
  paymentStatus: string
}

interface CourseSetup {
  courseName: string
  teeName: string
  par: number
  courseRating: number | null
  slopeRating: number | null
  holeCount?: number
}

interface Outing {
  id: string
  name: string
  description?: string
  date: Date
  time?: string
  venue?: string
  capacity: number
  memberPrice: number | null
  guestPrice: number | null
  registrationDeadline: Date | null
  courseSetup?: CourseSetup | null
}

interface PDFGeneratorProps {
  outing: Outing
  bookings: Booking[]
}

export function PDFGenerator({ outing, bookings }: PDFGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false)

  const generatePDF = async () => {
    setIsGenerating(true)
    
    try {
      // Dynamic import to avoid SSR issues
      const jsPDF = (await import('jspdf')).default
      const autoTable = (await import('jspdf-autotable')).default

      const doc = new jsPDF()
      
      // Prevent empty bookings array
      if (bookings.length === 0) {
        alert('No bookings to generate PDF for')
        return
      }
      
      // Constants
      const PAGE_BREAK_THRESHOLD = 220
      const DIETARY_TEXT_MAX_LENGTH = 30
      
      // Set up fonts and colors
      const primaryColor: [number, number, number] = [34, 197, 94] // Green
      const secondaryColor: [number, number, number] = [59, 130, 246] // Blue
      const textColor: [number, number, number] = [31, 41, 55] // Gray-800
      const lightGray: [number, number, number] = [243, 244, 246] // Gray-100
      const pinkColor: [number, number, number] = [220, 38, 127] // Pink for emphasis
      
      let yPosition = 20

      // Header with logo space and title
      doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2])
      doc.rect(0, 0, 210, 35, 'F')
      
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(24)
      doc.setFont('helvetica', 'bold')
      doc.text('Irish Golf Society Scotland', 20, 20)
      
      doc.setFontSize(14)
      doc.setFont('helvetica', 'normal')
      doc.text('Outing Booking & Meal Summary Report', 20, 28)
      
      yPosition = 50

      // Outing Information Section
      doc.setTextColor(textColor[0], textColor[1], textColor[2])
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Outing Details', 20, yPosition)
      yPosition += 10

      // Outing details table
      const outingData = [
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
        ['Member Price', outing.memberPrice != null ? `£${outing.memberPrice.toFixed(2)}` : 'TBC'],
        ['Guest Price', outing.guestPrice != null ? `£${outing.guestPrice.toFixed(2)}` : 'TBC'],
        ['Registration Deadline', outing.registrationDeadline ? new Date(outing.registrationDeadline).toLocaleDateString('en-GB') : 'TBC']
      ]

      autoTable(doc, {
        startY: yPosition,
        head: [],
        body: outingData,
        theme: 'grid',
        styles: {
          fontSize: 10,
          cellPadding: 3,
        },
        columnStyles: {
          0: { fontStyle: 'bold', fillColor: lightGray },
          1: { cellWidth: 120 }
        },
        margin: { left: 20, right: 20 }
      })

      yPosition = (doc as any).lastAutoTable?.finalY + 20 || yPosition + 50

      // Calculate meal totals
      const mealTotals = {
        starter: {} as Record<string, number>,
        mainCourse: {} as Record<string, number>,
        dessert: {} as Record<string, number>
      }
      
      // Track special dietary requirements
      const specialRequests: string[] = []

      let totalPeople = 0

      bookings.forEach((booking) => {
        totalPeople += 1 // Member
        const guests = JSON.parse(booking.guests || '[]')
        totalPeople += guests.length

        // Count member meals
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
        // Collect special requests
        if (memberMeals.specialRequests?.trim()) {
          specialRequests.push(`${booking.user.name}: ${memberMeals.specialRequests}`)
        }

        // Count guest meals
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
          // Collect special requests for guests
          if (guestMeal.specialRequests?.trim()) {
            const guestName = guests[index]?.name || `Guest ${index + 1}`
            specialRequests.push(`${guestName} (Guest of ${booking.user.name}): ${guestMeal.specialRequests}`)
          }
        })
      })

      // Summary Statistics
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Booking Summary', 20, yPosition)
      yPosition += 10

      const summaryData = [
        ['Total Bookings', bookings.length.toString()],
        ['Total People', totalPeople.toString()],
        ['Available Spaces', (outing.capacity - totalPeople).toString()],
        ['Total Revenue', `£${bookings.reduce((sum, booking) => sum + booking.totalCost, 0).toFixed(2)}`]
      ]

      autoTable(doc, {
        startY: yPosition,
        head: [],
        body: summaryData,
        theme: 'grid',
        styles: {
          fontSize: 10,
          cellPadding: 3,
        },
        columnStyles: {
          0: { fontStyle: 'bold', fillColor: lightGray },
          1: { cellWidth: 120 }
        },
        margin: { left: 20, right: 20 }
      })

      yPosition = (doc as any).lastAutoTable?.finalY + 20 || yPosition + 50

      // NEW PAGE FOR MEAL SUMMARY
      doc.addPage()
      yPosition = 20

      // Meal Summary Section
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Meal Summary for Kitchen', 20, yPosition)
      yPosition += 15

      // Starter Summary
      if (Object.keys(mealTotals.starter).length > 0) {
        doc.setFontSize(14)
        doc.setFont('helvetica', 'bold')
        doc.text('Starter Orders', 20, yPosition)
        yPosition += 5

        const starterData = Object.entries(mealTotals.starter)
          .sort(([,a], [,b]) => (b as number) - (a as number))
          .map(([dish, count]) => [dish, count.toString()])

        autoTable(doc, {
          startY: yPosition,
          head: [['Starter', 'Quantity']],
          body: starterData,
          theme: 'striped',
          headStyles: {
            fillColor: pinkColor,
            textColor: [255, 255, 255],
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 10,
            cellPadding: 4,
          },
          columnStyles: {
            0: { cellWidth: 140 },
            1: { cellWidth: 30, halign: 'center', fontStyle: 'bold' }
          },
          margin: { left: 20, right: 20 }
        })

        yPosition = (doc as any).lastAutoTable?.finalY + 15 || yPosition + 30
      }

      // Main Course Summary
      if (Object.keys(mealTotals.mainCourse).length > 0) {
        doc.setFontSize(14)
        doc.setFont('helvetica', 'bold')
        doc.text('Main Course Orders', 20, yPosition)
        yPosition += 5

        const mainCourseData = Object.entries(mealTotals.mainCourse)
          .sort(([,a], [,b]) => (b as number) - (a as number))
          .map(([dish, count]) => [dish, count.toString()])

        autoTable(doc, {
          startY: yPosition,
          head: [['Dish', 'Quantity']],
          body: mainCourseData,
          theme: 'striped',
          headStyles: {
            fillColor: primaryColor,
            textColor: [255, 255, 255],
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 10,
            cellPadding: 4,
          },
          columnStyles: {
            0: { cellWidth: 140 },
            1: { cellWidth: 30, halign: 'center', fontStyle: 'bold' }
          },
          margin: { left: 20, right: 20 }
        })

        yPosition = (doc as any).lastAutoTable?.finalY + 15 || yPosition + 30
      }

      // Dessert Summary
      if (Object.keys(mealTotals.dessert).length > 0) {
        // Check if we need a new page
        if (yPosition > PAGE_BREAK_THRESHOLD) {
          doc.addPage()
          yPosition = 20
        }

        doc.setFontSize(14)
        doc.setFont('helvetica', 'bold')
        doc.text('Dessert Orders', 20, yPosition)
        yPosition += 5

        const dessertData = Object.entries(mealTotals.dessert)
          .sort(([,a], [,b]) => (b as number) - (a as number))
          .map(([dish, count]) => [dish, count.toString()])

        autoTable(doc, {
          startY: yPosition,
          head: [['Dessert', 'Quantity']],
          body: dessertData,
          theme: 'striped',
          headStyles: {
            fillColor: secondaryColor,
            textColor: [255, 255, 255],
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 10,
            cellPadding: 4,
          },
          columnStyles: {
            0: { cellWidth: 140 },
            1: { cellWidth: 30, halign: 'center', fontStyle: 'bold' }
          },
          margin: { left: 20, right: 20 }
        })

        yPosition = (doc as any).lastAutoTable?.finalY + 20 || yPosition + 40
      }

      // Special Dietary Requirements Section
      if (specialRequests.length > 0) {
        // Check if we need a new page
        if (yPosition > PAGE_BREAK_THRESHOLD - 20) {
          doc.addPage()
          yPosition = 20
        }

        doc.setFontSize(16)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(pinkColor[0], pinkColor[1], pinkColor[2])
        doc.text('** SPECIAL DIETARY REQUIREMENTS **', 20, yPosition)
        doc.setTextColor(textColor[0], textColor[1], textColor[2])
        yPosition += 10

        const requirementsData = specialRequests.map((req, index) => [(index + 1).toString(), req])

        autoTable(doc, {
          startY: yPosition,
          head: [['#', 'Dietary Requirements & Special Requests']],
          body: requirementsData,
          theme: 'striped',
          headStyles: {
            fillColor: pinkColor,
            textColor: [255, 255, 255],
            fontStyle: 'bold'
          },
          bodyStyles: {
            textColor: [153, 27, 27], // Dark red for importance
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 9,
            cellPadding: 4,
            lineWidth: 0.5,
            lineColor: pinkColor
          },
          columnStyles: {
            0: { cellWidth: 15, halign: 'center' },
            1: { cellWidth: 155 }
          },
          margin: { left: 20, right: 20 }
        })

        yPosition = (doc as any).lastAutoTable?.finalY + 20 || yPosition + 40
      }

      // New page for detailed bookings
      doc.addPage()
      yPosition = 20

      // Detailed Bookings Section
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Detailed Booking List', 20, yPosition)
      yPosition += 15

      // Create detailed booking data
      const bookingDetails: any[] = []
      
      bookings.forEach((booking, index) => {
        const guests = JSON.parse(booking.guests || '[]')
        const memberMeals = JSON.parse(booking.memberMeals || '{}')
        const guestMeals = JSON.parse(booking.guestMeals || '[]')

        // Member row
        const memberDietaryInfo = memberMeals.specialRequests?.trim() ?
          `** ${memberMeals.specialRequests.substring(0, DIETARY_TEXT_MAX_LENGTH)}${memberMeals.specialRequests.length > DIETARY_TEXT_MAX_LENGTH ? '...' : ''}` : 'None'

        // Determine payment status display - more robust checking
        let paymentDisplay = 'Unpaid'
        const status = String(booking.paymentStatus || 'pending').toLowerCase().trim()
        if (status === 'paid') {
          paymentDisplay = 'Paid'
        } else if (status === 'pending' || status === '' || !booking.paymentStatus) {
          paymentDisplay = 'Unpaid'
        } else {
          paymentDisplay = status.toUpperCase()
        }

        // Build handicap display for member
        const cutAdj = booking.user.handicap - booking.user.handicapCut
        let memberHcapStr = cutAdj.toFixed(1)
        if (booking.user.handicapCut > 0) {
          memberHcapStr += ` (-${booking.user.handicapCut} cut)`
        }

        // Calculate playing handicap if course configured
        const cs = outing.courseSetup
        let memberPH = ''
        if (cs) {
          const ph = calculatePlayingHandicap(cutAdj, cs.courseRating || cs.par, cs.slopeRating || 113, cs.par, cs.holeCount ?? 18)
          memberPH = ph.toString()
        }

        bookingDetails.push([
          (index + 1).toString(),
          booking.user.name,
          'Member',
          memberHcapStr,
          memberPH,
          memberMeals.starter || '-',
          memberMeals.mainCourse || 'N/A',
          memberMeals.dessert || 'N/A',
          memberDietaryInfo,
          paymentDisplay,
          `£${booking.totalCost.toFixed(2)}`
        ])

        // Guest rows
        guests.forEach((guest: Guest, guestIndex: number) => {
          const guestMeal = guestMeals[guestIndex] || {}
          const guestDietaryInfo = guestMeal.specialRequests?.trim() ?
            `** ${guestMeal.specialRequests.substring(0, DIETARY_TEXT_MAX_LENGTH)}${guestMeal.specialRequests.length > DIETARY_TEXT_MAX_LENGTH ? '...' : ''}` : 'None'

          const guestHcap = guest.handicap ? parseFloat(guest.handicap) : null
          let guestPH = ''
          if (cs && guestHcap !== null) {
            guestPH = calculatePlayingHandicap(guestHcap, cs.courseRating || cs.par, cs.slopeRating || 113, cs.par, cs.holeCount ?? 18).toString()
          }

          bookingDetails.push([
            '',
            guest.name,
            'Guest',
            guest.handicap?.toString() || 'N/A',
            guestPH,
            guestMeal.starter || '-',
            guestMeal.mainCourse || 'N/A',
            guestMeal.dessert || 'N/A',
            guestDietaryInfo,
            '-',
            '-'
          ])
        })
      })

      autoTable(doc, {
        startY: yPosition,
        head: [['#', 'Name', 'Type', 'Hcap', 'PH', 'Starter', 'Main', 'Dessert', 'Dietary Info', 'Paid?', 'Amount']],
        body: bookingDetails,
        theme: 'striped',
        headStyles: {
          fillColor: primaryColor,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7
        },
        styles: {
          fontSize: 6,
          cellPadding: 1,
        },
        columnStyles: {
          0: { cellWidth: 8, halign: 'center' },   // #
          1: { cellWidth: 28 },                     // Name
          2: { cellWidth: 14, halign: 'center' },   // Type
          3: { cellWidth: 18, halign: 'center' },   // Hcap
          4: { cellWidth: 10, halign: 'center' },   // PH
          5: { cellWidth: 22 },                     // Starter
          6: { cellWidth: 22 },                     // Main
          7: { cellWidth: 22 },                     // Dessert
          8: { cellWidth: 30 },                     // Dietary Info
          9: { cellWidth: 12, halign: 'center' },   // Paid?
          10: { cellWidth: 14, halign: 'right' }    // Amount
        },
        margin: { left: 5, right: 5 },
        didDrawPage: (data: any) => {
          // Add page numbers
          const pageCount = (doc as any).getNumberOfPages ? (doc as any).getNumberOfPages() : 1
          const pageSize = doc.internal.pageSize
          const pageHeight = pageSize.height || pageSize.getHeight()
          
          doc.setFontSize(10)
          doc.setTextColor(textColor[0], textColor[1], textColor[2])
          doc.text(
            `Page ${data.pageNumber} of ${pageCount}`,
            pageSize.width - 30,
            pageHeight - 10,
            { align: 'right' }
          )
          
          // Add generation timestamp
          doc.text(
            `Generated: ${new Date().toLocaleString('en-GB')}`,
            20,
            pageHeight - 10
          )
        }
      })

      // Save the PDF using Blob for better iOS compatibility
      const fileName = `${outing.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_booking_summary_${new Date().toISOString().split('T')[0]}.pdf`

      // Get PDF as Blob
      const blob = doc.output('blob')

      // Create object URL
      const url = URL.createObjectURL(blob)

      // Create and trigger download link
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.style.display = 'none'
      document.body.appendChild(link)

      // Add a small delay for iOS
      setTimeout(() => {
        link.click()

        // Clean up after download
        setTimeout(() => {
          document.body.removeChild(link)
          URL.revokeObjectURL(url)
        }, 100)
      }, 10)

    } catch (error) {
      console.error('Error generating PDF:', error)
      alert('Error generating PDF. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <Button
      onClick={generatePDF}
      disabled={isGenerating}
      className="bg-blue-600 hover:bg-blue-700 text-white"
      size="sm"
    >
      {isGenerating ? (
        <>
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          Generating...
        </>
      ) : (
        <>
          <FileText className="w-4 h-4 mr-2" />
          <span className="hidden sm:inline">Generate PDF Report</span>
          <span className="sm:hidden">PDF</span>
        </>
      )}
    </Button>
  )
} 