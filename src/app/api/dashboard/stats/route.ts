import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
import { apiSuccess, apiUnauthorized, apiForbidden } from "@/lib/api";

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

  const customerCount = isPartner && partnerId
    ? await prisma.reportedCustomer.count({
        where: { partnerId },
      })
    : await prisma.reportedCustomer.count();

  const orderTotal = isPartner && partnerId
    ? await prisma.salesOrder.aggregate({
        where: { partnerId },
        _sum: { totalAmount: true },
      })
    : await prisma.salesOrder.aggregate({
        _sum: { totalAmount: true },
      });

  const rebateTotal = isPartner && partnerId
    ? await prisma.rebateRecord.aggregate({
        where: { partnerId },
        _sum: { rebateAmount: true },
      })
    : await prisma.rebateRecord.aggregate({
        _sum: { rebateAmount: true },
      });

  const pendingSettlements = isPartner && partnerId
    ? await prisma.settlementBatch.count({
        where: { 
          partnerId,
          OR: [
            { status: "DRAFT" },
            { status: "LOCKED" }
          ]
        },
      })
    : await prisma.settlementBatch.count({
        where: {
          OR: [
            { status: "DRAFT" },
            { status: "LOCKED" }
          ]
        },
      });

  const monthlyOrders = isPartner && partnerId
    ? await prisma.salesOrder.groupBy({
        by: ["createdAt"],
        where: { 
          partnerId,
          createdAt: {
            gte: new Date(new Date().setMonth(new Date().getMonth() - 6))
          }
        },
        _sum: { totalAmount: true },
        _count: true,
      })
    : await prisma.salesOrder.groupBy({
        by: ["createdAt"],
        where: {
          createdAt: {
            gte: new Date(new Date().setMonth(new Date().getMonth() - 6))
          }
        },
        _sum: { totalAmount: true },
        _count: true,
      });

  const monthlyRebates = isPartner && partnerId
    ? await prisma.rebateRecord.groupBy({
        by: ["createdAt"],
        where: { 
          partnerId,
          createdAt: {
            gte: new Date(new Date().setMonth(new Date().getMonth() - 6))
          }
        },
        _sum: { rebateAmount: true },
        _count: true,
      })
    : await prisma.rebateRecord.groupBy({
        by: ["createdAt"],
        where: {
          createdAt: {
            gte: new Date(new Date().setMonth(new Date().getMonth() - 6))
          }
        },
        _sum: { rebateAmount: true },
        _count: true,
      });

  return apiSuccess({
    totalCustomers: customerCount,
    totalOrderAmount: orderTotal._sum.totalAmount || 0,
    totalRebateAmount: rebateTotal._sum.rebateAmount || 0,
    pendingSettlements,
    monthlyOrders: monthlyOrders.map(item => ({
      month: item.createdAt.toLocaleString('zh-CN', { month: 'short' }),
      amount: item._sum.totalAmount,
      count: item._count,
    })),
    monthlyRebates: monthlyRebates.map(item => ({
      month: item.createdAt.toLocaleString('zh-CN', { month: 'short' }),
      amount: item._sum.rebateAmount,
      count: item._count,
    })),
  });
}
