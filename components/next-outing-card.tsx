'use client'

import Link from 'next/link'
import { CalendarDays, Clock, MapPin, Shirt, ChevronRight, CheckCircle } from 'lucide-react'
import { formatDateUK, formatGBP } from '@/lib/utils'

interface NextOutingCardProps {
  /** The member's upcoming bookings (any order). */
  bookings: any[]
  /** Switches the dashboard to the My Bookings tab. */
  onShowAllBookings: () => void
}

/**
 * "Your next outing" - the first thing a member sees on the dashboard when they have
 * a booking. Older members reported not finding their booking because it lived behind
 * the My Bookings tab; this puts the answer where they land, with one large button.
 */
export function NextOutingCard({ bookings, onShowAllBookings }: NextOutingCardProps) {
  if (bookings.length === 0) return null

  const next = [...bookings].sort(
    (a, b) => new Date(a.outing.date).getTime() - new Date(b.outing.date).getTime()
  )[0]
  const outing = next.outing
  const amount = next.costOverride ?? next.totalCost
  const others = bookings.length - 1

  const status =
    next.paymentStatus === 'paid'
      ? { label: 'Paid', classes: 'bg-green-100 text-green-800 border-green-200', icon: true }
      : next.paymentStatus === 'comp'
        ? { label: 'Complimentary', classes: 'bg-blue-100 text-blue-800 border-blue-200', icon: true }
        : amount > 0
          ? { label: `${formatGBP(amount)} to pay`, classes: 'bg-amber-100 text-amber-900 border-amber-200', icon: false }
          : null

  return (
    <section
      aria-labelledby="next-outing-heading"
      className="mb-4 sm:mb-6 rounded-xl border-2 border-green-200 bg-white shadow-md overflow-hidden"
      data-testid="next-outing-card"
    >
      <div className="bg-green-50 border-b border-green-200 px-4 py-2 flex items-center justify-between gap-2">
        <h2 id="next-outing-heading" className="text-sm font-semibold text-green-800">
          Your next outing
        </h2>
        {status && (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${status.classes}`}>
            {status.icon && <CheckCircle className="w-3.5 h-3.5" />}
            {status.label}
          </span>
        )}
      </div>

      <div className="p-4 space-y-3">
        <p className="text-lg font-bold text-gray-900 leading-snug break-words">{outing.name}</p>

        <ul className="space-y-2 text-base text-gray-800">
          <li className="flex items-center gap-2.5">
            <CalendarDays className="w-5 h-5 text-green-700 flex-shrink-0" />
            <span>{formatDateUK(outing.date)}</span>
          </li>
          <li className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-green-700 flex-shrink-0" />
            <span>{outing.time || 'Time to be confirmed'}</span>
          </li>
          {outing.venue && (
            <li className="flex items-start gap-2.5">
              <MapPin className="w-5 h-5 text-green-700 flex-shrink-0 mt-0.5" />
              <span className="break-words">{outing.venue}</span>
            </li>
          )}
          {outing.dressCode && (
            <li className="flex items-center gap-2.5">
              <Shirt className="w-5 h-5 text-green-700 flex-shrink-0" />
              <span>Dress code: <span className="font-semibold">{outing.dressCode}</span></span>
            </li>
          )}
        </ul>

        <Link
          href={`/manage-booking/${next.id}`}
          className="flex items-center justify-center gap-2 w-full min-h-[48px] rounded-lg bg-green-600 hover:bg-green-700 active:bg-green-800 text-white text-base font-semibold transition-colors"
          data-testid="next-outing-view-booking"
        >
          View my booking
          <ChevronRight className="w-5 h-5" />
        </Link>

        {others > 0 && (
          <button
            type="button"
            onClick={onShowAllBookings}
            className="w-full min-h-[44px] rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
            data-testid="next-outing-show-all"
          >
            See all {bookings.length} of my bookings
          </button>
        )}
      </div>
    </section>
  )
}
