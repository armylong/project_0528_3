import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { generateBatchNumber } from "@/lib/utils";
import { apiSuccess, apiError, apiUnauthorized, apiForbidden } from "@/lib/api";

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

  const batches = isPartner && partnerId
    ? await prisma.settlementBatch.findMany({
        where: { partnerId },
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
        orderBy: { createdAt: "desc" },
      })
    : await prisma.settlementBatch.findMany({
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
        orderBy: { createdAt: "desc" },
      });

  return apiSuccess(batches);
}

export async function POST(request: NextRequest) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "FINANCE") {
    return apiForbidden();
  }

  const body = await request.json();
  const { partnerId, rebateRecordIds } = body;

  if (!partnerId || !rebateRecordIds || !Array.isArray(rebateRecordIds) || rebateRecordIds.length === 0) {
    return apiError("代理商ID和返点记录ID列表为必填项");
  }

  const rebateRecords = await prisma.rebateRecord.findMany({
    where: {
      id: { in: rebateRecordIds },
      partnerId: partnerId,
      status: "CALCULATED",
      settlementBatchId: null,
    },
  });

  if (rebateRecords.length !== rebateRecordIds.length) {
    return apiError("部分返点记录不存在或已被结算");
  }

  const totalAmount = rebateRecords.reduce((sum, r) => sum.add(r.orderAmount), prisma.Decimal(0));
  const totalRebate = rebateRecords.reduce((sum, r) => sum.add(r.rebateAmount), prisma.Decimal(0));

  const batchNumber = generateBatchNumber();

  const batch = await prisma.$transaction(async (tx) => {
    const newBatch = await tx.settlementBatch.create({
      data: {
        batchNumber,
        partnerId,
        status: "DRAFT",
        totalAmount,
        totalRebate,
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

    await tx.rebateRecord.updateMany({
      where: { id: { in: rebateRecordIds } },
      data: { 
        settlementBatchId: newBatch.id,
        status: "SETTLED",
      },
    });

    await tx.auditLog.create({
      data: {
        action: "SETTLEMENT_CREATED",
        entity: "SettlementBatch",
        entityId: newBatch.id,
        userId: session.user.id,
        details: `创建结算批次: ${batchNumber}, 返点总额: ${totalRebate}`,
      },
    });

    return newBatch;
  });

  return apiSuccess(batch, "结算批次创建成功");
}
