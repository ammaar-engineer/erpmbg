import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

export type PurchaseOrderStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "SENT" | "CONFIRMED" | "PARTIAL" | "COMPLETED" | "CANCELLED";
export type PurchaseOrderItem = {
  id: string;
  descriptionSnapshot: string;
  specificationSnapshot: string | null;
  orderedQuantity: number;
  unitSnapshot: string;
  unitPrice: number;
  lineTotal: number;
  notes: string | null;
};
export type PurchaseOrder = {
  id: string;
  organizationId: string;
  kitchenId: string;
  partnerId: string;
  poNumber: string;
  orderedAt: string;
  expectedDeliveryAt: string | null;
  status: PurchaseOrderStatus;
  currencyCode: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  notes: string | null;
  createdAt: string;
  kitchen: { id: string; name: string };
  partner: { id: string; type: "COOPERATIVE" | "SUPPLIER" | "FARMER"; name: string };
  itemCount: number;
  items: PurchaseOrderItem[];
};
export type ProcurementListParams = { page?: number; pageSize?: number; q?: string; status?: PurchaseOrderStatus; kitchenId?: string; partnerId?: string; from?: string; to?: string };
type ProcurementListResponse = {
  data: PurchaseOrder[];
  meta: { page: number; pageSize: number; total: number; requestId: string };
  included: {
    kitchens: Array<{ id: string; name: string }>;
    partners: Array<{ id: string; type: "COOPERATIVE" | "SUPPLIER" | "FARMER"; name: string }>;
    statusCounts: Partial<Record<PurchaseOrderStatus, { count: number; totalAmount: number }>>;
  };
};
type PurchaseOrderResponse = { data: PurchaseOrder; meta: { requestId: string } };
export type CreatePurchaseOrderInput = {
  kitchenId: string;
  partnerId: string;
  expectedDeliveryAt: string;
  notes?: string;
  items: Array<{ ingredientId?: string | null; description: string; specification?: string | null; quantity: number; unit: string; unitPrice: number; notes?: string | null }>;
};

export const purchaseOrderKeys = {
  all: ["purchase-orders"] as const,
  list: (params: ProcurementListParams) => [...purchaseOrderKeys.all, "list", params] as const,
};

export async function getPurchaseOrders(params: ProcurementListParams = {}, signal?: AbortSignal) {
  const response = await apiClient.get<ProcurementListResponse>("/purchase-orders", { params, signal });
  return response.data;
}
export async function createPurchaseOrder(input: CreatePurchaseOrderInput) {
  const response = await apiClient.post<PurchaseOrderResponse>("/purchase-orders", input);
  return response.data;
}
export function usePurchaseOrders(params: ProcurementListParams) {
  return useQuery({ queryKey: purchaseOrderKeys.list(params), queryFn: ({ signal }) => getPurchaseOrders(params, signal), placeholderData: (previous) => previous });
}
export function useCreatePurchaseOrder() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: createPurchaseOrder, onSuccess: () => queryClient.invalidateQueries({ queryKey: purchaseOrderKeys.all }) });
}
