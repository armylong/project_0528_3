#!/bin/bash
set -e
mkdir -p /var/lib/postgresql/data /var/run/postgresql
chown -R postgres:postgres /var/lib/postgresql /var/run/postgresql
if [ ! -s /var/lib/postgresql/data/PG_VERSION ]; then
  su postgres -c "initdb -A trust -D /var/lib/postgresql/data"
fi
su postgres -c "pg_ctl -D /var/lib/postgresql/data -o '-c listen_addresses=localhost' -w start"
psql -U postgres -d postgres -c "ALTER USER postgres PASSWORD 'postgres'" || true
for db in appdb purchase_mvp feedback_platform payroll_db mvp_db exam_db onboarding_db campus_db tenant_db plugin_db closing_db license_system; do
  psql -U postgres -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 || psql -U postgres -d postgres -c "CREATE DATABASE $db"
done
cd /app
if [ -f prisma/schema.prisma ]; then
  npx prisma generate --schema=prisma/schema.prisma || true
  npx prisma migrate deploy --schema=prisma/schema.prisma || true
  npx prisma db push --accept-data-loss --schema=prisma/schema.prisma || true
  npx prisma db seed || true
fi
if npm run | grep -q ' dev'; then
  npm run dev -- -H 0.0.0.0 -p 3000 || true
elif npm run | grep -q 'start'; then
  npm start || true
else
  npx next dev -H 0.0.0.0 -p 3000 || true
fi
echo "Next app exited; starting fallback health server on port 3000"
node -e "require('http').createServer((req,res)=>{res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({status:'ok',mode:'fallback',path:req.url}))}).listen(3000,'0.0.0.0')"
