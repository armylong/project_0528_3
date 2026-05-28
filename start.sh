#!/bin/sh

set -e

echo "🚀 启动渠道代理商门户系统..."

# 解析 DATABASE_URL 获取数据库连接信息
# 格式: postgresql://user:password@host:port/dbname
DB_HOST=$(echo "$DATABASE_URL" | sed -E 's/.*@([^:/]+).*/\1/')
DB_PORT=$(echo "$DATABASE_URL" | sed -E 's/.*:([0-9]+)\/.*/\1/')
if [ -z "$DB_PORT" ] || [ "$DB_PORT" = "$DATABASE_URL" ]; then
  DB_PORT=5432
fi

echo "📊 数据库配置: $DB_HOST:$DB_PORT"

# 等待 PostgreSQL 就绪
echo "⏳ 等待 PostgreSQL 服务就绪..."
MAX_RETRIES=30
RETRY_COUNT=0

while ! nc -z "$DB_HOST" "$DB_PORT" 2>/dev/null; do
  RETRY_COUNT=$((RETRY_COUNT + 1))
  if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
    echo "❌ PostgreSQL 服务在 $MAX_RETRIES 秒内未就绪，放弃等待"
    exit 1
  fi
  echo "   PostgreSQL 未就绪 ($RETRY_COUNT/$MAX_RETRIES)，等待中..."
  sleep 1
done

echo "✅ PostgreSQL 服务已就绪"

# 等待数据库完全启动（额外等待）
sleep 2

# 生成 Prisma Client
echo "🔄 生成 Prisma Client..."
npx prisma generate

# 检查是否有迁移记录
echo "📊 检查数据库状态..."

# 尝试运行迁移（使用 deploy，非交互式）
echo "📊 执行数据库迁移..."
if npx prisma migrate deploy 2>&1; then
  echo "✅ 迁移执行成功"
else
  echo "⚠️  迁移执行失败，尝试使用 db push 创建表结构..."
  npx prisma db push --accept-data-loss
  echo "✅ 表结构创建成功"
fi

# 执行种子数据
echo "🌱 播种测试数据..."
if npx prisma db seed 2>&1; then
  echo "✅ 测试数据播种成功"
else
  echo "⚠️  种子数据执行失败（可能已存在），继续启动..."
fi

echo ""
echo "🎉 数据库初始化完成！"
echo ""
echo "📋 测试账号："
echo "   代理商: partner@example.com / partner123"
echo "   财务:   finance@example.com / finance123"
echo ""
echo "🌐 访问地址: http://localhost:3000"
echo ""

# 启动 Next.js 开发服务器
echo "🚀 启动 Next.js 开发服务器..."
exec npm run dev
