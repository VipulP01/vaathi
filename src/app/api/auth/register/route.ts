import { NextRequest, NextResponse } from 'next/server'
import { db, ensureSchema } from '@/lib/db'
import bcrypt from 'bcryptjs'

export async function POST(request: NextRequest) {
  try {
    const schemaErr = await ensureSchema()
    if (schemaErr) {
      return NextResponse.json({ error: 'DB_SETUP', message: schemaErr }, { status: 500 })
    }

    const body = await request.json()
    const { email, password, name } = body

    if (!email || !password || !name) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const existingUser = await db.user.findUnique({ where: { email } })
    if (existingUser) {
      return NextResponse.json({ error: 'User already exists' }, { status: 400 })
    }

    const passwordHash = await bcrypt.hash(password, 10)

    const user = await db.user.create({
      data: {
        email,
        passwordHash,
        name,
      },
    })

    return NextResponse.json({ id: user.id, email: user.email, name: user.name })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[register] error:', message)
    return NextResponse.json({ error: 'Registration failed', message }, { status: 500 })
  }
}
