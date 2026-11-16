'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import {
  HelpCircle,
  Home,
  Star,
  UserCog,
  Plus,
  Users,
  Calendar,
  Trophy,
  Utensils,
  CreditCard,
  Settings,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  Clock,
  MapPin,
  Mail,
  Phone,
  Camera,
  Lock,
  BarChart3,
  GitBranch,
  Award,
  FileText,
  Download,
  Smartphone,
  ClipboardCheck,
  TrendingDown,
  RotateCcw,
  Activity,
  Megaphone,
  Eye,
  UsersRound,
  Pencil,
  Swords
} from 'lucide-react'

interface HelpSection {
  id: string
  title: string
  icon: React.ReactNode
  description: string
  content: React.ReactNode
}

export function AdminHelpClient() {
  const router = useRouter()
  const [expandedSection, setExpandedSection] = useState<string | null>('getting-started')

  const toggleSection = (sectionId: string) => {
    setExpandedSection(expandedSection === sectionId ? null : sectionId)
  }

  const helpSections: HelpSection[] = [
    {
      id: 'getting-started',
      title: 'Getting Started',
      icon: <BookOpen className="w-5 h-5" />,
      description: 'Overview of the system and quick start guide',
      content: (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
            <h4 className="font-semibold text-emerald-800 mb-2">Welcome to the Golf Society Booking System</h4>
            <p className="text-sm text-emerald-700">
              This system manages your golf society's events, bookings, matchplay competitions, and member subscriptions.
              As an admin, you have full control over all aspects of the system.
            </p>
          </div>

          <h4 className="font-semibold">Quick Navigation</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Dashboard</strong> - View upcoming events, statistics, and quick actions.
                Every stat tile has a hover tooltip explaining what it counts. Tap <strong>Owed</strong> for
                a per-outing breakdown of unpaid booking money (downloadable as a PDF report), and{' '}
                <strong>Subs Paid</strong> for the paid/unpaid lists - unpaid members with a golf-outing
                booking or Captain&apos;s Pick interest in the current subscription year (1 Jan – 31 Dec,
                past events included) are flagged first, since lapsed members often return mid-season.
                Captain&apos;s Pick cards also show a collapsible <strong>who&apos;s interested</strong> list.</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Admin ↔ Member switching</strong> - the <strong>Member</strong> button (admin header)
                and <strong>Admin</strong> button (member dashboard) swap sides, and the app remembers: opening
                it later returns you to whichever side you last used</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Members</strong> - Manage member profiles, subscriptions, and passwords</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Competitions</strong> - Set up and manage matchplay tournaments</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Courses</strong> - Manage courses, tees, and stroke indexes</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Create Outing</strong> - Add new golf outings, AGMs, Christmas dinners, or Captain&apos;s Pick events</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Menu Options</strong> - Manage reusable menu items for events</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Settings</strong> - System configuration and admin account settings</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'outings',
      title: 'Managing Outings & Events',
      icon: <Calendar className="w-5 h-5" />,
      description: 'Create and manage golf outings, AGMs, Christmas dinners, and Captain\'s Pick events',
      content: (
        <div className="space-y-4">
          <h4 className="font-semibold">Event Types</h4>
          <div className="grid gap-3">
            <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
              <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Trophy className="w-4 h-4 text-white" />
              </div>
              <div>
                <strong className="text-green-800">Golf Outing</strong>
                <p className="text-sm text-green-700">Standard golf events with scoring, prizes, and optional meal ordering. Up to 5 guests per member.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
              <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Utensils className="w-4 h-4 text-white" />
              </div>
              <div>
                <strong className="text-red-800">Christmas Dinner</strong>
                <p className="text-sm text-red-700">Festive events with full meal ordering (starters, mains, desserts). Up to 5 guests per member.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Users className="w-4 h-4 text-white" />
              </div>
              <div>
                <strong className="text-blue-800">AGM</strong>
                <p className="text-sm text-blue-700">Members-only meetings. No guests allowed. Simple meal selection if enabled.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
              <div className="w-8 h-8 bg-amber-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Star className="w-4 h-4 text-white" />
              </div>
              <div>
                <strong className="text-amber-800">Captain&apos;s Pick</strong>
                <p className="text-sm text-amber-700">Members register interest, then the captain picks the team. Picked members are emailed and complete their booking; everyone else joins a reserve list. Members only, full golf features (scores, handicaps, groups). See the dedicated Captain&apos;s Pick section below.</p>
              </div>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Creating an Outing</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Click <strong>Create Outing</strong> from the dashboard or header</li>
            <li>Select the event type (Golf Outing, Christmas Dinner, AGM, or Captain&apos;s Pick)</li>
            <li>Fill in event details: name, date, time, venue, description</li>
            <li>Set pricing for members and guests (if applicable)</li>
            <li>Configure capacity and registration deadline</li>
            <li>Enable meal ordering if required and set meal deadline</li>
            <li>Save as <strong>Draft</strong> to edit later, or set to <strong>Open</strong> for immediate bookings</li>
          </ol>

          <h4 className="font-semibold mt-6">Event Status Workflow</h4>
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <span className="px-2 py-1 bg-gray-200 rounded">Draft</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-green-200 text-green-800 rounded">Open</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-amber-200 text-amber-800 rounded">Closed</span>
            <span className="text-gray-500 mx-2">or</span>
            <span className="px-2 py-1 bg-red-200 text-red-800 rounded">Cancelled</span>
          </div>
          <p className="text-sm text-gray-600">
            <strong>Draft</strong>: Not visible to members. <strong>Open</strong>: Members can book. <strong>Closed</strong>: No new bookings.
          </p>

          <h4 className="font-semibold mt-6">Managing Bookings</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Click on an event from the dashboard to view all bookings</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Use <strong>Create Booking</strong> to book on behalf of a member</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Edit bookings to change guest details or meal selections</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Use <strong>Edit Meals</strong> to quickly update meal choices without editing the full booking</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Export booking lists to PDF or Excel for catering and administration</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'captains-pick',
      title: "Captain's Pick Events",
      icon: <Star className="w-5 h-5" />,
      description: 'Interest registration, team selection, announcements, and reserves',
      content: (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <h4 className="font-semibold text-amber-800 mb-2">How Captain&apos;s Pick Works</h4>
            <p className="text-sm text-amber-700">
              Instead of first-come-first-served booking, members <strong>register interest</strong> by a deadline,
              the captain <strong>picks the team</strong>, and picked members are emailed to complete their booking
              and payment. Everyone else goes on an ordered <strong>reserve list</strong>.
            </p>
          </div>

          <h4 className="font-semibold">The Lifecycle</h4>
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <span className="px-2 py-1 bg-amber-200 text-amber-800 rounded">Interest Open</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-orange-200 text-orange-800 rounded">Picking</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-blue-200 text-blue-800 rounded">Team Announced</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-green-200 text-green-800 rounded">Booking &amp; Payment</span>
          </div>
          <ul className="space-y-2 text-sm mt-2">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-amber-600" />
              <span><strong>Interest Open</strong> - While the event is Open and before the Interest Deadline, members register/withdraw interest from their dashboard. Interest is unlimited (not capped by capacity). Everyone can see <strong>who&apos;s interested</strong> (like Who&apos;s Going); after the announcement this switches to the picked team. Reserves are never shown to members. Use <strong>Remind</strong> to email members who haven&apos;t registered interest yet - it includes the deadline and who&apos;s in so far.</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-amber-600" />
              <span><strong>Picking</strong> - After the deadline the list is locked. You can pick earlier, but announcing before the deadline locks interest for everyone (you&apos;ll see a warning).</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-amber-600" />
              <span><strong>Team Announced</strong> - Happens automatically when you send the announcement emails. Booking opens for picked members only.</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Setting Up</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Create an outing with event type <strong>Captain&apos;s Pick</strong></li>
            <li><strong>Capacity = team size</strong> - this is how many players you&apos;ll pick</li>
            <li>The <strong>Interest Deadline</strong> replaces the registration deadline - it only gates interest, not booking</li>
            <li>The <strong>member price can be left TBC</strong> while gathering interest - but it must be set (via Edit Outing) before you can announce the team, since picked members are asked to book and pay</li>
            <li>Guests are always off (members only); meal ordering works as normal if enabled</li>
            <li>Set status to <strong>Open</strong> - members can now register interest</li>
            <li>Optionally use <strong>Announce</strong> (the regular event announcement) to email all members that interest is open</li>
          </ol>

          <h4 className="font-semibold mt-6">Picking &amp; Announcing the Team</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Open the event&apos;s booking page - you land on the <strong>Team tab</strong></li>
            <li>Tap <strong>Pick</strong> on interested members (the panel shows &quot;X / capacity picked&quot;)</li>
            <li>Order the remaining members with the up/down arrows - this is the reserve order</li>
            <li>Tap <strong>Announce Team</strong> - preview counts, optionally add a message from the captain, send a test email first if you like</li>
            <li>Picked members get a <strong>&quot;You&apos;re in - complete your booking&quot;</strong> email; everyone else gets a reserve-list email (their position is never revealed)</li>
          </ol>

          <h4 className="font-semibold mt-6">After the Announcement</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>The Team tab shows each picked member&apos;s status: <strong>Emailed / Booked / Paid</strong> - the <strong>Remind</strong> button now targets picked members who haven&apos;t booked yet</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Drop-out (not booked)</strong>: Unpick them, then <strong>Promote</strong> a reserve - the promoted member is emailed automatically</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Drop-out (already booked)</strong>: Delete their booking on the Bookings tab first, then unpick and promote</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Reserve can no longer play</strong>: Remove them with the ✕ button so the promotion order stays accurate</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Emails are sent <strong>once per member</strong> - re-announcing after changes only emails people who haven&apos;t been notified yet</span>
            </li>
          </ul>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-blue-800 mb-2">Good to Know</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Captain&apos;s Pick events are full golf events - Scores, Groups, course setup, and handicaps all work as on a Golf Outing</li>
              <li>• Payment references use the <strong>CP</strong> event code (e.g. MURP-CP-0915-042)</li>
              <li>• Only picked members can book - the system rejects anyone else, even via direct link</li>
              <li>• You can add a member to the interested list yourself with <strong>Add Member</strong> (e.g. if they phoned the Secretary)</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'meals',
      title: 'Menu & Meal Management',
      icon: <Utensils className="w-5 h-5" />,
      description: 'Configure menus and manage meal selections',
      content: (
        <div className="space-y-4">
          <h4 className="font-semibold">Menu Options (Reusable Items)</h4>
          <p className="text-sm text-gray-600">
            Access <strong>Menu Options</strong> from the user menu to manage your library of meal items.
            These can be reused across multiple events.
          </p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Starters</strong> - Soups, salads, and appetizers (optional for events)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Main Courses</strong> - Primary meal options</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Desserts</strong> - Sweet course options</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Setting Up Event Menus</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>When creating or editing an event, enable <strong>Meal Ordering</strong></li>
            <li>Click <strong>Manage Menu</strong> on the booking management page</li>
            <li>Select items from your menu options library or create custom items</li>
            <li>Add descriptions and allergen information for each item</li>
            <li>Set a meal ordering deadline (optional)</li>
          </ol>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-amber-800 mb-2">Allergen Information</h4>
            <p className="text-sm text-amber-700">
              Always include allergen information for menu items. Members will see warnings displayed
              next to items containing allergens (e.g., nuts, gluten, dairy).
            </p>
          </div>

          <h4 className="font-semibold mt-6">Editing Meal Selections</h4>
          <p className="text-sm text-gray-600">
            On the booking management page, each booking card has an <strong>Edit Meals</strong> button.
            This allows quick updates to meal choices without opening the full booking editor.
          </p>
        </div>
      )
    },
    {
      id: 'scores',
      title: 'Scores & Leaderboards',
      icon: <BarChart3 className="w-5 h-5" />,
      description: 'Record scores and manage prizes for golf outings',
      content: (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-700">
              The <strong>Scores</strong> tab appears on golf outing booking pages on or after the event date.
            </p>
          </div>

          <h4 className="font-semibold">Two Ways to Record Scores</h4>

          <div className="grid gap-3 mt-2">
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <h5 className="font-semibold text-green-800 text-sm mb-1">Option 1: Quick Entry (Total Only)</h5>
              <p className="text-sm text-green-700">Type the total Stableford points directly into the <strong>Pts</strong> field next to each player. Use this when you just need to record a final score quickly.</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <h5 className="font-semibold text-blue-800 text-sm mb-1">Option 2: Full Card Entry</h5>
              <p className="text-sm text-blue-700">Tap the <strong>Card</strong> button to enter every hole score (9 or 18 depending on the course). Points, total, and countback are calculated automatically. Use this when you have the physical scorecard and want full hole-by-hole data.</p>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Score Entry Workflow</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Go to the outing&apos;s booking management page</li>
            <li>Click the <strong>Scores</strong> tab (visible on/after event date)</li>
            <li>Use <strong>A-Z</strong> to sort players alphabetically, <strong>Missing</strong> to filter players without scores</li>
            <li>For each player, either type total points OR tap <strong>Card</strong> to enter the full scorecard</li>
            <li>Mark players who didn&apos;t play as <strong>DNS</strong></li>
            <li>Click <strong>Save All</strong> to save quick-entry changes</li>
          </ol>

          <h4 className="font-semibold mt-6">Full Card Entry</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Tap quick score buttons (par-1 to par+4) for fast entry, or type any score in the <strong>+</strong> field</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Tap <strong>✕</strong> to mark a hole as picked up (blob = 0 points)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Switch between <strong>Front 9</strong> and <strong>Back 9</strong> tabs</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Running total updates as you enter each hole</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>You can view and edit cards already submitted by members</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Leaderboard</h4>
          <p className="text-sm text-gray-600">
            The leaderboard calculates positions from total points. Ties are resolved by: prize assignments first (admin&apos;s decision is final), then countback (Back 9 → Back 6 → Back 3 → Last Hole). Countback is auto-calculated when full cards are entered.
          </p>

          <h4 className="font-semibold mt-6">Finalizing Scores</h4>
          <p className="text-sm text-gray-600 mb-2">
            When the event is complete and all scores are in, toggle <strong>Finalize Scores</strong>:
          </p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Unsubmitted cards with scores are <strong>auto-submitted</strong></span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>All scores with points are <strong>auto-verified</strong></span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Players with no score are marked as <strong>DNS</strong></span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Pending scorecards are <strong>removed</strong> from all members&apos; My Golf</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Leaderboard shows <strong>Final</strong> badge</span>
            </li>
          </ul>
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 mt-2">
            <p className="text-sm text-green-700">
              <strong>Reversible:</strong> Toggle Finalize off to unlock scores for corrections, then re-finalize when done.
            </p>
          </div>

          <h4 className="font-semibold mt-6">Prize Assignment</h4>
          <div className="grid gap-2 text-sm">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-yellow-500" />
              <span><strong>1st, 2nd, 3rd</strong> &mdash; auto-suggested from leaderboard. Admin can override for players who only have a total score (no countback).</span>
            </div>
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-500" />
              <span><strong>Best Guest</strong> &mdash; shows all guests including those without a scorecard in the app. Admin can assign best guest to any guest.</span>
            </div>
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-500" />
              <span><strong>Longest Drive</strong> &mdash; manual selection from all players</span>
            </div>
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-purple-500" />
              <span><strong>Nearest Pin</strong> &mdash; manual selection from all players</span>
            </div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
            <p className="text-sm text-blue-700">
              <strong>Prize overrides:</strong> When admin assigns a prize (e.g. 3rd place), that player moves to the correct position on the leaderboard &mdash; even if they only have a total score and no countback data. Admin&apos;s decision from physical scorecards is final.
            </p>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Toggle <strong>Guests Eligible for Podium</strong> to allow guests to win 1st/2nd/3rd places.
          </p>

          <h4 className="font-semibold mt-6">Winner's Handicap Cuts</h4>
          <p className="text-sm text-gray-600 mb-2">
            After assigning prizes, you can apply society handicap cuts to winners:
          </p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Scroll to the <strong>Winner's Handicap Cut</strong> section below prizes</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>The 1st place winner is auto-detected from prize assignments</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Select cut amount (+1 to +3 strokes) based on committee rules</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Click <strong>Apply Cut</strong> - each cut lasts 1 year from date applied</span>
            </li>
          </ul>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-3">
            <p className="text-sm text-amber-700">
              <strong>Note:</strong> Guests cannot receive handicap cuts. Each cut expires automatically
              1 year after it was applied - no manual clearing needed.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'handicap-explained',
      title: 'HI, CH & PH Explained',
      icon: <Trophy className="w-5 h-5" />,
      description: 'How Handicap Index, Course Handicap and Playing Handicap work under WHS',
      content: (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-semibold text-blue-800 mb-2">Three Layers of Handicap (WHS 2024)</h4>
            <p className="text-sm text-blue-700">
              Since the World Handicap System came in (with updates from April 2024), there are three layers
              to understand. Each booking card in the app shows all three so members always know where they stand.
            </p>
          </div>

          <div className="grid gap-3 mt-4">
            <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <div className="w-10 h-10 bg-gray-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">HI</span>
              </div>
              <div>
                <strong className="text-gray-800">Handicap Index</strong>
                <p className="text-sm text-gray-600 mt-1">
                  Your &ldquo;portable&rdquo; number that travels with you to any course.
                  This is the official handicap from Golf Ireland (or your national body).
                  It doesn&apos;t change based on which course you play.
                </p>
                <p className="text-xs text-gray-500 mt-1">Example: HI 16.1</p>
              </div>
            </div>

            <div className="flex items-center justify-center">
              <ChevronDown className="w-5 h-5 text-gray-400" />
            </div>

            <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="w-10 h-10 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">CH</span>
              </div>
              <div>
                <strong className="text-green-800">Course Handicap</strong>
                <p className="text-sm text-green-700 mt-1">
                  Adjusts your index for the <strong>specific course and tees</strong> you&apos;re playing.
                  A harder course (higher slope) gives you more strokes. An easier course gives fewer.
                </p>
                <p className="text-xs text-green-600 mt-1">
                  Formula: HI &times; (Slope &divide; 113) + (Course Rating &minus; Par)
                </p>
                <p className="text-xs text-green-600">
                  Example: 16.1 &times; (113 &divide; 113) + (69.3 &minus; 72) = 13
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center">
              <ChevronDown className="w-5 h-5 text-gray-400" />
            </div>

            <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">PH</span>
              </div>
              <div>
                <strong className="text-blue-800">Playing Handicap</strong>
                <p className="text-sm text-blue-700 mt-1">
                  What you <strong>actually play off</strong> in a competition, after applying the handicap allowance.
                  Different formats use different allowances:
                </p>
                <ul className="mt-2 space-y-1 text-sm text-blue-700">
                  <li>&bull; <strong>Singles Stableford/Strokeplay</strong>: 95% of CH (default)</li>
                  <li>&bull; <strong>Singles Match Play</strong>: 100% of CH</li>
                  <li>&bull; <strong>Four-Ball Stableford</strong>: 85% of CH</li>
                  <li>&bull; <strong>Four-Ball Match Play</strong>: 90% of CH</li>
                </ul>
                <p className="text-xs text-blue-600 mt-2">
                  Example (95% Singles Stableford): CH 13 &times; 0.95 = 12.35 &rarr; PH <strong>12</strong>
                </p>
              </div>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-emerald-800 mb-2">What Our App Shows</h4>
            <p className="text-sm text-emerald-700">
              On each booking card, members see all three values: <strong>HI</strong> (their index),{' '}
              <strong>CH</strong> (adjusted for the course), and <strong>PH</strong> (what they play off).
              For society outings we use <strong>100% allowance</strong> (social golf), so CH and PH will
              be the same number. In formal club competitions with a 95% allowance, PH would be slightly lower.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-amber-800 mb-2">April 2024 Change</h4>
            <p className="text-sm text-amber-700">
              Before April 2024, Course Handicap was just HI &times; (Slope &divide; 113) &mdash; without
              the (Course Rating &minus; Par) adjustment. The 2024 update added this so that 36 Stableford
              points always represents playing to handicap, regardless of which tees you play from. This
              means mixed-tee competitions no longer need manual adjustments.
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-gray-800 mb-2">Golf Ireland Flexibility (from April 2025)</h4>
            <p className="text-sm text-gray-600">
              Golf Ireland now allows clubs to adjust the singles allowance between 85% and 100%
              (default remains 95%). Four-ball allowances can be set between 75% and 90%.
              Each club&apos;s competition committee decides their policy.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'handicap-cuts',
      title: "Winner's Handicap Cuts",
      icon: <TrendingDown className="w-5 h-5" />,
      description: 'Apply society handicap reductions for competition winners',
      content: (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Trophy className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-amber-800">What are Handicap Cuts?</h4>
                <p className="text-sm text-amber-700 mt-1">
                  Society handicap cuts reduce a member's playing handicap for society events only.
                  They don't affect official WHS handicaps. Winners play off a lower handicap as recognition
                  of their success and to keep competitions fair.
                </p>
              </div>
            </div>
          </div>

          <h4 className="font-semibold">How Cuts Work</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Automatic</strong> - When booking or entering scores, playing handicap is calculated from the cut-adjusted handicap</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Additive</strong> - Multiple wins accumulate (e.g., win twice = 2 shot cut total)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>1-Year Expiry</strong> - Each cut expires exactly 1 year from when it was applied</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Independent Expiry</strong> - Multiple cuts can have different expiry dates</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Members Only</strong> - Guests cannot receive handicap cuts</span>
            </li>
          </ul>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-blue-800 mb-2">Example: Playing Handicap Calculation</h4>
            <p className="text-sm text-blue-700">
              A member with handicap 18 and a 2-shot cut plays at a course with slope 125, course rating 73, par 72:
            </p>
            <ul className="mt-2 space-y-1 text-sm text-blue-700">
              <li>• Official handicap: 18</li>
              <li>• Cut-adjusted handicap: 16 (18 - 2)</li>
              <li>• Playing handicap: 19 using WHS formula:</li>
              <li className="ml-4 text-xs">16 × (125/113) + (73-72) = 17.7 + 1 = 18.7 → 19</li>
            </ul>
            <p className="text-sm text-blue-700 mt-2">
              The cut is applied <strong>before</strong> the course adjustment, ensuring winners play off their reduced handicap.
            </p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-emerald-800 mb-2">Example: Multiple Cuts with Different Expiries</h4>
            <p className="text-sm text-emerald-700">
              A member wins the Spring Open (1 shot cut, applied 15 Mar 2026) and Summer Trophy (1 shot cut, applied 20 Jul 2026):
            </p>
            <ul className="mt-2 space-y-1 text-sm text-emerald-700">
              <li>• Spring Open cut: expires 15 Mar 2027</li>
              <li>• Summer Trophy cut: expires 20 Jul 2027</li>
              <li>• From Jul 2026 to Mar 2027: plays with 2-shot cut</li>
              <li>• From Mar 2027 to Jul 2027: plays with 1-shot cut (Spring expired)</li>
              <li>• After Jul 2027: no cuts remain</li>
            </ul>
          </div>

          <h4 className="font-semibold mt-6">Applying Cuts from Scores Tab</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Record scores and assign prizes as normal</li>
            <li>Scroll to <strong>Winner's Handicap Cut</strong> section below prizes</li>
            <li>The 1st place winner is auto-detected (if they're a member)</li>
            <li>Select cut amount: +1, +2, or +3 strokes</li>
            <li>Click <strong>Apply Cut</strong> - cut will expire in 1 year</li>
          </ol>

          <h4 className="font-semibold mt-6">Managing Cuts</h4>
          <p className="text-sm text-gray-600 mb-2">
            Admin can manage cuts via the Members page or API:
          </p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>View all active cuts for a member with their expiry dates</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Delete individual cuts if applied in error</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Expired cuts are automatically excluded from calculations</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Finding Members with Cuts</h4>
          <div className="grid gap-2 text-sm">
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span>Look for the amber trophy badge (e.g., "↓2") next to handicaps on the Members page</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span>Badge shows total active cuts - individual cut details visible in member profile</span>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Member Experience</h4>
          <p className="text-sm text-gray-600 mb-2">
            Members can see their cuts and expiry dates on their profile page:
          </p>
          <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-lg p-3">
            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-amber-100 rounded-lg flex-shrink-0">
                <Trophy className="w-4 h-4 text-amber-600" />
              </div>
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-amber-800">Active Handicap Cuts</p>
                <div className="flex items-center gap-2">
                  <span className="bg-red-100 text-red-800 px-1.5 py-0.5 rounded text-xs font-medium">-1</span>
                  <span className="text-amber-700">Won Spring Open</span>
                  <span className="text-xs text-gray-500">exp 15 Mar 27</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="bg-red-100 text-red-800 px-1.5 py-0.5 rounded text-xs font-medium">-1</span>
                  <span className="text-amber-700">Won Summer Trophy</span>
                  <span className="text-xs text-gray-500">exp 20 Jul 27</span>
                </div>
                <p className="text-amber-600 text-xs mt-1">Playing handicap: 16.0 (Official: 18.0)</p>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mt-4">
            <p className="text-sm text-gray-600">
              <strong>Note:</strong> Year-end subscription resets do NOT affect handicap cuts.
              Each cut manages its own 1-year expiry independently.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'member-scorecard',
      title: 'Member Scorecard Entry',
      icon: <Smartphone className="w-5 h-5" />,
      description: 'Allow members to enter their own scores via mobile',
      content: (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
            <h4 className="font-semibold text-emerald-800 mb-2">Mobile-First Score Entry</h4>
            <p className="text-sm text-emerald-700">
              Members can enter their own Stableford scores hole-by-hole on their phone during or after the round.
              Scores are calculated automatically and submitted for admin verification.
            </p>
          </div>

          <h4 className="font-semibold">Enabling Member Score Entry</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Go to the outing's booking management page</li>
            <li>Click the <strong>Scores</strong> tab</li>
            <li>Toggle <strong>Allow Member Score Entry</strong> to On</li>
            <li>Optionally set a deadline for score submissions</li>
            <li>Ensure a <strong>Course Setup</strong> is configured with tee information and stroke indexes</li>
          </ol>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-amber-800 mb-2">Course Setup Required</h4>
            <p className="text-sm text-amber-700">
              Member scorecard entry requires a course setup with tee details (par, slope rating) and stroke indexes
              for every hole (9 or 18). This is used to calculate Stableford points automatically.
            </p>
          </div>

          <h4 className="font-semibold mt-6">Mobile Entry Features</h4>
          <p className="text-sm text-gray-600 mb-2">The scorecard entry screen is optimised for mobile use:</p>
          <div className="grid gap-2 text-sm">
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span><strong>Front 9 / Back 9 Tabs</strong> - Switch between nines to reduce scrolling</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span><strong>Quick Score Buttons</strong> - Tap common scores (par-1 to par+4) for fast entry</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span><strong>Auto-advance</strong> - Automatically moves to next hole after entry</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span><strong>Auto-save</strong> - Saves automatically after completing each nine</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span><strong>Sticky Total</strong> - Running points total always visible at top</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-emerald-600" />
              <span><strong>Numeric Keyboard</strong> - Shows number pad on mobile devices</span>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Guest Score Entry</h4>
          <p className="text-sm text-gray-600">
            Members can also enter scores for their guests. Each guest appears as a separate scorecard
            with a blue header to distinguish from the member's own card.
          </p>

          <h4 className="font-semibold mt-6">Admin Verification</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Member-entered scores appear with a <strong>Submitted</strong> badge</li>
            <li>Click <strong>View</strong> to see the hole-by-hole scorecard breakdown</li>
            <li>Click <strong>Card</strong> to edit any hole scores if needed</li>
            <li>Click <strong>Approve</strong> to verify the scorecard</li>
            <li>Click <strong>Return</strong> (amber badge) to send the card back to the member for re-entry</li>
            <li>Or use <strong>Finalize Scores</strong> to batch-approve all submitted cards at once</li>
          </ol>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-blue-800 mb-2">Automatic Calculations</h4>
            <p className="text-sm text-blue-700">
              The system automatically calculates playing handicap (using WHS formula), strokes received per hole,
              Stableford points, and all countback values (Back 9, Back 6, Back 3, Last Hole) from the hole-by-hole scores.
            </p>
          </div>

          <h4 className="font-semibold mt-6">What Members See</h4>
          <p className="text-sm text-gray-600 mb-2">
            Members access their golf data from <strong>My Golf</strong> in the bottom navigation. Here&apos;s what they experience:
          </p>

          <div className="space-y-3">
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <h5 className="font-semibold text-emerald-800 text-sm mb-1">Pending Scorecards</h5>
              <p className="text-xs text-emerald-700">Outings where scores need to be entered. Shows deadline, score progress, and submit button. Disappears when admin finalizes scores or deadline passes.</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <h5 className="font-semibold text-blue-800 text-sm mb-1">Performance History</h5>
              <p className="text-xs text-blue-700">A stats strip showing rounds played, average points, best score, and wins. Below that, achievement badges (wins, runner-ups, longest drives, nearest pins). Score history cards show each outing with points and position (top 3 only — no embarrassing positions for others).</p>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
              <h5 className="font-semibold text-purple-800 text-sm mb-1">Scorecard &amp; Leaderboard Links</h5>
              <p className="text-xs text-purple-700">Each past outing has a &ldquo;Card&rdquo; button to view their hole-by-hole scorecard with golf notation (circles for birdies, boxes for bogeys), and a &ldquo;Board&rdquo; button to view the full leaderboard for that event.</p>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <h5 className="font-semibold text-amber-800 text-sm mb-1">Offline Score Entry</h5>
              <p className="text-xs text-amber-700">Members can enter scores on the course even with poor signal. Scores save to the device automatically and sync to the leaderboard when connection returns. A wifi icon shows connection status. No data is lost.</p>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
              <h5 className="font-semibold text-gray-800 text-sm mb-1">Who&apos;s Going</h5>
              <p className="text-xs text-gray-700">When booking an outing or viewing their booking on the dashboard, members see a &ldquo;Who&apos;s Going&rdquo; collapsible section showing the names of all other members booked on the event.</p>
            </div>
          </div>

          <h4 className="font-semibold mt-6">After Finalization</h4>
          <p className="text-sm text-gray-600">
            Once admin finalizes scores, members see:
          </p>
          <ul className="space-y-2 text-sm mt-2">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Pending scorecards disappear from My Golf</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Leaderboard shows &ldquo;Final&rdquo; badge with champion celebration card</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Score history updates with final positions and prizes</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Scores can no longer be edited by members</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'scoring-groups',
      title: 'Group Scoring & Live Leaderboard',
      icon: <Eye className="w-5 h-5" />,
      description: 'Members score for themselves and guests, with a live leaderboard during events',
      content: (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
            <h4 className="font-semibold text-emerald-800 mb-2">Scoring Hub</h4>
            <p className="text-sm text-emerald-700">
              When member scorecard entry is enabled, each member sees a <strong>Scoring Hub</strong> that shows their own scorecard
              plus separate scorecards for each of their guests. This lets one person enter scores for their entire group.
            </p>
          </div>

          <h4 className="font-semibold">How the Scoring Hub Works</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Members tap <strong>Enter Scores</strong> on their dashboard for an active outing</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>The hub shows a card for the member and one for each guest they booked</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Each card shows status: <strong>Not Started</strong>, <strong>In Progress</strong>, or <strong>Submitted</strong></span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Tap a card to open the full hole-by-hole scorecard for that player</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Guest scorecards have a blue header to distinguish from the member's own card</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Live Leaderboard</h4>
          <p className="text-sm text-gray-600 mb-2">
            Members can view a live leaderboard during an outing that updates as scores are submitted.
          </p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Enable</strong> - Toggle <strong>Show Live Leaderboard</strong> in the outing's Scores tab settings</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Auto-refresh</strong> - The leaderboard polls for updates every 30 seconds</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Real-time stats</strong> - Shows total scorecards submitted, holes completed, and average points</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Positions</strong> - Automatic ranking with tie handling using countback data</span>
            </li>
          </ul>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-blue-800 mb-2">Member Access</h4>
            <p className="text-sm text-blue-700">
              Members see the leaderboard on their dashboard (top 3 members, no guests) and a full
              leaderboard from the scoring hub with Members and Best Guest tabs.
            </p>
          </div>

          <h4 className="font-semibold mt-6">Leaderboard Features</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Members / Best Guest tabs</strong> &mdash; separate leaderboards for members and guests</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Hole-by-hole breakdown</strong> &mdash; tap a player to see their scorecard with standard golf notation (circles for birdies, boxes for bogeys)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Notable scores ticker</strong> &mdash; scrolling banner shows birdies, eagles, and aces as they come in</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Prize badges</strong> &mdash; after admin assigns prizes, winners show 1st/2nd/3rd badges and the leaderboard re-sorts accordingly</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Tie handling</strong> &mdash; all tied players are shown (none disappear). Prize assignments break ties on the leaderboard</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'four-balls',
      title: '4-Ball Playing Groups',
      icon: <UsersRound className="w-5 h-5" />,
      description: 'Generate and manage 4-ball groups for golf outings',
      content: (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-700">
              Automatically generate balanced 4-ball playing groups for golf outings, with options to rearrange
              and print group sheets and scorecard labels.
            </p>
          </div>

          <h4 className="font-semibold">Generating Groups</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Go to the outing's booking management page</li>
            <li>Click the <strong>4-Balls</strong> tab</li>
            <li>Adjust the <strong>Mix &plusmn;</strong> value to control how much handicap shuffling is applied (0 = strict handicap order, 4 = default, 10+ = very mixed)</li>
            <li>Click <strong>Generate Groups</strong> to auto-create balanced groups</li>
            <li>The algorithm groups similar handicaps together, keeps guests with their host member, and prefers 3-balls over 2-balls</li>
          </ol>

          <h4 className="font-semibold mt-6">Rearranging Groups</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Tap to Swap</strong> - Tap a player to select them, then tap another player to swap their positions</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Move Groups</strong> - Use the up/down arrows on each group card to reorder groups (tee times stay in position)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Save</strong> - Click Save to lock in your arrangement</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Regenerate</strong> - Click Re-generate to create new random groups (uses current Mix setting)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Clear</strong> - Remove all saved groups and start fresh</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Printing</h4>
          <div className="grid gap-2 text-sm">
            <div className="flex items-start gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
              <FileText className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-red-800">4-Ball Groups PDF</strong>
                <p className="text-sm text-red-700">Printable sheet showing all groups with player names, handicaps, and tee times.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-lg border border-purple-200">
              <FileText className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-purple-800">Scorecard Labels PDF</strong>
                <p className="text-sm text-purple-700">Print-ready labels to stick on physical scorecards with player names, handicaps, and playing handicap.</p>
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-500">
            On a phone, every PDF button opens the native share sheet with the file attached — send it
            straight to WhatsApp, email, or AirDrop. On a computer it downloads as normal. This applies
            to all PDFs: four-ball groups, scorecard labels, meal orders, booking summaries and the
            money-owed report.
          </p>
        </div>
      )
    },
    {
      id: 'courses',
      title: 'Course Management',
      icon: <MapPin className="w-5 h-5" />,
      description: 'Set up courses, tees, and stroke indexes for scoring',
      content: (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-700">
              Course setup is required for member scorecard entry. Each course needs tees configured with
              par, slope rating, course rating, and stroke indexes for every hole. Courses can be set up with 9 or 18 holes.
            </p>
          </div>

          <h4 className="font-semibold">Accessing Course Management</h4>
          <p className="text-sm text-gray-600">
            Go to <strong>Courses</strong> from the admin dashboard or user menu to manage your course library.
          </p>

          <h4 className="font-semibold mt-6">Adding a Course</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Click <strong>Add Course</strong></li>
            <li>Enter the course name and location</li>
            <li>Save the course</li>
            <li>Add tees to the course (see below)</li>
          </ol>

          <h4 className="font-semibold mt-6">Setting Up Tees</h4>
          <p className="text-sm text-gray-600 mb-2">Each course can have multiple tees (e.g., White, Yellow, Red):</p>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Click <strong>Add Tee</strong> on a course</li>
            <li>Enter tee details:
              <ul className="ml-6 mt-1 space-y-1 list-disc">
                <li><strong>Name</strong> - e.g., "White Tees", "Yellow Tees"</li>
                <li><strong>Colour</strong> - Tee marker colour</li>
                <li><strong>Gender</strong> - Men's or Ladies' tees</li>
                <li><strong>Par</strong> - Total par for the course</li>
                <li><strong>Course Rating</strong> - Official course rating</li>
                <li><strong>Slope Rating</strong> - Official slope rating (used for handicap calculations)</li>
              </ul>
            </li>
            <li>Enter <strong>Stroke Index</strong> for each hole (1-18, or 1-9 on a 9-hole course)</li>
            <li>Optionally enter par for each hole if it differs from standard</li>
            <li>Save the tee</li>
          </ol>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-amber-800 mb-2">Stroke Index Importance</h4>
            <p className="text-sm text-amber-700">
              Stroke indexes determine which holes a player receives handicap strokes on.
              SI 1 is the hardest hole, the highest SI the easiest. This data is essential for
              accurate Stableford point calculations.
            </p>
          </div>

          <h4 className="font-semibold mt-6">Member Additions, Locking &amp; the Activity Trail</h4>
          <ul className="space-y-2 text-sm list-disc list-inside">
            <li><strong>Members can add courses and tees</strong> from the casual round wizard, and correct
              mistakes on unlocked ones (they can never delete anything)</li>
            <li><strong>Every add and change is logged</strong> — the <strong>Activity</strong> button on the
              course library shows who did what, with before/after values down to individual stroke-index
              changes, so any tampering is visible</li>
            <li><strong>Lock a course</strong> (padlock button on the course card) to make it admin-only —
              members then see &quot;contact the secretary&quot; instead of an edit option</li>
            <li>Tees that are <strong>linked to a society outing</strong> are automatically protected from
              member edits regardless of the lock, because editing them would recalculate official outing
              scores — only admins can change those</li>
            <li><strong>Adding a second tee is quick</strong> — the form prefills pars and stroke indexes
              from an existing tee (&quot;Copy holes from&quot;), since they&apos;re usually the same. Check
              them against the scorecard: pars and SIs <em>can</em> differ between tees (e.g. a par 4 off
              the whites playing as a par 5 off the reds, or a separate ladies&apos; SI)</li>
            <li><strong>9-hole course played twice?</strong> Copy the 9-hole tee, switch the form to
              18 holes and it doubles the loop automatically — pars repeat and stroke indexes alternate
              (front 9 takes the odd SIs, back 9 the even), editable if the club&apos;s card differs</li>
          </ul>

          <h4 className="font-semibold mt-6">Linking Course to Outing</h4>
          <p className="text-sm text-gray-600">
            On the outing's <strong>Scores</strong> tab, use the <strong>Course Setup</strong> section
            to select a course and tee for the event. This enables member scorecard entry with
            automatic point calculations.
          </p>
        </div>
      )
    },
    {
      id: 'casual-rounds',
      title: 'Casual Rounds',
      icon: <Swords className="w-5 h-5" />,
      description: 'Score friendly games against players outside the society',
      content: (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-700">
              Casual Rounds let you score a friendly game against up to 3 players who are not
              society members — pick a course and tee from the library, enter each player&apos;s
              handicap index, and the app works out playing handicaps, strokes per hole and the
              live result. Casual rounds are completely separate from outings: they never affect
              leaderboards, prizes or handicap cuts.
            </p>
          </div>

          <h4 className="font-semibold">Starting a Round</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Go to <strong>Casual</strong> in the bottom navigation (or the dashboard header) and tap <strong>New Round</strong></li>
            <li>Pick a <strong>course</strong> and <strong>tee</strong> from the course library (9 and 18-hole tees both work).
              Once the library grows past a handful of courses a <strong>search box</strong> appears — filter by name or location.
              Tap the <strong>eye icon</strong> beside any tee (locked ones included) to check its full par/stroke-index
              card read-only. Course not listed? Tap <strong>&quot;Can&apos;t see your course? Add it&quot;</strong> and enter the tee&apos;s par and
              stroke indexes from the scorecard. Spot a mistake on an existing tee? Use the pencil icon — unless the course is
              locked or used by a society outing (padlock shown), in which case contact the secretary. All changes are logged.</li>
            <li>Choose a <strong>format</strong>:
              <ul className="ml-6 mt-1 space-y-1 list-disc">
                <li><strong>Stableford</strong> — 1–4 players, points on every hole</li>
                <li><strong>Strokeplay (Medal)</strong> — 1–4 players, gross and net totals. Pick up on a hole and it scores
                  <strong> net double bogey</strong> (par + 2 + your shots), the WHS maximum score, so one blob doesn&apos;t void the
                  card; capped holes are ringed in amber on the scorecard</li>
                <li><strong>Singles Matchplay</strong> — head-to-head vs 1 opponent. The lower handicap plays off scratch and the other receives the full difference in strokes at the hardest holes (WHS rules)</li>
                <li><strong>Fourball (2v2)</strong> — pick two teams of 2; everyone plays their own ball and the team&apos;s better ball counts on each hole. Score it as <strong>Match Play</strong> (90% handicaps) or <strong>Better-Ball Stableford</strong> (85%)</li>
              </ul>
            </li>
            <li>Stableford and Strokeplay let you choose the <strong>handicap allowance</strong>: 100% for a casual knock,
              95% (the WHS allowance for individual stroke play and Stableford alike), or 85% for a tighter card — note 85% is
              officially the four-ball allowance, so it&apos;s a society choice rather than the WHS singles default</li>
            <li>Enter the players — you are player 1 with your handicap prefilled (editable); opponents just need a name and handicap index. Playing handicaps preview live as you type.
              <strong> Playing on your own?</strong> Leave it at one row and tap Start Round — a solo round shows your Stableford
              points <em>and</em> your gross/net together, since the same hole scores drive both</li>
          </ol>

          <h4 className="font-semibold mt-6">How Fourball Handicaps Work (WHS Appendix C)</h4>
          <ul className="space-y-2 text-sm list-disc list-inside">
            <li><strong>Match Play (90%)</strong>: everyone&apos;s course handicap is reduced to 90%, then the <strong>lowest plays off scratch</strong> and the other three receive the difference at the stroke-index holes. R&amp;A worked example: course handicaps 10 / 28 / 21 / 40 → 90% → 9 / 25 / 19 / 36 → shots <strong>0 / 16 / 10 / 27</strong></li>
            <li><strong>Better-Ball Stableford (85%)</strong>: everyone plays off 85% of their own course handicap with no reduction — each player scores their own points and the team takes the better of the pair on each hole</li>
            <li>The <strong>&quot;How the handicaps were worked out&quot;</strong> panel on the scoring screen (and on completed rounds) shows every player&apos;s full chain — handicap index → course handicap → allowance → shots — so there are no arguments on the tee</li>
            <li>While scoring, the ball that counted for each team is highlighted with a <strong>COUNTS</strong> badge</li>
          </ul>

          <h4 className="font-semibold mt-6">Scoring</h4>
          <ul className="space-y-2 text-sm list-disc list-inside">
            <li>One hole at a time, with a score row for every player — dots beside a name show strokes received on that hole</li>
            <li>Use <strong>+/−</strong> or tap the score box to start at par; the ban icon marks a <strong>pickup</strong> (0 points, or hole conceded in matchplay)</li>
            <li>Scores save automatically — you can close the app mid-round and resume later from the rounds list</li>
            <li>In matchplay the bar at the bottom tracks the match live (&quot;2 UP thru 7 · dormie&quot;) and locks the result at close-out, e.g. <strong>3&amp;2</strong></li>
            <li>Tight spots (the bottom bar, totals chips, workings table and scorecard rows) label players by
              <strong> initials</strong> to save phone-screen space — &quot;David Burke&quot; shows as <strong>DB</strong>,
              &quot;Player 2&quot; as <strong>P2</strong> — with a legend underneath so everyone can decode them</li>
            <li><strong>Finish Round</strong> saves the result; completed rounds can be reopened for corrections or deleted</li>
          </ul>

          <h4 className="font-semibold mt-6">Tracking Usage (Admin)</h4>
          <p className="text-sm text-gray-600">
            <strong>User menu → Casual Rounds Usage</strong> shows how much the feature is being used:
            total rounds, how many members have tried it (and what share of the membership), the
            completion rate, solo vs group play, a monthly trend, which formats and handicap
            allowances people actually pick, the most-played courses, and a per-member round count
            with the date they last played.
          </p>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-2">
            <h4 className="font-semibold text-blue-800 mb-2">Members&apos; rounds stay private</h4>
            <p className="text-sm text-blue-700">
              The usage page shows <strong>activity only</strong> — who played and when, never the
              scores, opponents, handicaps or results. Casual rounds remain ownership-checked, so
              even an admin cannot open another member&apos;s card.
            </p>
          </div>

          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-green-800 mb-2">Available to All Members</h4>
            <p className="text-sm text-green-700">
              Casual Rounds live at <strong>/casual-rounds</strong> — members reach it via the
              <strong> Casual</strong> tab in their bottom navigation (or the menu on desktop).
              Each member sees only their own rounds. Casual rounds never affect official
              handicaps, cuts or outing leaderboards.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'matchplay',
      title: 'Matchplay Competitions',
      icon: <GitBranch className="w-5 h-5" />,
      description: 'Create and manage knockout tournaments',
      content: (
        <div className="space-y-4">
          <h4 className="font-semibold">Step 1: Create a Competition</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Go to <strong>Competitions</strong> from the dashboard</li>
            <li>Click <strong>Create Competition</strong></li>
            <li>Enter competition name and description</li>
            <li>Set <strong>start date</strong> (when play begins), <strong>end date</strong> (optional, when final must be played by), and <strong>entry deadline</strong> (when entries close)</li>
            <li>Optionally set a <strong>maximum number of entries</strong></li>
            <li>Save &mdash; the competition opens and members can enter from the Compete page</li>
          </ol>

          <h4 className="font-semibold mt-6">Competition Lifecycle</h4>
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <span className="px-2 py-1 bg-green-200 text-green-800 rounded">Open</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-blue-200 text-blue-800 rounded">Draw Made</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-amber-200 text-amber-800 rounded">In Progress</span>
            <ChevronRight className="w-4 h-4" />
            <span className="px-2 py-1 bg-purple-200 text-purple-800 rounded">Completed</span>
          </div>
          <p className="text-sm text-gray-500 mt-1">Status changes automatically as you work through the steps below.</p>

          <h4 className="font-semibold mt-6">Step 2: Manage Entries</h4>
          <p className="text-sm text-gray-600 mb-2">While the competition is <strong>Open</strong>, members can enter themselves. As admin you can also:</p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Add a member</strong> &mdash; search and select any registered member</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Add a placeholder</strong> &mdash; enter a name for someone not yet registered (you can link them to a real member later)</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Remove entries</strong> &mdash; remove anyone before the draw is made</span>
            </li>
          </ul>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-2">
            <p className="text-sm text-amber-800"><strong>Important:</strong> Once the draw is generated, entries are locked &mdash; you cannot add or remove players.</p>
          </div>

          <h4 className="font-semibold mt-6">Step 3: Generate the Draw</h4>
          <p className="text-sm text-gray-600 mb-2">After the entry deadline passes, the <strong>Entries</strong> tab shows draw options:</p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Random Draw</strong> &mdash; shuffles all entries and assigns them to bracket positions automatically</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Manual Draw</strong> &mdash; lets you place each player into a specific bracket position (useful for seeding)</span>
            </li>
          </ul>
          <p className="text-sm text-gray-600 mt-2">
            If entries aren&apos;t a power of 2 (e.g., 12 instead of 16), <strong>byes</strong> are automatically added &mdash; those players advance to Round 2 without playing.
          </p>

          <h4 className="font-semibold mt-6">Step 4: Run the Competition</h4>
          <p className="text-sm text-gray-600 mb-2">Switch to the <strong>Bracket</strong> tab to manage matches:</p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Report Results</strong> &mdash; click on any match, select the winner, and optionally add notes (e.g., &ldquo;3&amp;2&rdquo;, &ldquo;Won on 18th&rdquo;)</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Automatic Advancement</strong> &mdash; winners are placed into the next round automatically</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Walkover</strong> &mdash; if a player can&apos;t play, record the result with &ldquo;Walkover&rdquo; as the note</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Edit Draw</strong> &mdash; swap players in the bracket before any matches are played</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Reset a Result</strong> &mdash; if you made an error, you can undo a result (only if the next round match hasn&apos;t been completed yet)</span>
            </li>
          </ul>
          <p className="text-sm text-gray-600 mt-2">
            The first result recorded changes status to <strong>In Progress</strong>. When the final match is completed, status changes to <strong>Completed</strong> and the winner is displayed.
          </p>

          <h4 className="font-semibold mt-6">Sending Emails</h4>
          <p className="text-sm text-gray-600 mb-2">Use the <strong>Announce</strong> button on the competition page to email members:</p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Announcement</strong> &mdash; tell members about the competition and how to enter</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Reminder</strong> &mdash; chase entries before the deadline</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Draw Made</strong> &mdash; each player gets a personalised email with their opponent&apos;s name, handicap, phone number, and email so they can arrange their match</span>
            </li>
          </ul>

          <div className="bg-violet-50 border border-violet-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-violet-800 mb-2">Automatic Matchplay Emails</h4>
            <p className="text-sm text-violet-700 mb-2">These emails are sent automatically &mdash; no admin action needed:</p>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-violet-600" />
                <span><strong>Match Ready</strong> &mdash; when both feeder matches are complete and a next-round match becomes ready, both players receive an email with their new opponent&apos;s contact details, handicap, and profile photo</span>
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-violet-600" />
                <span><strong>Champion Announcement</strong> &mdash; when the final match result is submitted, all members receive a congratulations email naming the winner and runner-up</span>
              </li>
            </ul>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-emerald-800 mb-2">Member Experience</h4>
            <p className="text-sm text-emerald-700">
              Members can enter competitions from the <strong>Compete</strong> page, view their pending matches with opponent contact details,
              and report match results themselves. Both admin and players can submit results. Members can view the full bracket at any time.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'members',
      title: 'Member Management',
      icon: <Users className="w-5 h-5" />,
      description: 'Manage member profiles, subscriptions, and access',
      content: (
        <div className="space-y-4">
          <h4 className="font-semibold">Member List</h4>
          <p className="text-sm text-gray-600">
            Access the member list from <strong>Members</strong> in the dashboard header or user menu.
          </p>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Search</strong> - Find members by name, email, member number, or phone</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Filters</strong> - Filter by subscription status, handicap range, or handicap cuts</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Pagination</strong> - Browse through large member lists (20 per page)</span>
            </li>
          </ul>

          <div className="flex items-center gap-2 mt-4 p-3 bg-amber-50 rounded-lg border border-amber-200">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span className="text-sm text-amber-800">
              Members with handicap cuts show a <strong>trophy badge</strong> (e.g., "↓2") next to their name
            </span>
          </div>

          <h4 className="font-semibold mt-6">Member Actions</h4>
          <div className="grid gap-2 text-sm">
            <div className="flex items-center gap-2">
              <UserCog className="w-4 h-4 text-blue-500" />
              <span><strong>Edit</strong> - Update name, email, phone, handicap, and other details</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-500" />
              <span><strong>Reset Password</strong> - Set a new temporary password for the member</span>
            </div>
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-green-500" />
              <span><strong>Mark Paid/Unpaid</strong> - Click icon to toggle subscription status instantly</span>
            </div>
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-purple-500" />
              <span><strong>View Photo</strong> - Click profile photo to see larger preview</span>
            </div>
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span><strong>Handicap Cuts</strong> - View active cuts with expiry dates (applied via Scores tab)</span>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Adding Members</h4>
          <p className="text-sm text-gray-600">
            Click <strong>Add Member</strong> to manually create a new member account.
            Member numbers (e.g., IGS001) are automatically generated.
          </p>

          <h4 className="font-semibold mt-6">Subscription Management</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Click the paid/unpaid icon to toggle subscription status instantly</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Use <strong>Start New Year</strong> to advance the year and mark all as unpaid</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Use <strong>Reset Current Year</strong> to mark all as unpaid without changing the year</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Payment dates are tracked automatically when marked as paid</span>
            </li>
          </ul>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-3">
            <div className="flex items-start gap-2">
              <RotateCcw className="w-4 h-4 mt-0.5 text-blue-600 flex-shrink-0" />
              <p className="text-sm text-blue-700">
                <strong>Note:</strong> Subscription resets do NOT affect handicap cuts.
                Each cut has its own 1-year expiry from when it was applied.
              </p>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-blue-800 mb-2">Member Self-Service</h4>
            <p className="text-sm text-blue-700">
              Members can update their own profile, upload photos, change passwords, and view their
              booking history and scores from their profile page.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'payments',
      title: 'Payments & References',
      icon: <CreditCard className="w-5 h-5" />,
      description: 'Track payments via bank transfer references',
      content: (
        <div className="space-y-4">
          <h4 className="font-semibold">Payment Reference System</h4>
          <p className="text-sm text-gray-600">
            When members book an event, they receive a unique payment reference to use for bank transfers.
          </p>

          <div className="bg-gray-100 border rounded-lg p-4 mt-2">
            <p className="text-sm font-mono text-center text-lg">OSUL-GO-0315-042</p>
          </div>

          <h4 className="font-semibold mt-4">Reference Format (16 chars max - bank safe)</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>OSUL</strong> - First 4 letters of surname</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>GO/XM/AG/CP</strong> - Event type code (Golf/Xmas/AGM/Captain&apos;s Pick)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>0315</strong> - Event date (MMDD format)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>042</strong> - Member number (last 3 digits)</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Viewing Payment References</h4>
          <p className="text-sm text-gray-600">
            Payment references are displayed on each booking card in the admin booking management view.
            Use these to match incoming bank transfers to specific bookings.
          </p>

          <h4 className="font-semibold mt-6">Member View</h4>
          <p className="text-sm text-gray-600">
            Members see their payment reference after booking, along with bank account details.
            They can copy the reference to their clipboard for easy pasting into their banking app.
          </p>
        </div>
      )
    },
    {
      id: 'emails',
      title: 'Email Communications',
      icon: <Mail className="w-5 h-5" />,
      description: 'Announce events, send reminders, and manage bulk subscription emails',
      content: (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-700">
              The system can send professional HTML emails to members for event announcements, booking reminders,
              subscription reminders, and payment reminders. All announcement emails support preview and customisation before sending.
            </p>
          </div>

          <h4 className="font-semibold">Event Announcements</h4>
          <p className="text-sm text-gray-600 mb-2">
            Announce a new event to all members from the outing's booking management page.
          </p>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Go to an outing's booking management page</li>
            <li>Click the <strong>Announce Event</strong> button (megaphone icon)</li>
            <li>Preview shows how many members will receive the email</li>
            <li>Optionally customise the subject line and add a personal message</li>
            <li>Use the <strong>Preview</strong> tab to see exactly what the email will look like</li>
            <li>Use <strong>Test Mode</strong> to send a test to yourself first</li>
            <li>Click <strong>Send</strong> to email all members</li>
          </ol>
          <p className="text-sm text-gray-600 mt-2">
            Members who have already been notified are tracked and skipped. Use <strong>Reset</strong> to re-send to all.
          </p>

          <h4 className="font-semibold mt-6">Booking Reminders</h4>
          <p className="text-sm text-gray-600 mb-2">
            Remind members who haven't booked yet from the outing's booking management page.
          </p>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Click the <strong>Remind</strong> button (bell icon)</li>
            <li>Preview shows booked vs unbooked member counts and available spaces</li>
            <li>Optionally customise subject and add a personal message</li>
            <li>Already-booked and previously-reminded members are automatically skipped</li>
            <li>Use <strong>Test Mode</strong> to preview the email first</li>
          </ol>

          <h4 className="font-semibold mt-6">Competition Announcements</h4>
          <p className="text-sm text-gray-600 mb-2">
            Send competition-related emails from the competition management page.
          </p>
          <div className="grid gap-2 text-sm">
            <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
              <Megaphone className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-green-800">Announcement</strong>
                <p className="text-sm text-green-700">Tell members about a new competition and how to enter.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
              <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-800">Reminder</strong>
                <p className="text-sm text-amber-700">Remind members about the entry deadline.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <GitBranch className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-blue-800">Draw Made</strong>
                <p className="text-sm text-blue-700">Personalised emails to each player with their opponent details and contact info.</p>
              </div>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Bulk Subscription Emails</h4>
          <p className="text-sm text-gray-600 mb-2">
            Send subscription emails to all unpaid members at once from the <strong>Members</strong> page using the <strong>Bulk Email</strong> button.
          </p>
          <div className="grid gap-2 text-sm">
            <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
              <div className="w-6 h-6 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Mail className="w-3 h-3 text-white" />
              </div>
              <div>
                <strong className="text-green-800">Welcome / Early Bird</strong>
                <p className="text-sm text-green-700">New year subscription reminder with tiered pricing (£85/£95/£105).</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
              <div className="w-6 h-6 bg-amber-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Mail className="w-3 h-3 text-white" />
              </div>
              <div>
                <strong className="text-amber-800">Reminder</strong>
                <p className="text-sm text-amber-700">Friendly nudge about approaching early bird deadline.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
              <div className="w-6 h-6 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Mail className="w-3 h-3 text-white" />
              </div>
              <div>
                <strong className="text-red-800">Final Notice</strong>
                <p className="text-sm text-red-700">Outstanding payment notice with amount due (£105).</p>
              </div>
            </div>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Members who have already received a specific email type this year are tracked and skipped to prevent duplicates.
          </p>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mt-6">
            <h4 className="font-semibold text-emerald-800 mb-2">
              <Pencil className="w-4 h-4 inline mr-1" />
              Email Preview & Editor
            </h4>
            <p className="text-sm text-emerald-700 mb-2">
              All announcement dialogs (event announce, booking remind, competition announce, bulk subscription) include an email preview and editor:
            </p>
            <ul className="space-y-1 text-sm text-emerald-700">
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span><strong>Edit tab</strong> - Customise the email subject line and add an optional personal message</span>
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span><strong>Preview tab</strong> - See exactly how the email will look before sending</span>
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span><strong>Test mode</strong> - Send a single test email to yourself (no logging, won't affect member counts)</span>
              </li>
            </ul>
            <p className="text-sm text-emerald-700 mt-2">
              Custom messages appear as a highlighted note block in the email, below the greeting. If left blank, the default template is sent unchanged.
            </p>
          </div>

          <h4 className="font-semibold mt-6">Booking Payment Reminders</h4>
          <p className="text-sm text-gray-600 mb-2">
            Send individual payment reminders for unpaid bookings from the booking management page.
          </p>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Find bookings with <strong>Pending</strong> payment status</li>
            <li>Click the <strong>Remind</strong> button (amber mail icon) on the booking card</li>
            <li>Confirm to send the reminder email</li>
          </ol>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-amber-800 mb-2">Email Configuration</h4>
            <p className="text-sm text-amber-700">
              Emails are sent from <strong>notifications@irishgolfsocietyscotland.com</strong>.
              Members can reply to emails and they will go to the configured secretary email address.
            </p>
          </div>

          <h4 className="font-semibold mt-6">Automated Emails</h4>
          <p className="text-sm text-gray-600">
            The system also sends automated emails for:
          </p>
          <ul className="space-y-2 text-sm mt-2">
            <li className="flex items-start gap-2">
              <Lock className="w-4 h-4 mt-0.5 text-blue-600" />
              <span><strong>Password Reset</strong> - Sent when members use &ldquo;Forgot Password&rdquo;</span>
            </li>
            <li className="flex items-start gap-2">
              <Trophy className="w-4 h-4 mt-0.5 text-violet-600" />
              <span><strong>Match Ready</strong> - Sent to both players when their next-round matchplay match is ready (includes opponent contact details and handicap)</span>
            </li>
            <li className="flex items-start gap-2">
              <Trophy className="w-4 h-4 mt-0.5 text-amber-600" />
              <span><strong>Champion Announcement</strong> - Sent to all members when the matchplay final is completed, naming the winner and runner-up</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'exports',
      title: 'Reports & Exports',
      icon: <Download className="w-5 h-5" />,
      description: 'Export booking lists and reports',
      content: (
        <div className="space-y-4">
          <h4 className="font-semibold">Available Exports</h4>
          <p className="text-sm text-gray-600">
            Export options are available on the outing booking management pages.
          </p>

          <div className="grid gap-3 mt-4">
            <div className="flex items-start gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
              <FileText className="w-5 h-5 text-red-600 flex-shrink-0" />
              <div>
                <strong className="text-red-800">PDF Export</strong>
                <p className="text-sm text-red-700">Printable booking list with member names, guests, and meal selections.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
              <FileText className="w-5 h-5 text-green-600 flex-shrink-0" />
              <div>
                <strong className="text-green-800">Excel Export</strong>
                <p className="text-sm text-green-700">Spreadsheet with full booking data for catering, finance, or further analysis.</p>
              </div>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Dashboard Statistics</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <BarChart3 className="w-4 h-4 mt-0.5 text-blue-600" />
              <span><strong>Total Revenue</strong> - All-time booking revenue</span>
            </li>
            <li className="flex items-start gap-2">
              <Users className="w-4 h-4 mt-0.5 text-purple-600" />
              <span><strong>Member Count</strong> - Total registered members</span>
            </li>
            <li className="flex items-start gap-2">
              <CreditCard className="w-4 h-4 mt-0.5 text-green-600" />
              <span><strong>Subscription Rate</strong> - Percentage of paid subscriptions</span>
            </li>
            <li className="flex items-start gap-2">
              <Trophy className="w-4 h-4 mt-0.5 text-amber-600" />
              <span><strong>Pending Matches</strong> - Matchplay matches awaiting results</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'activity',
      title: 'Login Activity',
      icon: <Activity className="w-5 h-5" />,
      description: 'Track member login patterns and app usage',
      content: (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-700">
              The <strong>Activity</strong> page shows login events for all members, helping you understand
              engagement patterns and troubleshoot access issues.
            </p>
          </div>

          <h4 className="font-semibold">Accessing Login Activity</h4>
          <p className="text-sm text-gray-600">
            Click the <strong>Activity</strong> button in the admin header (on larger screens) or find it in the user menu.
          </p>

          <h4 className="font-semibold mt-6">What You Can See</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Member</strong> - Who logged in (name and email)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Device</strong> - Mobile, tablet, or desktop</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Browser</strong> - Chrome, Safari, Firefox, etc.</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>PWA Badge</strong> - Shows if they used the installed app vs browser</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Status</strong> - Success or failed (with reason)</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span><strong>Timestamp</strong> - When the login occurred</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-6">Why This Is Useful</h4>
          <div className="grid gap-3">
            <div className="flex items-start gap-3 p-3 bg-emerald-50 rounded-lg border border-emerald-200">
              <Users className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <div>
                <strong className="text-emerald-800">Member Engagement</strong>
                <p className="text-sm text-emerald-700">See how often members are using the system and identify inactive members.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-lg border border-purple-200">
              <Smartphone className="w-5 h-5 text-purple-600 flex-shrink-0" />
              <div>
                <strong className="text-purple-800">PWA Adoption</strong>
                <p className="text-sm text-purple-700">Track how many members have installed the app vs using the browser.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
              <Lock className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <div>
                <strong className="text-amber-800">Troubleshooting</strong>
                <p className="text-sm text-amber-700">Failed logins help identify password issues or potential security concerns.</p>
              </div>
            </div>
          </div>

          <h4 className="font-semibold mt-6">Filtering & Search</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Search by member name or email</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Filter by success/failed status</span>
            </li>
            <li className="flex items-start gap-2">
              <ChevronRight className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Filter by device type (mobile, desktop, tablet)</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'settings',
      title: 'System Settings',
      icon: <Settings className="w-5 h-5" />,
      description: 'Configure system settings and admin account',
      content: (
        <div className="space-y-4">
          <h4 className="font-semibold">Admin Settings Page</h4>
          <p className="text-sm text-gray-600">
            Access settings from the user menu or <strong>Settings</strong> link.
          </p>

          <h4 className="font-semibold mt-4">Available Settings</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <Mail className="w-4 h-4 mt-0.5 text-blue-600" />
              <span><strong>Change Email</strong> - Update admin email address (requires current password)</span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="w-4 h-4 mt-0.5 text-amber-600" />
              <span><strong>Change Password</strong> - Update admin password</span>
            </li>
            <li className="flex items-start gap-2">
              <Users className="w-4 h-4 mt-0.5 text-green-600" />
              <span><strong>Member Registration</strong> - Enable/disable new member self-registration</span>
            </li>
          </ul>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-amber-800 mb-2">Registration Control</h4>
            <p className="text-sm text-amber-700">
              When registration is <strong>disabled</strong>, new members cannot create accounts themselves.
              You can still add members manually from the Members page. This is useful for controlling
              membership during specific periods.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'member-guide',
      title: 'Member Quick Guide',
      icon: <BookOpen className="w-5 h-5" />,
      description: 'Overview of member features to help support members',
      content: (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            This section summarizes what members can do, helpful when supporting them.
          </p>

          <h4 className="font-semibold">Member Dashboard</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>View upcoming events and book places</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Manage their current bookings and guests</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Select meals for themselves and guests</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>View booking history and payment references</span>
            </li>
            <li className="flex items-start gap-2">
              <Trophy className="w-4 h-4 mt-0.5 text-amber-500" />
              <span>View active handicap cuts with expiry dates on their profile</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-4">Profile Management</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Update personal details (name, phone, handicap)</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Upload profile photo</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Change password</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>View subscription status</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>View personal scores and prize history</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-4">Matchplay Competitions</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Enter open competitions before deadline</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>View pending matches and opponent contact details</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>Report match results</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600" />
              <span>View full tournament bracket</span>
            </li>
          </ul>

          <h4 className="font-semibold mt-4">Booking Process</h4>
          <ol className="space-y-2 text-sm list-decimal list-inside">
            <li>Click <strong>Book Now</strong> on an available event</li>
            <li>Select number of guests (if allowed)</li>
            <li>Enter guest names and handicaps (for golf)</li>
            <li>Select meals for member and each guest (if required)</li>
            <li>Add any special dietary requirements</li>
            <li>Submit booking and note payment reference</li>
            <li>Make bank transfer using the provided reference</li>
          </ol>
        </div>
      )
    }
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg sm:text-2xl font-bold text-white">Help</h1>
                <p className="text-green-100 text-xs sm:text-sm hidden sm:block">Guide to managing your society</p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto p-4 sm:p-6 max-w-4xl">
        <Link href="/admin/dashboard">
          <Button
            variant="outline"
            size="icon"
            className="mb-6 transition-all duration-150 active:scale-[0.98] w-9 h-9"
          >
            <Home className="w-5 h-5" />
          </Button>
        </Link>

        {/* Quick Tips Card */}
        <Card className="mb-6 border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-emerald-800 flex items-center text-lg">
              <Star className="w-5 h-5 mr-2 text-yellow-500" />
              Quick Tips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600 flex-shrink-0" />
                <span>Click on any event card to manage bookings and scores</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600 flex-shrink-0" />
                <span>Use filters on the Members page to find specific members quickly</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600 flex-shrink-0" />
                <span>Profile photos are clickable to see a larger preview</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 mt-0.5 text-emerald-600 flex-shrink-0" />
                <span>Payment references help match bank transfers to bookings</span>
              </div>
              <div className="flex items-start gap-2">
                <Trophy className="w-4 h-4 mt-0.5 text-amber-500 flex-shrink-0" />
                <span>Winner's cuts expire 1 year after being applied - no manual clearing needed</span>
              </div>
              <div className="flex items-start gap-2">
                <RotateCcw className="w-4 h-4 mt-0.5 text-blue-500 flex-shrink-0" />
                <span>Click paid/unpaid icons on the Members page for instant toggle</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Help Sections */}
        <div className="space-y-3">
          {helpSections.map((section) => (
            <Card key={section.id} className="overflow-hidden">
              <button
                onClick={() => toggleSection(section.id)}
                className="w-full text-left"
              >
                <CardHeader className={`cursor-pointer transition-colors hover:bg-gray-50 ${expandedSection === section.id ? 'bg-gray-50' : ''}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${expandedSection === section.id ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                        {section.icon}
                      </div>
                      <div>
                        <CardTitle className="text-base sm:text-lg">{section.title}</CardTitle>
                        <CardDescription className="text-sm hidden sm:block">{section.description}</CardDescription>
                      </div>
                    </div>
                    <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${expandedSection === section.id ? 'rotate-180' : ''}`} />
                  </div>
                </CardHeader>
              </button>
              {expandedSection === section.id && (
                <CardContent className="border-t bg-white pt-4">
                  {section.content}
                </CardContent>
              )}
            </Card>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>Need more help? Contact the system administrator.</p>
        </div>
      </div>
    </div>
  )
}
