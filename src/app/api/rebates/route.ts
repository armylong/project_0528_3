import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { apiSuccess, apiError, apiUnauthorized, apiForbidden, apiNotFound } from "@/lib/api";

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (!session.user.partnerId && session.user.role !== "ADMIN" && session.user.role !== "FINANCE") {
    return apiForbidden();
  }

  const partnerId = session.user.partnerId;
  const isPartner = session.user.role === "PARTNER";

  const rebates = isPartner && partnerId
    ? await prisma.rebateRecord.findMany({
        where: { partnerId },
        include: {
          order: {
            include: {
              customer: {
                select: { id: true, name: true, phone: true },
              },
            },
          },
          partner: {
            select: { id: true, name: true },
          },
          rebateRule: true,
          settlementBatch: {
            select: { id: true, batchNumber: true, status: true },
          },
        },
        orderBy: { createdAt: "desc" },
      })
    : await prisma.rebateRecord.findMany({
        include: {
          order: {
            include: {
              customer: {
                select: { id: true, name: true, phone: true },
              },
            },
          },
          partner: {
            select: { id: true, name: true },
          },
          rebateRule: true,
          settlementBatch: {
            select: { id: true, batchNumber: true, status: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

  return apiSuccess(rebates);
}
