import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { apiSuccess, apiError, apiUnauthorized, apiForbidden, apiNotFound } from "@/lib/api";

interface Params {
  params: {
    batchId: string;
  };
}

export async function GET(request: NextRequest, { params }: Params) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (!session.user.partnerId && session.user.role !== "ADMIN" && session.user.role !== "FINANCE") {
    return apiForbidden();
  }

  const { batchId } = params;

  const batch = await prisma.settlementBatch.findUnique({
    where: { id: batchId },
    include: {
      rebateRecords: {
        include: {
          order: {
            include: {
              customer: {
                select: { id: true, name: true, phone: true },
              },
            },
          },
          rebateRule: true,
        },
      },
    },
  });

  if (!batch) {
    return apiNotFound("结算批次");
  }

  const isPartner = session.user.role === "PARTNER";
  if (isPartner && batch.partnerId !== session.user.partnerId) {
    return apiForbidden();
  }

  return apiSuccess(batch);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "FINANCE") {
    return apiForbidden();
  }

  const { batchId } = params;
  const body = await request.json();
  const { action } = body;

  const batch = await prisma.settlementBatch.findUnique({
    where: { id: batchId },
    include: {
      rebateRecords: true,
    },
  });

  if (!batch) {
    return apiNotFound("结算批次");
  }

  const now = new Date();
  let updatedBatch;

  if (action === "lock") {
    if (batch.status !== "DRAFT") {
      return apiError("只有草稿状态的结算批次可以锁定");
    }

    updatedBatch = await prisma.$transaction(async (tx) => {
      const updated = await tx.settlementBatch.update({
        where: { id: batchId },
        data: {
          status: "LOCKED",
          lockedAt: now,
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
          action: "SETTLEMENT_LOCKED",
          entity: "SettlementBatch",
          entityId: batchId,
          userId: session.user.id,
          details: `锁定结算批次: ${batch.batchNumber}`,
        },
      });

      return updated;
    });

    return apiSuccess(updatedBatch, "结算批次已锁定，返点记录不可修改");
  } else if (action === "unlock") {
    if (batch.status !== "LOCKED") {
      return apiError("只有锁定状态的结算批次可以解锁");
    }

    updatedBatch = await prisma.$transaction(async (tx) => {
      const updated = await tx.settlementBatch.update({
        where: { id: batchId },
        data: {
          status: "DRAFT",
          lockedAt: null,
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
          action: "SETTLEMENT_UNLOCKED",
          entity: "SettlementBatch",
          entityId: batchId,
          userId: session.user.id,
          details: `解锁结算批次: ${batch.batchNumber}`,
        },
      });

      return updated;
    });

    return apiSuccess(updatedBatch, "结算批次已解锁");
  } else {
    return apiError("无效的操作");
  }
}
