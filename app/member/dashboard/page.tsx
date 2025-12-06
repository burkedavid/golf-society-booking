import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CalendarDays, MapPin, Clock, Users, PoundSterling, Gift, Trophy, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { UserMenu } from '@/components/user-menu'
import { formatDateUK } from '@/lib/utils'

export default async function MemberDashboard() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'member') {
    redirect('/auth/signin')
  }

  // Fetch available outings
  const availableOutings = await prisma.outing.findMany({
    where: {
      status: 'open',
      registrationDeadline: {
        gte: new Date()
      }
    },
    include: {
      _count: {
        select: {
          bookings: true
        }
      }
    },
    orderBy: {
      date: 'asc'
    }
  })

  // Fetch user's bookings
  const userBookings = await prisma.booking.findMany({
    where: {
      userId: session.user.id
    },
    include: {
      outing: true
    },
    orderBy: {
      createdAt: 'desc'
    }
  })

  // Fetch active competitions
  const activeCompetitions = await prisma.competition.findMany({
    where: {
      status: { in: ['open', 'draw_made', 'in_progress'] }
    },
    include: {
      _count: {
        select: {
          entries: { where: { withdrawn: false } }
        }
      },
      entries: {
        where: {
          userId: session.user.id,
          withdrawn: false
        },
        select: { id: true }
      },
      matches: {
        where: {
          OR: [
            { player1Id: session.user.id },
            { player2Id: session.user.id }
          ],
          winnerId: null
        },
        select: { id: true }
      }
    },
    orderBy: { startDate: 'asc' },
    take: 3
  })

  // Check if there are any competitions (including completed) to show the card
  const hasAnyCompetitions = await prisma.competition.count({
    where: {
      status: { in: ['open', 'draw_made', 'in_progress', 'completed'] }
    }
  }) > 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      
      {/* Mobile-Optimized Header */}
      <div className="bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-4 sm:py-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-2 sm:space-y-0">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">Member Dashboard</h1>
                <p className="text-green-100 text-sm sm:text-base">Welcome back, {session.user.name}</p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:text-right space-y-1 sm:space-y-0 sm:space-x-4">
                <div className="flex flex-col space-y-1">
                  <div className="text-xs sm:text-sm text-green-100">Member #{session.user.memberNumber}</div>
                  <div className="text-xs sm:text-sm text-green-100">Handicap: {session.user.handicap}</div>
                </div>
                <UserMenu />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Available Outings */}
        <Card className="mb-6 sm:mb-8">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg sm:text-xl">Available Outings</CardTitle>
            <CardDescription className="text-sm">
              Book your place at upcoming golf outings
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 sm:space-y-6">
              {availableOutings.map((outing: any) => {
                const bookedSpaces = outing._count.bookings
                const availableSpaces = outing.capacity - bookedSpaces
                const progressPercentage = (bookedSpaces / outing.capacity) * 100
                const daysUntilDeadline = Math.ceil(
                  (new Date(outing.registrationDeadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
                )

                // Christmas Dinner styling
                const isChristmasDinner = outing.eventType === 'christmas_dinner'
                const cardClasses = isChristmasDinner 
                  ? "border-2 border-red-200 rounded-lg p-4 sm:p-6 hover:shadow-md transition-shadow bg-gradient-to-br from-red-50 to-red-100" 
                  : "border rounded-lg p-4 sm:p-6 hover:shadow-md transition-shadow"

                return (
                  <div key={outing.id} className={cardClasses}>
                    {/* Mobile-First Layout */}
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          {isChristmasDinner && <Gift className="w-5 h-5 text-red-600" />}
                          <h3 className={`text-lg sm:text-xl font-semibold mb-0 ${isChristmasDinner ? 'text-red-800' : 'text-gray-900'}`}>
                            {outing.name}
                          </h3>
                        </div>
                        <p className={`text-sm sm:text-base mb-3 sm:mb-4 ${isChristmasDinner ? 'text-red-700' : 'text-gray-600'}`}>
                          {outing.description}
                        </p>
                        
                        {/* Mobile-Optimized Info Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 text-sm">
                          <div className={`flex items-center ${isChristmasDinner ? 'text-red-600' : 'text-gray-500'}`}>
                            <CalendarDays className="w-4 h-4 mr-2 flex-shrink-0" />
                            <span className="truncate">{formatDateUK(outing.date)}</span>
                          </div>
                          <div className={`flex items-center ${isChristmasDinner ? 'text-red-600' : 'text-gray-500'}`}>
                            <Clock className="w-4 h-4 mr-2 flex-shrink-0" />
                            <span>{outing.time}</span>
                          </div>
                          <div className={`flex items-start sm:col-span-2 lg:col-span-1 ${isChristmasDinner ? 'text-red-600' : 'text-gray-500'}`}>
                            <MapPin className="w-4 h-4 mr-2 flex-shrink-0 mt-0.5" />
                            <span className="break-words leading-snug">{outing.venue}</span>
                          </div>
                          <div className={`flex items-center ${isChristmasDinner ? 'text-red-600' : 'text-gray-500'}`}>
                            <PoundSterling className="w-4 h-4 mr-2 flex-shrink-0" />
                            <span>£{outing.memberPrice} member</span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Mobile-Optimized Action Section */}
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-3 sm:space-y-0">
                        <div className={`text-xs order-2 sm:order-1 ${isChristmasDinner ? 'text-red-600' : 'text-gray-500'}`}>
                          Guest: £{outing.guestPrice}
                        </div>
                        <Link href={`/book/${outing.id}`} className="order-1 sm:order-2">
                          <Button size="lg" className={`w-full sm:w-auto text-base py-3 px-6 ${
                            isChristmasDinner 
                              ? 'bg-red-600 hover:bg-red-700' 
                              : 'bg-green-600 hover:bg-green-700'
                          }`}>
                            Book Now
                          </Button>
                        </Link>
                      </div>

                      {/* Capacity and Deadline Info */}
                      <div className="border-t pt-4">
                        <div className="flex justify-between items-center mb-2">
                          <span className={`text-sm font-medium ${isChristmasDinner ? 'text-red-700' : 'text-gray-900'}`}>Capacity</span>
                          <span className={`text-sm ${isChristmasDinner ? 'text-red-600' : 'text-gray-600'}`}>{bookedSpaces}/{outing.capacity} booked</span>
                        </div>
                        <div className={`w-full rounded-full h-2 mb-3 ${isChristmasDinner ? 'bg-red-100' : 'bg-gray-200'}`}>
                          <div 
                            className={`h-2 rounded-full transition-all duration-300 ${isChristmasDinner ? 'bg-red-600' : 'bg-green-600'}`}
                            style={{ width: `${progressPercentage}%` }}
                          ></div>
                        </div>
                        <div className={`flex flex-col sm:flex-row sm:justify-between text-xs space-y-1 sm:space-y-0 ${isChristmasDinner ? 'text-red-600' : 'text-gray-500'}`}>
                          <span>{availableSpaces} spaces remaining</span>
                          <span>
                            Registration closes in {daysUntilDeadline} day{daysUntilDeadline !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
              
              {availableOutings.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <CalendarDays className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <p className="text-base sm:text-lg">No outings available for booking at the moment.</p>
                  <p className="text-sm">Check back soon for new events!</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Competitions Card */}
        {hasAnyCompetitions && (
          <Card className="mb-6 sm:mb-8 border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-indigo-50">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg sm:text-xl flex items-center text-purple-800">
                    <Trophy className="w-5 h-5 mr-2 text-purple-600" />
                    Matchplay Competitions
                  </CardTitle>
                  <CardDescription className="text-sm text-purple-600">
                    Enter matchplay tournaments and track your matches
                  </CardDescription>
                </div>
                <Link href="/matchplay">
                  <Button variant="outline" size="sm" className="border-purple-300 text-purple-700 hover:bg-purple-100">
                    View All
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {activeCompetitions.length > 0 ? (
                <div className="space-y-3">
                  {activeCompetitions.map((comp: any) => {
                    const isEntered = comp.entries.length > 0
                    const hasPendingMatch = comp.matches.length > 0

                    return (
                      <Link key={comp.id} href={`/matchplay/${comp.id}`}>
                        <div className="flex items-center justify-between p-3 rounded-lg bg-white border border-purple-100 hover:shadow-md transition-shadow cursor-pointer">
                          <div className="flex items-center space-x-3">
                            <div className="p-2 bg-purple-100 rounded-lg">
                              <Trophy className="w-4 h-4 text-purple-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-800">{comp.name}</p>
                              <p className="text-xs text-gray-500">
                                {comp._count.entries} entries • Starts {formatDateUK(comp.startDate)}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end space-y-1">
                            {isEntered ? (
                              <span className="text-xs px-2 py-1 rounded bg-green-100 text-green-700">Entered</span>
                            ) : comp.status === 'open' ? (
                              <span className="text-xs px-2 py-1 rounded bg-purple-100 text-purple-700">Open</span>
                            ) : (
                              <span className="text-xs px-2 py-1 rounded bg-blue-100 text-blue-700">In Progress</span>
                            )}
                            {hasPendingMatch && (
                              <span className="text-xs text-purple-600 font-medium">Match pending!</span>
                            )}
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-gray-500 text-sm mb-3">No active competitions at the moment.</p>
                  <Link href="/matchplay">
                    <Button variant="outline" size="sm" className="border-purple-300 text-purple-700 hover:bg-purple-100">
                      View Past Competitions
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Booking History - Mobile Optimized */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg sm:text-xl">Your Bookings</CardTitle>
            <CardDescription className="text-sm">
              View your booking history and payment status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {userBookings.map((booking: any) => (
                <div key={booking.id} className="border rounded-lg p-4 hover:shadow-sm transition-shadow">
                  <div className="space-y-3">
                    {/* Mobile-First Booking Header */}
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start space-y-2 sm:space-y-0">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-base">{booking.outing.name}</h4>
                        <p className="text-sm text-gray-600 break-words leading-snug">{booking.outing.venue}</p>
                        <p className="text-sm text-gray-500">
                          {formatDateUK(booking.outing.date)} at {booking.outing.time}
                        </p>
                      </div>
                      <div className="flex flex-row sm:flex-col sm:text-right justify-between sm:justify-start items-center sm:items-end space-x-2 sm:space-x-0">
                        <div className="text-lg font-semibold">£{booking.totalCost.toFixed(2)}</div>
                        <div className={`text-xs px-2 py-1 rounded whitespace-nowrap ${
                          booking.paymentStatus === 'paid' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {booking.paymentStatus === 'paid' ? 'Paid' : 'Payment Pending'}
                        </div>
                      </div>
                    </div>
                    
                    {/* Mobile-Optimized Status Info */}
                    <div className="pt-3 border-t text-sm text-gray-600 space-y-2">
                      <div className="flex justify-between items-center">
                        <span>Booking Status:</span>
                        <span className={`font-medium ${
                          booking.status === 'confirmed' ? 'text-green-600' : 'text-yellow-600'
                        }`}>
                          {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Guests:</span>
                        <span>{JSON.parse(booking.guests || '[]').length}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              
              {userBookings.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <p className="text-base">No bookings yet.</p>
                  <p className="text-sm">Book your first outing above!</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
} 