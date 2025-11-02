import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from './db'

// Security: Validate NEXTAUTH_SECRET on startup
function validateNextAuthSecret() {
  const secret = process.env.NEXTAUTH_SECRET

  // Check if secret exists
  if (!secret) {
    throw new Error(
      '🔒 SECURITY ERROR: NEXTAUTH_SECRET is not set!\n' +
      'Please set NEXTAUTH_SECRET in your .env file.\n' +
      'Generate a secure secret with: openssl rand -base64 32'
    )
  }

  // Check minimum length (32 characters)
  if (secret.length < 32) {
    throw new Error(
      '🔒 SECURITY ERROR: NEXTAUTH_SECRET is too short!\n' +
      `Current length: ${secret.length} characters\n` +
      'Minimum required: 32 characters\n' +
      'Generate a secure secret with: openssl rand -base64 32'
    )
  }

  // Check if it's the example/default secret
  const dangerousExamples = [
    'your-secret-key-here',
    'change-this-in-production',
    'secret',
    'password',
    'nextauth-secret',
    '12345'
  ]

  const lowerSecret = secret.toLowerCase()
  for (const example of dangerousExamples) {
    if (lowerSecret.includes(example)) {
      throw new Error(
        '🔒 SECURITY ERROR: NEXTAUTH_SECRET appears to be a placeholder/example!\n' +
        'You are using a default or example secret which is NOT SECURE.\n' +
        'Generate a secure secret with: openssl rand -base64 32\n' +
        `Detected pattern: "${example}"`
      )
    }
  }

  // Only in production: enforce even stronger requirements
  if (process.env.NODE_ENV === 'production' && secret.length < 43) {
    throw new Error(
      '🔒 SECURITY ERROR: NEXTAUTH_SECRET is too weak for production!\n' +
      'Production environments require a minimum of 43 characters (32 bytes in base64).\n' +
      'Generate a secure secret with: openssl rand -base64 32'
    )
  }

  console.log('✅ NEXTAUTH_SECRET validation passed')
}

// Run validation on module load
validateNextAuthSecret()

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
          phone: user.phone
        }
      }
    })
  ],
  session: {
    strategy: 'jwt'
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role
        token.memberNumber = user.memberNumber
        token.handicap = user.handicap
        token.phone = user.phone
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.sub!
        session.user.role = token.role as string
        session.user.memberNumber = token.memberNumber as string
        session.user.handicap = token.handicap as number
        session.user.phone = token.phone as string | null
      }
      return session
    }
  },
  pages: {
    signIn: '/auth/signin',
  }
} 