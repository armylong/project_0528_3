import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { apiSuccess, apiError, apiUnauthorized, apiForbidden, apiNotFound } from "@/lib/api";

interface Params {
  params: {
    batchId: string;
  };
}

export async function POST(request: NextRequest, { params }: Params) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "FINANCE") {
    return apiForbidden();
  }

  const { batchId } = params;

  const batch = await prisma.settlementBatch.findUnique({
    where: { id: batchId },
    include: {
      rebateRecords: true,
    },
  });

  if (!batch) {
    return apiNotFound("结算批次");
  }

  if (batch.status !== "LOCKED") {
    return apiError("只有锁定状态的结算批次可以确认支付");
  }

  const now = new Date();

  const updatedBatch = await prisma.$transaction(async (tx) => {
    const updated = await tx.settlementBatch.update({
      where: { id: batchId },
      data: {
        status: "PAID",
        paidAt: now,
      },
      include: {
        rebateRecords: {
          include: {
            order: {
              include: {
                customer: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        action: "SETTLEMENT_CONFIRMED",
        entity: "SettlementBatch",
        entityId: batchId,
        userId: session.user.id,
        details: `确认结算批次支付: ${batch.batchNumber}, 返点总额: ${batch.totalRebate}`,
      },
    });

    return updated;
  });

  return apiSuccess(updatedBatch, "结算批次已确认支付");
}
