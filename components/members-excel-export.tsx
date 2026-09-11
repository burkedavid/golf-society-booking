'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FileSpreadsheet, Loader2 } from 'lucide-react'

export function MembersExcelExport() {
  const [isGenerating, setIsGenerating] = useState(false)

  const generateExcel = async () => {
    setIsGenerating(true)

    try {
      // Fetch all members from API
      const response = await fetch('/api/admin/members/export')
      if (!response.ok) throw new Error('Failed to fetch members')
      const { members } = await response.json()

      if (!members || members.length === 0) {
        alert('No members to export')
        return
      }

      // Dynamic import to avoid SSR issues
      const XLSX = await import('xlsx')
      const workbook = XLSX.utils.book_new()

      // ============================================
      // Sheet 1: Member Directory
      // ============================================
      const directoryData: any[][] = [
        ['Irish Golf Society Scotland - Member Directory'],
        [`Exported: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`],
        [`Total Members: ${members.length}`],
        [],
        ['Name', 'Email', 'Member No.', 'Handicap', 'HC Cut', 'Effective HC', 'Phone', 'Role', 'Membership', 'Joined', 'Subscription', 'Year', 'Bookings']
      ]

      members.forEach((m: any) => {
        const effectiveHc = m.handicapCut > 0
          ? Math.max(0, m.handicap - m.handicapCut)
          : m.handicap

        directoryData.push([
          m.name,
          m.email,
          m.memberNumber,
          m.handicap,
          m.handicapCut > 0 ? m.handicapCut : '',
          effectiveHc,
          m.phone,
          m.role === 'admin' ? 'Admin' : 'Member',
          m.membershipType === 'full' ? 'Full' : m.membershipType === 'associate' ? 'Associate' : m.membershipType,
          new Date(m.joinedDate).toLocaleDateString('en-GB'),
          m.subscriptionPaid ? 'Paid' : 'Unpaid',
          m.subscriptionYear,
          m.totalBookings,
        ])
      })

      const directorySheet = XLSX.utils.aoa_to_sheet(directoryData)
      directorySheet['!cols'] = [
        { wch: 25 },  // Name
        { wch: 30 },  // Email
        { wch: 12 },  // Member No.
        { wch: 10 },  // Handicap
        { wch: 8 },   // HC Cut
        { wch: 12 },  // Effective HC
        { wch: 16 },  // Phone
        { wch: 8 },   // Role
        { wch: 12 },  // Membership
        { wch: 12 },  // Joined
        { wch: 12 },  // Subscription
        { wch: 6 },   // Year
        { wch: 10 },  // Bookings
      ]
      XLSX.utils.book_append_sheet(workbook, directorySheet, 'Members')

      // ============================================
      // Sheet 2: Subscription Summary
      // ============================================
      const paid = members.filter((m: any) => m.subscriptionPaid)
      const unpaid = members.filter((m: any) => !m.subscriptionPaid)

      const subData: any[][] = [
        ['Subscription Summary'],
        [],
        ['Total Members', members.length],
        ['Paid', paid.length],
        ['Unpaid', unpaid.length],
        [],
        ['Unpaid Members'],
        ['Name', 'Email', 'Member No.', 'Phone'],
      ]

      unpaid.forEach((m: any) => {
        subData.push([m.name, m.email, m.memberNumber, m.phone])
      })

      const subSheet = XLSX.utils.aoa_to_sheet(subData)
      subSheet['!cols'] = [
        { wch: 25 },
        { wch: 30 },
        { wch: 12 },
        { wch: 16 },
      ]
      XLSX.utils.book_append_sheet(workbook, subSheet, 'Subscriptions')

      // ============================================
      // Sheet 3: Handicap List
      // ============================================
      const handicapData: any[][] = [
        ['Handicap List (sorted by handicap)'],
        [],
        ['Name', 'Handicap', 'HC Cut', 'Effective HC'],
      ]

      const sorted = [...members].sort((a: any, b: any) => a.handicap - b.handicap)
      sorted.forEach((m: any) => {
        const effectiveHc = m.handicapCut > 0
          ? Math.max(0, m.handicap - m.handicapCut)
          : m.handicap
        handicapData.push([
          m.name,
          m.handicap,
          m.handicapCut > 0 ? m.handicapCut : '',
          effectiveHc,
        ])
      })

      const hcapSheet = XLSX.utils.aoa_to_sheet(handicapData)
      hcapSheet['!cols'] = [
        { wch: 25 },
        { wch: 10 },
        { wch: 8 },
        { wch: 12 },
      ]
      XLSX.utils.book_append_sheet(workbook, hcapSheet, 'Handicaps')

      // Save — base64 data URL for iOS compatibility
      const fileName = `igss_members_${new Date().toISOString().split('T')[0]}.xlsx`
      const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' })

      const link = document.createElement('a')
      link.href = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${wbout}`
      link.download = fileName
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()

      setTimeout(() => {
        document.body.removeChild(link)
      }, 100)

    } catch (error) {
      console.error('Error generating members Excel:', error)
      alert('Error generating Excel file. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <Button
      onClick={generateExcel}
      disabled={isGenerating}
      variant="outline"
      size="sm"
      className="h-9 text-xs sm:text-sm xl:text-white xl:border-white/30 xl:bg-white/10 xl:hover:bg-white/20"
    >
      {isGenerating ? (
        <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5 animate-spin" />
      ) : (
        <FileSpreadsheet className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
      )}
      {isGenerating ? 'Exporting...' : 'Export'}
    </Button>
  )
}
