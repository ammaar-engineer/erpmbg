import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

export type MenuPlanStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "ACTIVE" | "COMPLETED";

export type MenuPlanItem = {
  id: string;
  serviceDate: string;
  recipeId: string;
  recipeName: string;
  plannedServings: number;
  estimatedCostPerServing: number | null;
  nutritionSnapshot: unknown;
  allergenNotes: string | null;
};

export type MenuPlan = {
  id: string;
  name: string;
  periodStart: string;
  periodEnd: string;
  status: MenuPlanStatus;
  estimatedTotalCost: number | null;
  createdAt: string;
  updatedAt: string;
  kitchen: { id: string; name: string };
  itemCount: number;
  items: MenuPlanItem[];
};

export type MenuPlanListParams = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: MenuPlanStatus;
  kitchenId?: string;
  from?: string;
  to?: string;
};

type MenuPlanListResponse = {
  data: MenuPlan[];
  meta: { page: number; pageSize: number; total: number; requestId: string };
  included?: {
    kitchens: Array<{ id: string; name: string }>;
    statusCounts: Partial<Record<MenuPlanStatus, number>>;
  };
};

type MenuPlanResponse = { data: MenuPlan; meta: { requestId: string } };

export type CreateMenuPlanInput = {
  name: string;
  kitchenId: string;
  periodStart: string;
  periodEnd: string;
  items?: Array<{
    serviceDate: string;
    recipeId: string;
    plannedServings: number;
    allergenNotes?: string | null;
  }>;
};

export const menuPlanKeys = {
  all: ["menu-plans"] as const,
  list: (params: MenuPlanListParams) => [...menuPlanKeys.all, "list", params] as const,
};

export async function getMenuPlans(params: MenuPlanListParams = {}, signal?: AbortSignal) {
  const response = await apiClient.get<MenuPlanListResponse>("/menu-plans", { params, signal });
  return response.data;
}

export async function createMenuPlan(input: CreateMenuPlanInput) {
  const response = await apiClient.post<MenuPlanResponse>("/menu-plans", input);
  return response.data;
}

export function useMenuPlans(params: MenuPlanListParams) {
  return useQuery({
    queryKey: menuPlanKeys.list(params),
    queryFn: ({ signal }) => getMenuPlans(params, signal),
    placeholderData: (previous) => previous,
  });
}

export function useCreateMenuPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMenuPlan,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: menuPlanKeys.all }),
  });
}
