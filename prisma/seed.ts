import { PrismaClient, Role, OrderStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 开始播种数据...');

  // 清除现有数据
  await prisma.auditLog.deleteMany();
  await prisma.rebateRecord.deleteMany();
  await prisma.settlementBatch.deleteMany();
  await prisma.salesOrder.deleteMany();
  await prisma.reportedCustomer.deleteMany();
  await prisma.user.deleteMany();
  await prisma.partner.deleteMany();
  await prisma.rebateRule.deleteMany();

  console.log('✅ 清除旧数据完成');

  // 创建返点规则
  const rules = await prisma.rebateRule.createMany({
    data: [
      {
        name: '青铜级代理商',
        description: '一级代理商，返点率5%',
        level: 1,
        rebateRate: 0.05,
        minAmount: 0,
        isActive: true,
      },
      {
        name: '白银级代理商',
        description: '二级代理商，返点率8%',
        level: 2,
        rebateRate: 0.08,
        minAmount: 50000,
        isActive: true,
      },
      {
        name: '黄金级代理商',
        description: '三级代理商，返点率10%',
        level: 3,
        rebateRate: 0.10,
        minAmount: 200000,
        isActive: true,
      },
    ],
  });

  console.log('✅ 返点规则创建完成');

  // 创建代理商
  const partner = await prisma.partner.create({
    data: {
      name: '北京创新科技有限公司',
      contactPerson: '张经理',
      phone: '13800138001',
      email: 'contact@bjinnovate.com',
      level: 1,
    },
  });

  console.log('✅ 代理商创建完成');

  // 创建测试账号 - 代理商
  const hashedPasswordPartner = await bcrypt.hash('partner123', 10);
  await prisma.user.create({
    data: {
      email: 'partner@example.com',
      password: hashedPasswordPartner,
      name: '张经理',
      role: Role.PARTNER,
      partnerId: partner.id,
    },
  });

  console.log('✅ 代理商测试账号创建完成 (partner/partner123)');

  // 创建测试账号 - 财务
  const hashedPasswordFinance = await bcrypt.hash('finance123', 10);
  await prisma.user.create({
    data: {
      email: 'finance@example.com',
      password: hashedPasswordFinance,
      name: '李财务',
      role: Role.FINANCE,
    },
  });

  console.log('✅ 财务测试账号创建完成 (finance/finance123)');

  // 创建示例报备客户
  const customer = await prisma.reportedCustomer.create({
    data: {
      name: '北京未来科技有限公司',
      phone: '13900139002',
      email: 'info@futuretech.com',
      company: '北京未来科技有限公司',
      status: 'active',
      validFrom: new Date(),
      validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1年后
      partnerId: partner.id,
    },
  });

  console.log('✅ 示例报备客户创建完成');

  // 创建示例订单
  const order = await prisma.salesOrder.create({
    data: {
      orderNumber: 'ORD-' + Date.now(),
      customerId: customer.id,
      partnerId: partner.id,
      productName: '企业管理系统标准版',
      quantity: 1,
      unitPrice: 50000,
      totalAmount: 50000,
      status: OrderStatus.CONFIRMED,
    },
  });

  console.log('✅ 示例订单创建完成');

  console.log('🎉 所有种子数据创建完成!');
  console.log('');
  console.log('📋 测试账号:');
  console.log('   代理商: partner / partner123');
  console.log('   财务:   finance / finance123');
  console.log('');
  console.log('📊 数据库连接:');
  console.log('   请确保 PostgreSQL 服务已启动');
  console.log('   运行 npm run prisma:migrate 执行迁移');
  console.log('   运行 npm run prisma:seed 播种数据');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
