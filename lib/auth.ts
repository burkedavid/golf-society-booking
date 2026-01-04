import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from './db'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const user = await prisma.user.findUnique({
          where: {
            email: credentials.email
          }
        })

        if (!user) {
          return null
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        )

        if (!isPasswordValid) {
          return null
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          memberNumber: user.memberNumber,
          handicap: user.handicap,
          handicapCut: user.handicapCut,
          handicapCutReason: user.handicapCutReason,
          phone: user.phone,
          profileImageUrl: user.profileImageUrl,
          homeGolfClub: user.homeGolfClub
        }
      }
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days - makes cookie persistent on mobile
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Initial login - set token from user object
        token.role = user.role
        token.memberNumber = user.memberNumber
        token.handicap = user.handicap
        token.handicapCut = user.handicapCut
        token.handicapCutReason = user.handicapCutReason
        token.phone = user.phone
        token.profileImageUrl = user.profileImageUrl
        token.homeGolfClub = user.homeGolfClub
      } else if (token.sub) {
        // Subsequent requests - fetch fresh data from database
        const freshUser = await prisma.user.findUnique({
          where: { id: token.sub },
          select: { handicap: true, handicapCut: true, handicapCutReason: true, phone: true, email: true, profileImageUrl: true, homeGolfClub: true }
        })
        if (freshUser) {
          token.handicap = freshUser.handicap
          token.handicapCut = freshUser.handicapCut
          token.handicapCutReason = freshUser.handicapCutReason
          token.phone = freshUser.phone
          token.email = freshUser.email
          token.profileImageUrl = freshUser.profileImageUrl
          token.homeGolfClub = freshUser.homeGolfClub
        }
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.sub!
        session.user.role = token.role as string
        session.user.memberNumber = token.memberNumber as string
        session.user.handicap = token.handicap as number
        session.user.handicapCut = token.handicapCut as number
        session.user.handicapCutReason = token.handicapCutReason as string | null
        session.user.phone = token.phone as string | null
        session.user.profileImageUrl = token.profileImageUrl as string | null
        session.user.homeGolfClub = token.homeGolfClub as string | null
      }
      return session
    }
  },
  pages: {
    signIn: '/auth/signin',
  }
} 