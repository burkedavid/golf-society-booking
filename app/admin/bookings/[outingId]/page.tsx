import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { AdminBookingPageClient } from '@/components/admin-booking-page-client'

export default async function AdminBookingsPage({ params }: { params: Promise<{ outingId: string }> }) {
  const { outingId } = await params
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  // Fetch outing with all bookings and user handicap cuts
  const now = new Date()
  const outing = await prisma.outing.findUnique({
    where: { id: outingId },
    include: {
      bookings: {
        include: {
          user: {
            include: {
              handicapCuts: {
                where: { expiresAt: { gt: now } },
                select: { amount: true }
              }
            }
          }
        },
        orderBy: {
          createdAt: 'asc'
        }
      },
      menu: true,
      courseSetup: {
        include: {
          tee: {
            include: {
              course: { select: { name: true } }
            }
          }
        }
      }
    }
  })

  if (!outing) {
    redirect('/admin/dashboard')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      <AdminBookingPageClient
        outing={{
          ...outing,
          date: outing.date.toISOString(),
          registrationDeadline: outing.registrationDeadline?.toISOString() || null,
          mealOrderingDeadline: outing.mealOrderingDeadline?.toISOString() || null,
          courseSetup: outing.courseSetup ? {
            courseName: outing.courseSetup.tee.course.name,
            teeName: outing.courseSetup.tee.name,
            par: outing.courseSetup.tee.par,
            courseRating: outing.courseSetup.tee.courseRating,
            slopeRating: outing.courseSetup.tee.slopeRating,
            holeCount: Array.isArray(outing.courseSetup.tee.holes) ? (outing.courseSetup.tee.holes as unknown[]).length : 18,
          } : null,
          bookings: outing.bookings.map(booking => ({
            ...booking,
            paymentReceivedAt: booking.paymentReceivedAt?.toISOString() || null,
            createdAt: booking.createdAt.toISOString(),
            updatedAt: booking.updatedAt.toISOString(),
            user: {
              ...booking.user,
              // Inter-society outings ignore cuts entirely
              handicapCut: outing.applyHandicapCuts
                ? booking.user.handicapCuts.reduce((sum: number, cut: { amount: number }) => sum + cut.amount, 0)
                : 0
            }
          }))
        }}
      />
    </div>
  )
} 