import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { apiSuccess, apiUnauthorized, apiForbidden } from "@/lib/api";

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "FINANCE") {
    return apiForbidden();
  }

  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") || "50");

  const auditLogs = await prisma.auditLog.findMany({
    take: Math.min(limit, 100),
    orderBy: { createdAt: "desc" },
  });

  return apiSuccess(auditLogs);
}
