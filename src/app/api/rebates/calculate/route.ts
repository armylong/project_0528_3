import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { apiSuccess, apiError, apiUnauthorized, apiForbidden, apiNotFound } from "@/lib/api";

export async function POST(request: NextRequest) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (session.user.role !== "ADMIN" && session.user.role !== "FINANCE") {
    return apiForbidden();
  }

  const body = await request.json();
  const { orderId } = body;

  if (!orderId) {
    return apiError("订单ID为必填项");
  }

  const order = await prisma.salesOrder.findUnique({
    where: { id: orderId },
    include: {
      partner: true,
    },
  });

  if (!order) {
    return apiNotFound("订单");
  }

  const existingRebate = await prisma.rebateRecord.findUnique({
    where: { orderId },
  });

  if (existingRebate) {
    return apiError("该订单已计算过返点");
  }

  const partnerLevel = order.partner.level;
  const orderAmount = order.totalAmount;

  const rebateRule = await prisma.rebateRule.findFirst({
    where: {
      level: partnerLevel,
      isActive: true,
      minAmount: {
        lte: orderAmount,
      },
    },
    orderBy: {
      level: "desc",
    },
  });

  if (!rebateRule) {
    return apiError("未找到适用的返点规则");
  }

  const rebateAmount = orderAmount.mul(rebateRule.rebateRate);

  const rebateRecord = await prisma.$transaction(async (tx) => {
    const newRebate = await tx.rebateRecord.create({
      data: {
        orderId: order.id,
        partnerId: order.partnerId,
        rebateRuleId: rebateRule.id,
        orderAmount: order.totalAmount,
        rebateRate: rebateRule.rebateRate,
        rebateAmount: rebateAmount,
        status: "CALCULATED",
      },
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
      },
    });

    await tx.auditLog.create({
      data: {
        action: "REBATE_CALCULATED",
        entity: "RebateRecord",
        entityId: newRebate.id,
        userId: session.user.id,
        details: `计算订单返点: ${order.orderNumber}, 返点金额: ${rebateAmount}`,
      },
    });

    return newRebate;
  });

  return apiSuccess(rebateRecord, "返点计算成功");
}
