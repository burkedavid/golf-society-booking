import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export default async function HomePage() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  if (session.user.role === 'admin') {
    // Admins return to whichever side of the app they last used (the cookie
    // is written by ViewModeMarker on the member dashboard and admin pages)
    const lastView = (await cookies()).get('lastView')?.value
    redirect(lastView === 'member' ? '/dashboard' : '/admin/dashboard')
  } else {
    redirect('/dashboard')
  }
}
