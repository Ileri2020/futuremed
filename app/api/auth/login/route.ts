"use server"
import { NextRequest } from 'next/server';
import { prisma } from "@/lib/prisma";
import bcrypt from 'bcrypt';
import { normalizeAccountIdentifier } from "@/lib/account-identity";






export async function POST(req: NextRequest) {

  const { searchParams } = new URL(req.url);
  // const formData = await req.formData
  // const file = formData.
  
  // Destructure and provide defaults
  const model = searchParams.get('model') || null;
  const id = searchParams.get('id') || null;
  // const body = searchParams.get('body') || null;

  // Parse JSON body
  let body: { identifier?: string; email?: string; password?: string } | null = null;
  try {
    body = await req.json(); // This reads the JSON payload
  } catch (err) {
    return new Response('Invalid JSON', { status: 400 });
  }

  const identifier = typeof body?.identifier === "string" ? body.identifier : body?.email;
  if (!body || typeof identifier !== 'string' || typeof body.password !== 'string') {
    return new Response('Invalid request body', { status: 400 });
  }

  
  try {
    const identity = normalizeAccountIdentifier(identifier);
    if (!identity) {
      return Response.json({ error: "Enter a valid email address or phone number." }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: identity.email ? { email: identity.email } : { phone: identity.phone },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        contact: true,
        role: true,
        avatarUrl: true,
        password: true,
        verificationStatus: true,
        acceptedTerms: true,
        acceptedPrivacy: true,
        acceptedReturns: true,
        addresses: true,
      },
    });
    if (!user?.password || !(await bcrypt.compare(body.password, user.password))) {
      return Response.json({ error: "Invalid email or phone number or password." }, { status: 401 });
    }

    const { password: _password, ...safeUser } = user;
    return Response.json(safeUser);
  } catch (error) {
    console.error('LOGIN ERROR:', error);
    return Response.json({ error: 'Failed to login.' }, { status: 500 });
  }

}



