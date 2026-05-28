"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import { Users, ShoppingCart, DollarSign, Clock } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface StatsData {
  totalCustomers: number;
  totalOrderAmount: number;
  totalRebateAmount: number;
  pendingSettlements: number;
  monthlyOrders: Array<{ month: string; amount: number; count: number }>;
  monthlyRebates: Array<{ month: string; amount: number; count: number }>;
}

const statCards = [
  {
    title: "报备客户数",
    icon: Users,
    key: "totalCustomers",
    format: (value: number) => value.toString(),
    color: "bg-blue-500",
  },
  {
    title: "总订单金额",
    icon: ShoppingCart,
    key: "totalOrderAmount",
    format: formatCurrency,
    color: "bg-emerald-500",
  },
  {
    title: "预计返点总额",
    icon: DollarSign,
    key: "totalRebateAmount",
    format: formatCurrency,
    color: "bg-amber-500",
  },
  {
    title: "待结算批次",
    icon: Clock,
    key: "pendingSettlements",
    format: (value: number) => value.toString(),
    color: "bg-rose-500",
  },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch("/api/dashboard/stats");
      const result = await response.json();
      if (result.success) {
        setStats(result.data);
      }
    } catch (error) {
      console.error("获取统计数据失败:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-slate-500">加载中...</div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-slate-500">暂无数据</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">首页概览</h1>
        <p className="text-slate-500 mt-1">查看您的业务数据和返点统计</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          const value = (stats as any)[card.key];
          return (
            <Card key={card.key}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">{card.title}</p>
                    <p className="text-2xl font-bold text-slate-800 mt-1">
                      {card.format(value)}
                    </p>
                  </div>
                  <div className={`p-3 rounded-lg ${card.color}`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">月度订单趋势</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.monthlyOrders}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), "订单金额"]}
                  />
                  <Legend />
                  <Bar
                    dataKey="amount"
                    name="订单金额"
                    fill="#3b82f6"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">月度返点趋势</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.monthlyRebates}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), "返点金额"]}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="amount"
                    name="返点金额"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={{ fill: "#10b981" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
