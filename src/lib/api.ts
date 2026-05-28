import { NextResponse } from "next/server";

export function apiSuccess(data: any, message?: string) {
  return NextResponse.json({
    success: true,
    message: message || "操作成功",
    data,
  });
}

export function apiError(error: string, status: number = 400) {
  return NextResponse.json(
    {
      success: false,
      message: error,
      data: null,
    },
    { status }
  );
}

export function apiUnauthorized() {
  return apiError("未授权，请先登录", 401);
}

export function apiForbidden() {
  return apiError("无权限执行此操作", 403);
}

export function apiNotFound(resource: string = "资源") {
  return apiError(`${resource}不存在`, 404);
}
