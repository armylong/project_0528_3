import { NextRequest } from "next/server";
import { auth } from "@/../../auth";
import prisma from "@/lib/prisma";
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

  const customers = isPartner && partnerId
    ? await prisma.reportedCustomer.findMany({
        where: { partnerId },
        include: {
          partner: {
            select: { id: true, name: true },
          },
          orders: {
            select: { id: true, orderNumber: true, totalAmount: true, status: true },
          },
        },
        orderBy: { createdAt: "desc" },
      })
    : await prisma.reportedCustomer.findMany({
        include: {
          partner: {
            select: { id: true, name: true },
          },
          orders: {
            select: { id: true, orderNumber: true, totalAmount: true, status: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

  return apiSuccess(customers);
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

  const { name, phone, email, company } = body;

  if (!name || !phone) {
    return apiError("客户名称和手机号为必填项");
  }

  const now = new Date();

  const duplicateCustomer = await prisma.reportedCustomer.findFirst({
    where: {
      partnerId,
      OR: [
        { name: name },
        { phone: phone },
      ],
      AND: {
        status: "active",
        validTo: {
          gte: now,
        },
      },
    },
  });

  if (duplicateCustomer) {
    const isNameDuplicate = duplicateCustomer.name === name;
    const isPhoneDuplicate = duplicateCustomer.phone === phone;
    
    let errorMessage = "该客户已在报备有效期内，不可重复报备。";
    if (isNameDuplicate) {
      errorMessage = `客户名称 "${name}" 已在报备有效期内，不可重复报备。`;
    } else if (isPhoneDuplicate) {
      errorMessage = `手机号 "${phone}" 已在报备有效期内，不可重复报备。`;
    }
    
    return apiError(errorMessage, 409);
  }

  const customer = await prisma.reportedCustomer.create({
    data: {
      name,
      phone,
      email: email || null,
      company: company || null,
      status: "active",
      validFrom: now,
      validTo: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000),
      partnerId,
    },
    include: {
      partner: {
        select: { id: true, name: true },
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      action: "CUSTOMER_REPORTED",
      entity: "ReportedCustomer",
      entityId: customer.id,
      userId: session.user.id,
      details: `报备客户: ${name}`,
    },
  });

  return apiSuccess(customer, "客户报备成功");
}
