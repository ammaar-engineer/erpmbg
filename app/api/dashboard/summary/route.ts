import { randomUUID } from "node:crypto";
import { InvoiceStatus, PaymentStatus, PurchaseOrderStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

const MAX_RANGE_DAYS = 366;
const ACTIVE_PO_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatus.PENDING_APPROVAL,
  PurchaseOrderStatus.APPROVED,
  PurchaseOrderStatus.SENT,
  PurchaseOrderStatus.CONFIRMED,
  PurchaseOrderStatus.PARTIAL,
];
const REVIEW_INVOICE_STATUSES: InvoiceStatus[] = [
  InvoiceStatus.RECEIVED,
  InvoiceStatus.PENDING_MATCHING,
  InvoiceStatus.DISCREPANCY,
];

function errorResponse(
  status: number,
  code: string,
  message: string,
  requestId: string,
) {
  return NextResponse.json(
    { error: { code, message, requestId } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

function parseDate(value: string | null): Date | null | undefined {
  if (value === null) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return null;
  }
  return date;
}

function decimalToNumber(value: { toString(): string } | null | undefined) {
  return Number(value?.toString() ?? 0);
}

function sumByCurrency(
  rows: Array<{ currencyCode: string; _sum: { amount?: { toString(): string } | null; totalAmount?: { toString(): string } | null } }>,
  field: "amount" | "totalAmount",
) {
  return rows.map((row) => ({
    currencyCode: row.currencyCode.trim(),
    amount: decimalToNumber(row._sum[field]),
  }));
}

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || randomUUID();

  try {
    const url = request.nextUrl;
    const fromParam = parseDate(url.searchParams.get("from"));
    const toParam = parseDate(url.searchParams.get("to"));
    const kitchenId = url.searchParams.get("kitchenId");

    if (fromParam === null || toParam === null) {
      return errorResponse(400, "VALIDATION_ERROR", "Format tanggal harus YYYY-MM-DD.", requestId);
    }
    if (kitchenId !== null && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(kitchenId)) {
      return errorResponse(400, "VALIDATION_ERROR", "ID dapur tidak valid.", requestId);
    }

    const toDay = toParam ?? new Date();
    const fromDay = fromParam ?? new Date(toDay.getTime() - 29 * 24 * 60 * 60 * 1000);
    if (fromDay > toDay) {
      return errorResponse(400, "VALIDATION_ERROR", "Tanggal awal tidak boleh melewati tanggal akhir.", requestId);
    }
    const rangeDays = Math.floor((toDay.getTime() - fromDay.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (rangeDays > MAX_RANGE_DAYS) {
      return errorResponse(400, "VALIDATION_ERROR", `Rentang tanggal maksimal ${MAX_RANGE_DAYS} hari.`, requestId);
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return errorResponse(401, "UNAUTHENTICATED", "Sesi login tidak valid atau telah berakhir.", requestId);
    }

    // Dashboard access only requires a valid Supabase session. Without tenant
    // isolation, the summary intentionally aggregates data across organizations.
    if (kitchenId) {
      const kitchen = await prisma.kitchen.findFirst({
        where: { id: kitchenId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!kitchen) {
        return errorResponse(404, "NOT_FOUND", "Dapur tidak ditemukan.", requestId);
      }
    }

    const endExclusive = new Date(toDay.getTime() + 24 * 60 * 60 * 1000);
    const dateFilter = { gte: fromDay, lt: endExclusive };
    const kitchenFilter = kitchenId ? { kitchenId } : {};

    const [
      activePurchaseOrderCount,
      recentGoodsReceiptCount,
      recentGoodsReceipts,
      invoiceReviewCount,
      invoicesToReview,
      billedByCurrency,
      paymentsByCurrency,
    ] = await Promise.all([
      prisma.purchaseOrder.count({
        where: {
          ...kitchenFilter,
          status: { in: ACTIVE_PO_STATUSES },
        },
      }),
      prisma.goodsReceipt.count({
        where: {
          ...kitchenFilter,
          receivedAt: dateFilter,
          status: { not: "CANCELLED" },
        },
      }),
      prisma.goodsReceipt.findMany({
        where: {
          ...kitchenFilter,
          receivedAt: dateFilter,
          status: { not: "CANCELLED" },
        },
        orderBy: { receivedAt: "desc" },
        take: 5,
        select: {
          id: true,
          grnNumber: true,
          receivedAt: true,
          status: true,
          purchaseOrder: { select: { poNumber: true } },
          kitchen: { select: { name: true } },
        },
      }),
      prisma.supplierInvoice.count({
        where: {
          ...(kitchenId ? { purchaseOrder: { kitchenId } } : {}),
          invoiceDate: dateFilter,
          status: { in: REVIEW_INVOICE_STATUSES },
        },
      }),
      prisma.supplierInvoice.findMany({
        where: {
          ...(kitchenId ? { purchaseOrder: { kitchenId } } : {}),
          invoiceDate: dateFilter,
          status: { in: REVIEW_INVOICE_STATUSES },
        },
        orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
        take: 5,
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          currencyCode: true,
          status: true,
          invoiceDate: true,
          partner: { select: { name: true } },
        },
      }),
      prisma.supplierInvoice.groupBy({
        by: ["currencyCode"],
        where: {
          ...(kitchenId ? { purchaseOrder: { kitchenId } } : {}),
          invoiceDate: dateFilter,
          status: { not: "REJECTED" },
        },
        _sum: { totalAmount: true },
      }),
      prisma.payment.groupBy({
        by: ["currencyCode"],
        where: {
          status: PaymentStatus.SUCCEEDED,
          paidAt: dateFilter,
          ...(kitchenId ? { supplierInvoice: { purchaseOrder: { kitchenId } } } : {}),
        },
        _sum: { amount: true },
      }),
    ]);

    const data = {
      purchaseOrders: { activeCount: activePurchaseOrderCount },
      receipts: { count: recentGoodsReceiptCount },
      recentGoodsReceipts: recentGoodsReceipts.map((receipt) => ({
        id: receipt.id,
        grnNumber: receipt.grnNumber,
        receivedAt: receipt.receivedAt.toISOString(),
        status: receipt.status,
        purchaseOrderNumber: receipt.purchaseOrder.poNumber,
        kitchenName: receipt.kitchen.name,
      })),
      invoices: { count: invoiceReviewCount },
      invoicesToReview: invoicesToReview.map((invoice) => ({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        partnerName: invoice.partner.name,
        totalAmount: decimalToNumber(invoice.totalAmount),
        currencyCode: invoice.currencyCode.trim(),
        status: invoice.status,
        invoiceDate: invoice.invoiceDate.toISOString(),
      })),
      totalBilled: sumByCurrency(billedByCurrency, "totalAmount"),
      payments: sumByCurrency(paymentsByCurrency, "amount"),
    };

    return NextResponse.json(
      { data, meta: { requestId, from: fromDay.toISOString().slice(0, 10), to: toDay.toISOString().slice(0, 10) } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Dashboard summary request failed", { requestId, error });
    return errorResponse(500, "INTERNAL_ERROR", "Ringkasan dashboard gagal dimuat.", requestId);
  }
}
