import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GithubProvider from 'next-auth/providers/github'
import GoogleProvider from 'next-auth/providers/google'
import type { NextAuthOptions } from 'next-auth'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'

function getEnv(key: string): string {
  return process.env[key] || ''
}

const providers: NextAuthOptions['providers'] = [
  CredentialsProvider({
    name: 'Credentials',
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" }
    },
    async authorize(credentials) {
      if (!credentials?.email || !credentials?.password) {
        throw new Error('Missing email or password')
      }
      const user = await db.user.findUnique({
        where: { email: credentials.email }
      })
      if (!user || !user.passwordHash) {
        throw new Error('No user found with this email')
      }
      const isValid = await bcrypt.compare(credentials.password, user.passwordHash)
      if (!isValid) {
        throw new Error('Invalid password')
      }
      return {
        id: user.id,
        email: user.email,
        name: user.name,
      }
    }
  })
]

if (getEnv('GITHUB_CLIENT_ID') && getEnv('GITHUB_CLIENT_SECRET')) {
  providers.push(GithubProvider({
    clientId: getEnv('GITHUB_CLIENT_ID'),
    clientSecret: getEnv('GITHUB_CLIENT_SECRET'),
  }))
}

if (getEnv('GOOGLE_CLIENT_ID') && getEnv('GOOGLE_CLIENT_SECRET')) {
  providers.push(GoogleProvider({
    clientId: getEnv('GOOGLE_CLIENT_ID'),
    clientSecret: getEnv('GOOGLE_CLIENT_SECRET'),
  }))
}

export const authOptions: NextAuthOptions = {
  providers,
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // For Credentials provider, user.id is already the DB user ID.
        // For OAuth providers, we need to look up the DB user by email.
        if (user.email) {
          const dbUser = await db.user.upsert({
            where: { email: user.email },
            update: { name: user.name ?? undefined },
            create: {
              email: user.email,
              name: user.name ?? 'Learner',
              passwordHash: '', // OAuth users don't have a password
            },
          })
          token.uid = dbUser.id
        } else {
          token.uid = user.id
        }
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { id?: string }).id = token.uid as string
      }
      return session
    },
  },
  secret: getEnv('NEXTAUTH_SECRET') || 'vaathi-dev-secret-set-NEXTAUTH_SECRET-in-production',
  session: {
    strategy: 'jwt',
  },
}

const handler = NextAuth(authOptions)
export { handler as GET, handler as POST }
