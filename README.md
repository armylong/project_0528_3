# 渠道代理商门户与返点结算系统 (MVP)

企业级渠道代理商管理与返点结算平台，实现"代理商报备客户 -> 提交订单 -> 系统计算返点 -> 财务确认结算"的核心闭环。

## 技术栈

- **Next.js 14** - React 全栈框架
- **TypeScript** - 类型安全
- **Tailwind CSS** - 样式框架
- **shadcn/ui** - UI 组件库
- **Prisma** - ORM
- **PostgreSQL** - 数据库
- **NextAuth.js** - 身份认证
- **Docker Compose** - 容器化部署

## 核心功能

### 业务流程
1. **客户报备** - 代理商报备客户，支持防重复校验
2. **订单提交** - 基于报备客户提交订单
3. **返点计算** - 系统根据规则自动计算返点
4. **结算批次** - 财务生成结算批次
5. **确认支付** - 财务锁定并确认结算

### 企业级特征
- **客户报备防重复** - 同一客户名称或手机号在有效期内不可重复报备
- **结算锁定状态机** - 结算状态为 draft → locked → paid，locked 后不能修改返点记录

### 页面
1. **首页概览** - 展示报备数、订单额、预计返点图表
2. **客户报备** - 报备新客户，查看报备列表
3. **订单管理** - 提交新订单，查看订单列表
4. **结算明细** - 查看结算批次和返点记录

## 快速启动

### 方式一：Docker Compose (推荐)

1. 启动服务：
```bash
docker-compose up -d
```

2. 访问应用：
```
http://localhost:3000
```

3. 停止服务：
```bash
docker-compose down
```

### 方式二：本地开发

1. 安装依赖：
```bash
npm install
```

2. 启动 PostgreSQL（需要本地安装或使用 Docker）：
```bash
docker run -d \
  --name partner-portal-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=partner_portal \
  -p 5432:5432 \
  postgres:15-alpine
```

3. 复制环境变量：
```bash
cp .env.example .env
```

4. 执行数据库迁移：
```bash
npx prisma migrate dev --name init
```

5. 播种测试数据：
```bash
npx prisma db seed
```

6. 启动开发服务器：
```bash
npm run dev
```

7. 访问应用：
```
http://localhost:3000
```

## 测试账号

| 角色 | 邮箱 | 密码 | 说明 |
|------|------|------|------|
| 代理商 | partner@example.com | partner123 | 可报备客户、提交订单、查看数据 |
| 财务 | finance@example.com | finance123 | 可计算返点、生成结算批次、确认支付 |

## 验收步骤

### 1. 代理商报备客户成功

1. 使用代理商账号登录 (`partner@example.com` / `partner123`)
2. 点击左侧菜单「客户报备」
3. 点击「新增报备」按钮
4. 填写客户信息：
   - 客户名称：测试客户 A
   - 手机号：13800138001
   - 邮箱：customer-a@example.com
5. 点击「提交报备」
6. 验证：报备列表中显示新增的客户记录

### 2. 重复报备被拒绝

1. 在「客户报备」页面再次点击「新增报备」
2. 填写相同的客户信息：
   - 客户名称：测试客户 A
   - 手机号：13800138002 (不同手机号)
3. 点击「提交报备」
4. 验证：系统提示「客户名称 "测试客户 A" 已在报备有效期内，不可重复报备」

### 3. 提交订单后生成返点

**代理商角色：**
1. 使用代理商账号登录
2. 点击左侧菜单「订单管理」
3. 点击「提交订单」按钮
4. 选择刚才报备的客户「测试客户 A」
5. 填写订单信息：
   - 产品名称：企业管理系统标准版
   - 数量：1
   - 单价：50000
6. 点击「提交订单」
7. 验证：订单列表中显示新增的订单记录

**财务角色（计算返点）：**
1. 使用财务账号登录 (`finance@example.com` / `finance123`)
2. 调用 API 计算返点（参见下方 API 示例）
3. 验证：返点记录中新增一条记录，返点金额为 2500 (50000 * 5%)

### 4. 财务生成并锁定结算批次

1. 使用财务账号登录
2. 调用 API 生成结算批次（参见下方 API 示例）
3. 验证：结算批次列表中新增一条记录，状态为「草稿」
4. 点击「锁定」按钮
5. 验证：状态变为「已锁定」，锁定时间显示

### 5. 锁定后修改返点被拒绝

1. 尝试调用修改返点的 API
2. 验证：系统拒绝操作，提示「结算批次已锁定，不可修改」

## API 接口示例

### 认证

**登录**
```
POST /api/auth/callback/credentials
Content-Type: application/x-www-form-urlencoded

email=partner@example.com&password=partner123
```

**当前用户信息**
```
GET /api/users/me
Authorization: Bearer <token>
```

