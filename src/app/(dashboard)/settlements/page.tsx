"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Loader2, Lock, Unlock, CheckCircle, AlertCircle } from "lucide-react";

interface SettlementBatch {
  id: string;
  batchNumber: string;
  status: string;
  totalAmount: number;
  totalRebate: number;
  lockedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  rebateRecords: Array<{
    id: string;
    rebateAmount: number;
    order: {
      orderNumber: string;
      productName: string;
      customer: {
        name: string;
      };
    };
  }>;
}

export default function SettlementsPage() {
  const { data: session } = useSession();
  const [settlements, setSettlements] = useState<SettlementBatch[]>([]);
  const [rebates, setRebates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBatch, setSelectedBatch] = useState<SettlementBatch | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const isFinance = session?.user?.role === "FINANCE" || session?.user?.role === "ADMIN";

  useEffect(() => {
    fetchSettlements();
    fetchRebates();
  }, []);

  const fetchSettlements = async () => {
    try {
      const response = await fetch("/api/settlements");
      const result = await response.json();
      if (result.success) {
        setSettlements(result.data);
      }
    } catch (error) {
      console.error("获取结算批次列表失败:", error);
    }
  };

  const fetchRebates = async () => {
    try {
      const response = await fetch("/api/rebates");
      const result = await response.json();
      if (result.success) {
        setRebates(result.data);
      }
    } catch (error) {
      console.error("获取返点列表失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLock = async (batchId: string, action: "lock" | "unlock") => {
    setActionLoading(batchId);
    try {
      const response = await fetch(`/api/settlements/${batchId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });

      const result = await response.json();

      if (result.success) {
        fetchSettlements();
        if (selectedBatch?.id === batchId) {
          setSelectedBatch(result.data);
        }
      } else {
        alert(result.message || "操作失败");
      }
    } catch (error) {
      alert("操作失败，请重试");
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmPayment = async (batchId: string) => {
    if (!confirm("确认该结算批次已支付？此操作不可撤销。")) {
      return;
    }

    setActionLoading(batchId);
    try {
      const response = await fetch(`/api/settlements/${batchId}/confirm`, {
        method: "POST",
      });

      const result = await response.json();

      if (result.success) {
        fetchSettlements();
        if (selectedBatch?.id === batchId) {
          setSelectedBatch(result.data);
        }
      } else {
        alert(result.message || "确认失败");
      }
    } catch (error) {
      alert("确认失败，请重试");
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (status: string) => {
    const configs: Record<string, { style: string; label: string }> = {
      DRAFT: { style: "bg-slate-100 text-slate-800", label: "草稿" },
      LOCKED: { style: "bg-yellow-100 text-yellow-800", label: "已锁定" },
      PAID: { style: "bg-green-100 text-green-800", label: "已支付" },
    };
    const config = configs[status] || { style: "bg-slate-100 text-slate-800", label: status };
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.style}`}>
        {config.label}
      </span>
    );
  };

  const pendingRebates = rebates.filter((r) => !r.settlementBatchId && r.status === "CALCULATED");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">结算明细</h1>
        <p className="text-slate-500 mt-1">查看结算批次和返点记录</p>
      </div>

      {isFinance && pendingRebates.length > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600" />
                <div>
                  <p className="font-medium text-amber-800">
                    有待结算的返点记录
                  </p>
                  <p className="text-sm text-amber-600">
                    当前有 {pendingRebates.length} 条返点记录等待生成结算批次
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">结算批次列表</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
              </div>
            ) : settlements.length === 0 ? (
              <div className="text-center py-12 text-slate-500">
                暂无结算批次数据
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>批次号</TableHead>
                      <TableHead>订单总额</TableHead>
                      <TableHead>返点总额</TableHead>
                      <TableHead>状态</TableHead>
                      <TableHead>创建时间</TableHead>
                      <TableHead>操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {settlements.map((batch) => (
                      <TableRow
                        key={batch.id}
                        className={selectedBatch?.id === batch.id ? "bg-slate-50" : ""}
                      >
                        <TableCell className="font-mono text-sm cursor-pointer hover:underline"
                          onClick={() => setSelectedBatch(batch)}
                        >
                          {batch.batchNumber}
                        </TableCell>
                        <TableCell>{formatCurrency(batch.totalAmount)}</TableCell>
                        <TableCell className="font-medium text-green-600">
                          {formatCurrency(batch.totalRebate)}
                        </TableCell>
                        <TableCell>{getStatusBadge(batch.status)}</TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {formatDate(batch.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {isFinance && batch.status === "DRAFT" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleLock(batch.id, "lock")}
                                disabled={actionLoading === batch.id}
                              >
                                {actionLoading === batch.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Lock className="w-4 h-4 mr-1" />
                                )}
                                锁定
                              </Button>
                            )}
                            {isFinance && batch.status === "LOCKED" && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleLock(batch.id, "unlock")}
                                  disabled={actionLoading === batch.id}
                                >
                                  {actionLoading === batch.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Unlock className="w-4 h-4 mr-1" />
                                  )}
                                  解锁
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleConfirmPayment(batch.id)}
                                  disabled={actionLoading === batch.id}
                                >
                                  {actionLoading === batch.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <CheckCircle className="w-4 h-4 mr-1" />
                                  )}
                                  确认支付
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {selectedBatch && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">批次详情</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-slate-500">批次号</p>
                <p className="font-mono font-medium">{selectedBatch.batchNumber}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">状态</p>
                {getStatusBadge(selectedBatch.status)}
              </div>
              <div>
                <p className="text-sm text-slate-500">订单总额</p>
                <p className="text-xl font-bold">{formatCurrency(selectedBatch.totalAmount)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">返点总额</p>
                <p className="text-xl font-bold text-green-600">{formatCurrency(selectedBatch.totalRebate)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">创建时间</p>
                <p className="text-sm">{formatDate(selectedBatch.createdAt)}</p>
              </div>
              {selectedBatch.lockedAt && (
                <div>
                  <p className="text-sm text-slate-500">锁定时间</p>
                  <p className="text-sm">{formatDate(selectedBatch.lockedAt)}</p>
                </div>
              )}
              {selectedBatch.paidAt && (
                <div>
                  <p className="text-sm text-slate-500">支付时间</p>
                  <p className="text-sm">{formatDate(selectedBatch.paidAt)}</p>
                </div>
              )}
              <div className="pt-4 border-t">
                <p className="text-sm font-medium mb-3">包含的返点记录 ({selectedBatch.rebateRecords.length} 条)</p>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {selectedBatch.rebateRecords.map((record) => (
                    <div key={record.id} className="p-3 bg-slate-50 rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-sm">{record.order.orderNumber}</p>
                          <p className="text-xs text-slate-500">{record.order.productName}</p>
                          <p className="text-xs text-slate-500">{record.order.customer.name}</p>
                        </div>
                        <p className="font-medium text-green-600">
                          {formatCurrency(record.rebateAmount)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">返点记录列表</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          ) : rebates.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              暂无返点记录数据
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>订单号</TableHead>
                    <TableHead>客户</TableHead>
                    <TableHead>订单金额</TableHead>
                    <TableHead>返点率</TableHead>
                    <TableHead>返点金额</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>结算批次</TableHead>
                    <TableHead>创建时间</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rebates.map((rebate) => (
                    <TableRow key={rebate.id}>
                      <TableCell className="font-mono text-sm">
                        {rebate.order?.orderNumber}
                      </TableCell>
                      <TableCell>{rebate.order?.customer?.name}</TableCell>
                      <TableCell>{formatCurrency(rebate.orderAmount)}</TableCell>
                      <TableCell>{(rebate.rebateRate * 100).toFixed(2)}%</TableCell>
                      <TableCell className="font-medium text-green-600">
                        {formatCurrency(rebate.rebateAmount)}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          rebate.status === "CALCULATED"
                            ? "bg-blue-100 text-blue-800"
                            : rebate.status === "SETTLED"
                            ? "bg-green-100 text-green-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}>
                          {rebate.status === "PENDING" ? "待计算" : rebate.status === "CALCULATED" ? "已计算" : "已结算"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {rebate.settlementBatch ? (
                          <div>
                            <p className="font-mono text-sm">{rebate.settlementBatch.batchNumber}</p>
                            {getStatusBadge(rebate.settlementBatch.status)}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-sm">未结算</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {formatDate(rebate.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
