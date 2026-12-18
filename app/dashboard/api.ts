import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

export type DashboardSummaryParams = {
  from?: string;
  to?: string;
  kitchenId?: string;
};

export type DashboardPurchaseOrderSummary = {
  activeCount: number;
};

export type DashboardReceiptSummary = {
  count: number;
};

export type DashboardInvoiceReviewSummary = {
  count: number;
};

export type DashboardGoodsReceiptSummary = {
  id: string;
  grnNumber: string;
  receivedAt: string;
  status: string;
  purchaseOrderNumber?: string;
  kitchenName?: string;
};

export type DashboardInvoiceSummary = {
  id: string;
  invoiceNumber: string;
  partnerName: string;
  totalAmount: number;
  currencyCode: string;
  status: string;
  invoiceDate: string;
};

export type DashboardCurrencyTotal = {
  amount: number;
  currencyCode: string;
};

/** Response contract for GET /api/dashboard/summary. */
export type DashboardSummary = {
  purchaseOrders: DashboardPurchaseOrderSummary;
  recentGoodsReceipts: DashboardGoodsReceiptSummary[];
  receipts: DashboardReceiptSummary;
  invoicesToReview: DashboardInvoiceSummary[];
  invoices: DashboardInvoiceReviewSummary;
  totalBilled: DashboardCurrencyTotal[];
  payments: DashboardCurrencyTotal[];
};

type DashboardSummaryResponse = {
  data: DashboardSummary;
  meta?: {
    requestId?: string;
  };
};

export async function getDashboardSummary(
  params: DashboardSummaryParams,
  signal?: AbortSignal,
): Promise<DashboardSummary> {
  const response = await apiClient.get<DashboardSummaryResponse>(
    "/dashboard/summary",
    { params, signal },
  );

  return response.data.data;
}

export function useDashboardSummary(params: DashboardSummaryParams) {
  return useQuery({
    enabled: Boolean(params.from && params.to),
    queryKey: ["dashboard", "summary", params],
    queryFn: ({ signal }) => getDashboardSummary(params, signal),
  });
}
