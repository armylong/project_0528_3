import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { apiSuccess, apiUnauthorized } from "@/lib/api";

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { partner: true },
  });

  if (!user) {
    return apiUnauthorized();
  }

  return apiSuccess({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    partner: user.partner ? {
      id: user.partner.id,
      name: user.partner.name,
      level: user.partner.level,
      contactPerson: user.partner.contactPerson,
      phone: user.partner.phone,
    } : null,
  });
}
