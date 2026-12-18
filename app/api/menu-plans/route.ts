import { randomUUID } from "node:crypto";
import { MenuPlanStatus, Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 100;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = new Set(Object.values(MenuPlanStatus));

const planSelect = {
  id: true,
  name: true,
  periodStart: true,
  periodEnd: true,
  status: true,
  estimatedTotalCost: true,
  createdAt: true,
  updatedAt: true,
  kitchen: { select: { id: true, name: true } },
  _count: { select: { items: true } },
  items: {
    select: {
      id: true,
      serviceDate: true,
      recipeId: true,
      plannedServings: true,
      estimatedCostPerServing: true,
      nutritionSnapshot: true,
      allergenNotes: true,
      recipe: { select: { name: true } },
    },
    orderBy: { serviceDate: "asc" as const },
  },
} satisfies Prisma.MenuPlanSelect;

function jsonError(status: number, code: string, message: string, requestId: string, fieldErrors?: Record<string, string>) {
  return NextResponse.json(
    { error: { code, message, ...(fieldErrors ? { fieldErrors } : {}), requestId } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function serializePlan<T extends {
  id: string;
  name: string;
  periodStart: Date;
  periodEnd: Date;
  status: MenuPlanStatus;
  estimatedTotalCost: Prisma.Decimal | null;
  createdAt: Date;
  updatedAt: Date;
  kitchen: { id: string; name: string };
  _count: { items: number };
  items: Array<{
    id: string;
    serviceDate: Date;
    recipeId: string;
    plannedServings: number;
    estimatedCostPerServing: Prisma.Decimal | null;
    nutritionSnapshot: Prisma.JsonValue | null;
    allergenNotes: string | null;
    recipe: { name: string };
  }>;
}>(plan: T) {
  return {
    id: plan.id,
    name: plan.name,
    periodStart: plan.periodStart.toISOString().slice(0, 10),
    periodEnd: plan.periodEnd.toISOString().slice(0, 10),
    status: plan.status,
    estimatedTotalCost: plan.estimatedTotalCost?.toNumber() ?? null,
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString(),
    kitchen: plan.kitchen,
    itemCount: plan._count.items,
    items: plan.items.map((item) => ({
      id: item.id,
      serviceDate: item.serviceDate.toISOString().slice(0, 10),
      recipeId: item.recipeId,
      recipeName: item.recipe.name,
      plannedServings: item.plannedServings,
      estimatedCostPerServing: item.estimatedCostPerServing?.toNumber() ?? null,
      nutritionSnapshot: item.nutritionSnapshot,
      allergenNotes: item.allergenNotes,
    })),
  };
}

async function requireAuthenticatedUser(requestId: string) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { response: jsonError(401, "UNAUTHENTICATED", "Sesi login tidak valid atau telah berakhir.", requestId) };
  return { user };
}

/** List menu plans. With organization selection intentionally out of scope, this returns all organizations. */
export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || randomUUID();
  const auth = await requireAuthenticatedUser(requestId);
  if (auth.response) return auth.response;

  const params = request.nextUrl.searchParams;
  const pageValue = params.get("page") ?? "1";
  const pageSizeValue = params.get("pageSize") ?? String(PAGE_SIZE_DEFAULT);
  const page = Number(pageValue);
  const pageSize = Number(pageSizeValue);
  const status = params.get("status");
  const kitchenId = params.get("kitchenId");
  const fromValue = params.get("from");
  const toValue = params.get("to");
  const q = params.get("q")?.trim();
  const from = fromValue === null ? undefined : parseDate(fromValue);
  const to = toValue === null ? undefined : parseDate(toValue);

  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > PAGE_SIZE_MAX) {
    return jsonError(400, "VALIDATION_ERROR", `page harus >= 1 dan pageSize harus antara 1–${PAGE_SIZE_MAX}.`, requestId);
  }
  if (status && !STATUSES.has(status as MenuPlanStatus)) {
    return jsonError(400, "VALIDATION_ERROR", "Status rencana menu tidak valid.", requestId);
  }
  if (kitchenId && !UUID_PATTERN.test(kitchenId)) {
    return jsonError(400, "VALIDATION_ERROR", "ID dapur tidak valid.", requestId);
  }
  if ((fromValue !== null && !from) || (toValue !== null && !to)) {
    return jsonError(400, "VALIDATION_ERROR", "Tanggal harus berformat YYYY-MM-DD dan valid.", requestId);
  }
  if (from && to && from > to) {
    return jsonError(400, "VALIDATION_ERROR", "Tanggal awal tidak boleh melewati tanggal akhir.", requestId);
  }
  if (q && q.length > 120) {
    return jsonError(400, "VALIDATION_ERROR", "Kata pencarian maksimal 120 karakter.", requestId);
  }

  try {
    const where: Prisma.MenuPlanWhereInput = {
      ...(status ? { status: status as MenuPlanStatus } : {}),
      ...(kitchenId ? { kitchenId } : {}),
      ...(from || to ? { periodStart: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { kitchen: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    };
    const [total, plans, kitchens, statusGroups] = await Promise.all([
      prisma.menuPlan.count({ where }),
      prisma.menuPlan.findMany({
        where,
        select: planSelect,
        orderBy: [{ periodStart: "desc" }, { updatedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.kitchen.findMany({
        where: { status: "ACTIVE" },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.menuPlan.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);

    const statusCounts = Object.fromEntries(statusGroups.map((group) => [group.status, group._count._all]));
    return NextResponse.json(
      { data: plans.map(serializePlan), meta: { page, pageSize, total, requestId }, included: { kitchens, statusCounts } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Menu plan list failed", { requestId, error });
    return jsonError(500, "INTERNAL_ERROR", "Daftar rencana menu gagal dimuat.", requestId);
  }
}

/** Create a menu plan and its optional items atomically. */
export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || randomUUID();
  const auth = await requireAuthenticatedUser(requestId);
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "VALIDATION_ERROR", "Body request harus berupa JSON yang valid.", requestId);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError(400, "VALIDATION_ERROR", "Body request tidak valid.", requestId);
  }
  const input = body as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const kitchenId = typeof input.kitchenId === "string" ? input.kitchenId : "";
  const periodStart = parseDate(input.periodStart);
  const periodEnd = parseDate(input.periodEnd);
  const items = input.items === undefined ? [] : input.items;

  if (!name || name.length > 160) fieldErrors.name = "Nama wajib diisi dan maksimal 160 karakter.";
  if (!UUID_PATTERN.test(kitchenId)) fieldErrors.kitchenId = "Pilih dapur yang valid.";
  if (!periodStart) fieldErrors.periodStart = "Tanggal mulai wajib berformat YYYY-MM-DD.";
  if (!periodEnd) fieldErrors.periodEnd = "Tanggal selesai wajib berformat YYYY-MM-DD.";
  if (periodStart && periodEnd && periodStart > periodEnd) fieldErrors.periodEnd = "Tanggal selesai tidak boleh sebelum tanggal mulai.";
  if (!Array.isArray(items)) fieldErrors.items = "items harus berupa array.";
  if (Array.isArray(items) && items.length > 100) fieldErrors.items = "Maksimal 100 item menu per rencana.";

  const normalizedItems: Array<{ serviceDate: Date; recipeId: string; plannedServings: number; allergenNotes: string | null }> = [];
  if (Array.isArray(items)) {
    items.forEach((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        fieldErrors[`items.${index}`] = "Item menu tidak valid.";
        return;
      }
      const row = item as Record<string, unknown>;
      const serviceDate = parseDate(row.serviceDate);
      const recipeId = typeof row.recipeId === "string" ? row.recipeId : "";
      const plannedServings = row.plannedServings;
      if (!serviceDate || (periodStart && serviceDate < periodStart) || (periodEnd && serviceDate > periodEnd)) {
        fieldErrors[`items.${index}.serviceDate`] = "Tanggal layanan harus berada dalam periode rencana.";
      }
      if (!UUID_PATTERN.test(recipeId)) fieldErrors[`items.${index}.recipeId`] = "Resep tidak valid.";
      if (!Number.isInteger(plannedServings) || (plannedServings as number) < 1 || (plannedServings as number) > 1_000_000) {
        fieldErrors[`items.${index}.plannedServings`] = "Jumlah porsi harus bilangan bulat antara 1 dan 1.000.000.";
      }
      const allergenNotes = row.allergenNotes;
      if (allergenNotes !== undefined && allergenNotes !== null && (typeof allergenNotes !== "string" || allergenNotes.length > 1000)) {
        fieldErrors[`items.${index}.allergenNotes`] = "Catatan alergen maksimal 1.000 karakter.";
      }
      if (serviceDate && UUID_PATTERN.test(recipeId) && Number.isInteger(plannedServings) && (plannedServings as number) > 0 && (plannedServings as number) <= 1_000_000 && (!allergenNotes || typeof allergenNotes === "string")) {
        normalizedItems.push({ serviceDate, recipeId, plannedServings: plannedServings as number, allergenNotes: typeof allergenNotes === "string" ? allergenNotes.trim() || null : null });
      }
    });
  }

  const allowedKeys = new Set(["name", "kitchenId", "periodStart", "periodEnd", "items"]);
  for (const key of Object.keys(input)) {
    if (!allowedKeys.has(key)) fieldErrors[key] = "Field tidak dikenal.";
  }
  if (Object.keys(fieldErrors).length) {
    return jsonError(400, "VALIDATION_ERROR", "Periksa kembali data rencana menu.", requestId, fieldErrors);
  }

  try {
    const kitchen = await prisma.kitchen.findFirst({
      where: { id: kitchenId, status: "ACTIVE", organization: { status: "ACTIVE" } },
      select: { id: true, organizationId: true },
    });
    if (!kitchen) return jsonError(404, "NOT_FOUND", "Dapur aktif tidak ditemukan.", requestId);

    if (normalizedItems.length) {
      const recipeIds = [...new Set(normalizedItems.map((item) => item.recipeId))];
      const recipes = await prisma.recipe.findMany({
        where: { id: { in: recipeIds }, organizationId: kitchen.organizationId, status: "ACTIVE" },
        select: { id: true },
      });
      const recipeSet = new Set(recipes.map((recipe) => recipe.id));
      const missingRecipe = recipeIds.find((id) => !recipeSet.has(id));
      if (missingRecipe) {
        return jsonError(422, "BUSINESS_RULE_VIOLATION", "Semua resep harus aktif dan berasal dari organisasi dapur yang dipilih.", requestId, { items: "Ada resep yang tidak dapat digunakan." });
      }
    }

    const created = await prisma.menuPlan.create({
      data: {
        organizationId: kitchen.organizationId,
        kitchenId: kitchen.id,
        name,
        periodStart: periodStart!,
        periodEnd: periodEnd!,
        status: MenuPlanStatus.DRAFT,
        items: normalizedItems.length ? {
          create: normalizedItems.map((item) => ({
            serviceDate: item.serviceDate,
            recipeId: item.recipeId,
            plannedServings: item.plannedServings,
            allergenNotes: item.allergenNotes,
          })),
        } : undefined,
      },
      select: planSelect,
    });

    return NextResponse.json(
      { data: serializePlan(created), meta: { requestId } },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Menu plan creation failed", { requestId, error });
    return jsonError(500, "INTERNAL_ERROR", "Rencana menu gagal dibuat.", requestId);
  }
}
