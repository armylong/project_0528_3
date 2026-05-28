import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { generateOrderNumber } from "@/lib/utils";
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

  const orders = isPartner && partnerId
    ? await prisma.salesOrder.findMany({
        where: { partnerId },
        include: {
          customer: {
            select: { id: true, name: true, phone: true },
          },
          partner: {
            select: { id: true, name: true },
          },
          rebateRecord: true,
        },
        orderBy: { createdAt: "desc" },
      })
    : await prisma.salesOrder.findMany({
        include: {
          customer: {
            select: { id: true, name: true, phone: true },
          },
          partner: {
            select: { id: true, name: true },
          },
          rebateRecord: true,
        },
        orderBy: { createdAt: "desc" },
      });

  return apiSuccess(orders);
}

export async function POST(request: NextRequest) {
  const session = await auth();

  if (!session || !session.user) {
    return apiUnauthorized();
  }

  if (!session.user.partnerId) {
    return apiForbidden();
  }

  const partnerId = session.user.partnerId;
  const body = await request.json();

  const { customerId, productName, quantity, unitPrice } = body;

  if (!customerId || !productName || !quantity || !unitPrice) {
    return apiError("客户ID、产品名称、数量和单价为必填项");
  }

  const customer = await prisma.reportedCustomer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    return apiNotFound("客户");
  }

  if (customer.partnerId !== partnerId) {
    return apiForbidden();
  }

  const now = new Date();
  if (customer.status !== "active" || customer.validTo < now) {
    return apiError("该客户报备已过期或无效");
  }

  const totalAmount = quantity * unitPrice;
  const orderNumber = generateOrderNumber();

  const order = await prisma.$transaction(async (tx) => {
    const newOrder = await tx.salesOrder.create({
      data: {
        orderNumber,
        customerId,
        partnerId,
        productName,
        quantity,
        unitPrice,
        totalAmount,
        status: "SUBMITTED",
      },
      include: {
        customer: {
          select: { id: true, name: true, phone: true },
        },
        partner: {
          select: { id: true, name: true },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        action: "ORDER_SUBMITTED",
        entity: "SalesOrder",
        entityId: newOrder.id,
        userId: session.user.id,
        details: `提交订单: ${orderNumber}, 金额: ${totalAmount}`,
      },
    });

    return newOrder;
  });

  return apiSuccess(order, "订单提交成功");
}
