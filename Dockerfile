FROM node:20-alpine

# 设置工作目录
WORKDIR /app

# 安装必要的系统依赖
# - libc6-compat: 用于 Prisma
# - netcat-openbsd: 用于检查数据库端口
RUN apk add --no-cache libc6-compat netcat-openbsd

# 复制 package 文件
COPY package.json ./

# 安装依赖（使用 npm install 而不是 npm ci，因为没有 package-lock.json）
RUN npm install

# 复制所有项目文件
COPY . .

# 生成 Prisma Client（此时需要 schema 存在）
RUN npx prisma generate

# 给启动脚本执行权限
RUN chmod +x start.sh

# 暴露端口
EXPOSE 3000

# 设置环境变量
ENV NODE_ENV=development
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# 启动命令
CMD ["./start.sh"]
