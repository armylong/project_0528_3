"use client";

import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Users, ShoppingCart, FileText, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles?: string[];
}

const navItems: NavItem[] = [
  {
    label: "首页概览",
    href: "/dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
    roles: ["PARTNER", "FINANCE", "ADMIN"],
  },
  {
    label: "客户报备",
    href: "/customers",
    icon: <Users className="w-5 h-5" />,
    roles: ["PARTNER", "FINANCE", "ADMIN"],
  },
  {
    label: "订单管理",
    href: "/orders",
    icon: <ShoppingCart className="w-5 h-5" />,
    roles: ["PARTNER", "FINANCE", "ADMIN"],
  },
  {
    label: "结算明细",
    href: "/settlements",
    icon: <FileText className="w-5 h-5" />,
    roles: ["PARTNER", "FINANCE", "ADMIN"],
  },
];

export function Navigation({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const pathname = usePathname();

  const userRole = session?.user?.role;
  const userName = session?.user?.name;
  const partnerName = session?.user?.partner?.name;

  const filteredNavItems = navItems.filter((item) => 
    !item.roles || item.roles.includes(userRole || "")
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="w-64 bg-slate-800 text-white flex flex-col">
        <div className="p-6 border-b border-slate-700">
          <h1 className="text-xl font-bold">渠道代理商门户</h1>
          <p className="text-sm text-slate-400 mt-1">返点结算系统</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {filteredNavItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors",
                  isActive
                    ? "bg-slate-700 text-white"
                    : "text-slate-300 hover:bg-slate-700/50 hover:text-white"
                )}
              >
                {item.icon}
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-700">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-slate-600 rounded-full flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{userName}</p>
              <p className="text-xs text-slate-400 truncate">
                {partnerName || userRole}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full text-slate-300 border-slate-600 hover:bg-slate-700 hover:text-white"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <LogOut className="w-4 h-4 mr-2" />
            退出登录
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <div className="p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
