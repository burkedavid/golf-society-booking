import NextAuth from 'next-auth'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      role: string
      memberNumber: string
      handicap: number
      handicapCut: number
      handicapCutReason: string | null
      phone: string | null
      profileImageUrl: string | null
      homeGolfClub: string | null
    }
  }

  interface User {
    id: string
    email: string
    name: string
    role: string
    memberNumber: string
    handicap: number
    handicapCut: number
    handicapCutReason: string | null
    phone: string | null
    profileImageUrl: string | null
    homeGolfClub: string | null
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    role: string
    memberNumber: string
    handicap: number
    handicapCut: number
    handicapCutReason: string | null
    phone: string | null
    profileImageUrl: string | null
    homeGolfClub: string | null
  }
} 