### 首页统计

```
GET /api/dashboard/stats
```

### 客户报备

**报备列表**
```
GET /api/customers
```

**新增报备**
```
POST /api/customers
Content-Type: application/json

{
  "name": "测试客户 A",
  "phone": "13800138001",
  "email": "customer-a@example.com",
  "company": "测试公司"
}
```

### 订单管理

**订单列表**
```
GET /api/orders
```

**提交订单**
```
POST /api/orders
Content-Type: application/json

{
  "customerId": "<客户ID>",
  "productName": "企业管理系统标准版",
  "quantity": 1,
  "unitPrice": 50000
}
```

### 返点管理

**返点列表**
```
GET /api/rebates
```

**计算返点** (财务角色)
```
POST /api/rebates/calculate
Content-Type: application/json

{
  "orderId": "<订单ID>"
}
```

### 结算管理

**结算批次列表**
```
GET /api/settlements
```

**生成结算批次** (财务角色)
```
POST /api/settlements
Content-Type: application/json

{
  "partnerId": "<代理商ID>",
  "rebateRecordIds": ["<返点记录ID1>", "<返点记录ID2>"]
}
```

**结算批次详情**
```
GET /api/settlements/<batchId>
```

**锁定/解锁结算批次** (财务角色)
```
PATCH /api/settlements/<batchId>
Content-Type: application/json

{
  "action": "lock"  // 或 "unlock"
}
```

**确认支付** (财务角色)
```
POST /api/settlements/<batchId>/confirm
```

### 审计日志

**审计列表** (财务/管理员)
```
GET /api/audit?limit=50
```

## 数据库设计

### 核心表结构

1. **users** - 用户表
   - 存储系统用户（代理商、财务、管理员）
   - 支持角色权限控制

2. **partners** - 代理商表
   - 存储代理商基本信息
   - 支持等级体系

3. **reported_customers** - 报备客户表
   - 存储报备的客户信息
   - 唯一约束：(name, partnerId), (phone, partnerId)
   - 支持有效期校验

4. **sales_orders** - 销售订单表
   - 存储订单信息
   - 关联报备客户和代理商

5. **rebate_rules** - 返点规则表
   - 存储返点规则配置
   - 基于代理商等级的返点率

6. **rebate_records** - 返点记录表
   - 存储每条订单的返点计算结果
   - 关联订单和结算批次

7. **settlement_batches** - 结算批次表
   - 存储结算批次信息
   - 状态机：DRAFT → LOCKED → PAID

8. **audit_logs** - 审计日志表
   - 存储关键操作的审计记录

## 项目结构

```
next-prisma-mvp/
├── prisma/
│   ├── schema.prisma    # 数据库模型
│   └── seed.ts          # 测试数据
├── src/
│   ├── app/
│   │   ├── (dashboard)/ # 仪表板页面
│   │   │   ├── dashboard/   # 首页概览
│   │   │   ├── customers/   # 客户报备
│   │   │   ├── orders/      # 订单管理
│   │   │   ├── settlements/ # 结算明细
│   │   │   └── layout.tsx   # 仪表板布局
│   │   ├── api/         # API 接口
│   │   │   ├── auth/        # 认证
│   │   │   ├── audit/       # 审计日志
│   │   │   ├── dashboard/   # 首页统计
│   │   │   ├── customers/   # 客户报备
│   │   │   ├── orders/      # 订单管理
│   │   │   ├── rebates/     # 返点管理
│   │   │   ├── settlements/ # 结算管理
│   │   │   └── users/       # 用户信息
│   │   ├── login/       # 登录页面
│   │   ├── globals.css  # 全局样式
│   │   └── layout.tsx   # 根布局
│   ├── components/
│   │   ├── ui/          # shadcn/ui 组件
│   │   └── Navigation.tsx # 导航组件
│   └── lib/
│       ├── prisma.ts    # Prisma 客户端
│       ├── api.ts       # API 工具函数
│       └── utils.ts     # 工具函数
├── auth.ts              # NextAuth 配置
├── middleware.ts        # Next.js 中间件
├── next-auth.d.ts       # 类型扩展
├── next.config.mjs      # Next.js 配置
├── tailwind.config.ts   # Tailwind 配置
├── tsconfig.json        # TypeScript 配置
├── Dockerfile           # Docker 构建文件
├── docker-compose.yml   # Docker Compose 配置
├── package.json         # 依赖配置
└── README.md            # 项目文档
```

## 注意事项

1. **生产环境**：请修改 `NEXTAUTH_SECRET` 环境变量为安全的随机字符串
2. **数据库**：生产环境请使用强密码和适当的访问控制
3. **日志**：生产环境建议配置日志收集和监控
4. **审计**：关键操作已记录审计日志，建议定期审查

## 许可证

MIT License
