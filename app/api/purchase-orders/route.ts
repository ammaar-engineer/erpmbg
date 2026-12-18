import { randomUUID } from "node:crypto";
import { Prisma, PurchaseOrderStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 100;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = new Set(Object.values(PurchaseOrderStatus));

function jsonError(status: number, code: string, message: string, requestId: string, fieldErrors?: Record<string, string>) {
  return NextResponse.json({ error: { code, message, ...(fieldErrors ? { fieldErrors } : {}), requestId } }, { status, headers: { "Cache-Control": "private, no-store" } });
}
function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}
async function authenticate(requestId: string) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user ? { response: jsonError(401, "UNAUTHENTICATED", "Sesi login tidak valid atau telah berakhir.", requestId) } : { user };
}
function serializeOrder<T extends {
  id: string; organizationId: string; kitchenId: string; partnerId: string; poNumber: string; orderedAt: Date; expectedDeliveryAt: Date | null;
  status: PurchaseOrderStatus; currencyCode: string; subtotal: Prisma.Decimal; taxAmount: Prisma.Decimal; totalAmount: Prisma.Decimal;
  notes: string | null; createdAt: Date; kitchen: { id: string; name: string }; partner: { id: string; type: string; name: string };
  _count: { items: number }; items: Array<{ id: string; descriptionSnapshot: string; specificationSnapshot: string | null; orderedQuantity: Prisma.Decimal; unitSnapshot: string; unitPrice: Prisma.Decimal; lineTotal: Prisma.Decimal; notes: string | null }>;
}>(order: T) {
  return {
    id: order.id, organizationId: order.organizationId, kitchenId: order.kitchenId, partnerId: order.partnerId, poNumber: order.poNumber,
    orderedAt: order.orderedAt.toISOString(), expectedDeliveryAt: order.expectedDeliveryAt?.toISOString() ?? null, status: order.status,
    currencyCode: order.currencyCode, subtotal: order.subtotal.toNumber(), taxAmount: order.taxAmount.toNumber(), totalAmount: order.totalAmount.toNumber(),
    notes: order.notes, createdAt: order.createdAt.toISOString(), kitchen: order.kitchen, partner: order.partner, itemCount: order._count.items,
    items: order.items.map((item) => ({ ...item, orderedQuantity: item.orderedQuantity.toNumber(), unitPrice: item.unitPrice.toNumber(), lineTotal: item.lineTotal.toNumber() })),
  };
}

const orderSelect = {
  id: true, organizationId: true, kitchenId: true, partnerId: true, poNumber: true, orderedAt: true, expectedDeliveryAt: true, status: true,
  currencyCode: true, subtotal: true, taxAmount: true, totalAmount: true, notes: true, createdAt: true,
  kitchen: { select: { id: true, name: true } }, partner: { select: { id: true, type: true, name: true } }, _count: { select: { items: true } },
  items: { select: { id: true, descriptionSnapshot: true, specificationSnapshot: true, orderedQuantity: true, unitSnapshot: true, unitPrice: true, lineTotal: true, notes: true } },
} satisfies Prisma.PurchaseOrderSelect;

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || randomUUID();
  const auth = await authenticate(requestId);
  if (auth.response) return auth.response;

  const memberships = await prisma.organizationMember.findMany({ where: { authUserId: auth.user.id, status: "ACTIVE" }, select: { organizationId: true } });
  const organizationIds = memberships.map((membership) => membership.organizationId);
  if (organizationIds.length === 0) {
    return NextResponse.json({ data: [], meta: { page: 1, pageSize: PAGE_SIZE_DEFAULT, total: 0, requestId }, included: { kitchens: [], partners: [], statusCounts: {} } }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const params = request.nextUrl.searchParams;
  const page = Number(params.get("page") ?? "1");
  const pageSize = Number(params.get("pageSize") ?? String(PAGE_SIZE_DEFAULT));
  const q = params.get("q")?.trim() ?? "";
  const status = params.get("status");
  const kitchenId = params.get("kitchenId");
  const partnerId = params.get("partnerId");
  const fromValue = params.get("from");
  const toValue = params.get("to");
  const from = fromValue === null ? undefined : parseDate(fromValue);
  const to = toValue === null ? undefined : parseDate(toValue);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > PAGE_SIZE_MAX) return jsonError(400, "VALIDATION_ERROR", `page harus >= 1 dan pageSize antara 1–${PAGE_SIZE_MAX}.`, requestId);
  if (q.length > 120 || (status && !STATUSES.has(status as PurchaseOrderStatus)) || (kitchenId && !UUID_PATTERN.test(kitchenId)) || (partnerId && !UUID_PATTERN.test(partnerId))) return jsonError(400, "VALIDATION_ERROR", "Filter purchase order tidak valid.", requestId);
  if ((fromValue !== null && !from) || (toValue !== null && !to) || (from && to && from > to)) return jsonError(400, "VALIDATION_ERROR", "Rentang tanggal tidak valid.", requestId);

  try {
    const where: Prisma.PurchaseOrderWhereInput = {
      organizationId: { in: organizationIds },
      ...(status ? { status: status as PurchaseOrderStatus } : {}), ...(kitchenId ? { kitchenId } : {}), ...(partnerId ? { partnerId } : {}),
      ...(from || to ? { orderedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      ...(q ? { OR: [{ poNumber: { contains: q, mode: "insensitive" } }, { partner: { name: { contains: q, mode: "insensitive" } } }, { kitchen: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    };
    const [total, rows, kitchens, partners, statusGroups] = await Promise.all([
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.findMany({ where, select: orderSelect, orderBy: [{ orderedAt: "desc" }, { createdAt: "desc" }], skip: (page - 1) * pageSize, take: pageSize }),
      prisma.kitchen.findMany({ where: { organizationId: { in: organizationIds }, status: "ACTIVE" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      prisma.partner.findMany({ where: { organizationId: { in: organizationIds }, status: "ACTIVE" }, select: { id: true, type: true, name: true }, orderBy: { name: "asc" }, take: 100 }),
      prisma.purchaseOrder.groupBy({ by: ["organizationId", "status"], where: { organizationId: { in: organizationIds } }, _count: { _all: true }, _sum: { totalAmount: true } }),
    ]);
    const statusCounts = statusGroups.reduce<Record<string, { count: number; totalAmount: number }>>((counts, group) => {
      const current = counts[group.status] ?? { count: 0, totalAmount: 0 };
      current.count += group._count._all;
      current.totalAmount += group._sum.totalAmount?.toNumber() ?? 0;
      counts[group.status] = current;
      return counts;
    }, {});
    return NextResponse.json({ data: rows.map(serializeOrder), meta: { page, pageSize, total, requestId }, included: { kitchens, partners, statusCounts } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Purchase order list failed", { requestId, error });
    return jsonError(500, "INTERNAL_ERROR", "Daftar purchase order gagal dimuat.", requestId);
  }
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || randomUUID();
  const auth = await authenticate(requestId);
  if (auth.response) return auth.response;

  let body: unknown;
  try { body = await request.json(); } catch { return jsonError(400, "VALIDATION_ERROR", "Body request harus berupa JSON yang valid.", requestId); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError(400, "VALIDATION_ERROR", "Body request tidak valid.", requestId);
  const input = body as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};
  const kitchenId = typeof input.kitchenId === "string" ? input.kitchenId : "";
  const partnerId = typeof input.partnerId === "string" ? input.partnerId : "";
  const expectedDeliveryAt = input.expectedDeliveryAt === undefined || input.expectedDeliveryAt === null || input.expectedDeliveryAt === "" ? null : parseDate(input.expectedDeliveryAt);
  const notes = input.notes === undefined || input.notes === null ? null : input.notes;
  const itemsInput = input.items;
  if (!UUID_PATTERN.test(kitchenId)) fieldErrors.kitchenId = "Pilih dapur yang valid.";
  if (!UUID_PATTERN.test(partnerId)) fieldErrors.partnerId = "Pilih supplier yang valid.";
  if (input.expectedDeliveryAt && !expectedDeliveryAt) fieldErrors.expectedDeliveryAt = "Tanggal pengiriman harus valid dengan format YYYY-MM-DD.";
  if (notes !== null && (typeof notes !== "string" || notes.length > 2000)) fieldErrors.notes = "Catatan maksimal 2.000 karakter.";
  if (!Array.isArray(itemsInput) || itemsInput.length < 1 || itemsInput.length > 100) fieldErrors.items = "PO harus memiliki 1–100 item.";
  const allowedKeys = new Set(["kitchenId", "partnerId", "expectedDeliveryAt", "notes", "items"]);
  for (const key of Object.keys(input)) if (!allowedKeys.has(key)) fieldErrors[key] = "Field tidak dikenal.";

  const items: Array<{ ingredientId: string | null; descriptionSnapshot: string; specificationSnapshot: string | null; orderedQuantity: number; unitSnapshot: string; unitPrice: number; notes: string | null }> = [];
  if (Array.isArray(itemsInput)) itemsInput.forEach((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { fieldErrors[`items.${index}`] = "Item tidak valid."; return; }
    const item = raw as Record<string, unknown>;
    const ingredientId = item.ingredientId === null || item.ingredientId === undefined || item.ingredientId === "" ? null : item.ingredientId;
    const description = typeof item.description === "string" ? item.description.trim() : "";
    const specification = item.specification === undefined || item.specification === null ? null : item.specification;
    const quantity = item.quantity;
    const unit = typeof item.unit === "string" ? item.unit.trim() : "";
    const unitPrice = item.unitPrice;
    const itemNotes = item.notes === undefined || item.notes === null ? null : item.notes;
    if (ingredientId !== null && (typeof ingredientId !== "string" || !UUID_PATTERN.test(ingredientId))) fieldErrors[`items.${index}.ingredientId`] = "ID bahan tidak valid.";
    if (!description || description.length > 200) fieldErrors[`items.${index}.description`] = "Deskripsi wajib diisi (maksimal 200 karakter).";
    if (specification !== null && (typeof specification !== "string" || specification.length > 500)) fieldErrors[`items.${index}.specification`] = "Spesifikasi maksimal 500 karakter.";
    if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000_000) fieldErrors[`items.${index}.quantity`] = "Jumlah harus lebih besar dari 0.";
    if (!unit || unit.length > 40) fieldErrors[`items.${index}.unit`] = "Satuan wajib diisi (maksimal 40 karakter).";
    if (typeof unitPrice !== "number" || !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1_000_000_000_000) fieldErrors[`items.${index}.unitPrice`] = "Harga satuan tidak valid.";
    if (itemNotes !== null && (typeof itemNotes !== "string" || itemNotes.length > 1000)) fieldErrors[`items.${index}.notes`] = "Catatan item maksimal 1.000 karakter.";
    if ((ingredientId === null || typeof ingredientId === "string") && description && description.length <= 200 && (specification === null || typeof specification === "string") && typeof quantity === "number" && Number.isFinite(quantity) && quantity > 0 && quantity <= 1_000_000_000 && unit && unit.length <= 40 && typeof unitPrice === "number" && Number.isFinite(unitPrice) && unitPrice >= 0 && unitPrice <= 1_000_000_000_000 && (itemNotes === null || typeof itemNotes === "string")) {
      items.push({ ingredientId: ingredientId as string | null, descriptionSnapshot: description, specificationSnapshot: typeof specification === "string" ? specification.trim() || null : null, orderedQuantity: quantity, unitSnapshot: unit, unitPrice, notes: typeof itemNotes === "string" ? itemNotes.trim() || null : null });
    }
    const itemAllowedKeys = new Set(["ingredientId", "description", "specification", "quantity", "unit", "unitPrice", "notes"]);
    for (const key of Object.keys(item)) if (!itemAllowedKeys.has(key)) fieldErrors[`items.${index}.${key}`] = "Field tidak dikenal.";
  });
  if (Object.keys(fieldErrors).length) return jsonError(400, "VALIDATION_ERROR", "Periksa kembali data purchase order.", requestId, fieldErrors);

  try {
    const [kitchen, partner, member, ingredients] = await Promise.all([
      prisma.kitchen.findUnique({ where: { id: kitchenId }, select: { id: true, organizationId: true, status: true } }),
      prisma.partner.findUnique({ where: { id: partnerId }, select: { id: true, organizationId: true, type: true, status: true } }),
      prisma.organizationMember.findFirst({ where: { authUserId: auth.user.id, status: "ACTIVE" }, select: { id: true, organizationId: true } }),
      prisma.foodIngredient.findMany({ where: { id: { in: items.flatMap((item) => item.ingredientId ? [item.ingredientId] : []) }, isActive: true }, select: { id: true, name: true, baseUnit: true, organizationId: true } }),
    ]);
    if (!kitchen || kitchen.status !== "ACTIVE") return jsonError(422, "BUSINESS_RULE_VIOLATION", "Dapur tidak ditemukan atau tidak aktif.", requestId, { kitchenId: "Pilih dapur aktif." });
    if (!partner || partner.status !== "ACTIVE" || partner.type === "FARMER") return jsonError(422, "BUSINESS_RULE_VIOLATION", "Supplier tidak ditemukan atau tidak aktif.", requestId, { partnerId: "Pilih supplier atau koperasi aktif." });
    // The session's active organization membership is required here: PO creation is tenant-scoped.
    if (!member || member.organizationId !== kitchen.organizationId || partner.organizationId !== kitchen.organizationId) return jsonError(404, "NOT_FOUND", "Supplier atau dapur tidak ditemukan pada organisasi aktif.", requestId);
    if (ingredients.length !== items.filter((item) => item.ingredientId).length || ingredients.some((ingredient) => ingredient.organizationId !== null && ingredient.organizationId !== kitchen.organizationId)) return jsonError(422, "BUSINESS_RULE_VIOLATION", "Satu atau lebih bahan tidak aktif atau tidak tersedia pada organisasi dapur.", requestId, { items: "Periksa kembali referensi bahan." });

    const ingredientById = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
    const subtotal = items.reduce((sum, item) => sum + item.orderedQuantity * item.unitPrice, 0);
    if (!Number.isFinite(subtotal) || subtotal > 9_000_000_000_000_000) return jsonError(422, "BUSINESS_RULE_VIOLATION", "Total PO berada di luar batas yang didukung.", requestId);
    const result = await prisma.$transaction(async (tx) => {
      const last = await tx.purchaseOrder.findFirst({ where: { organizationId: kitchen.organizationId }, orderBy: { createdAt: "desc" }, select: { poNumber: true } });
      const year = new Date().getUTCFullYear();
      const previousSequence = last?.poNumber.match(new RegExp(`^PO-${year}-(\\d{4,})$`))?.[1];
      const nextSequence = String((previousSequence ? Number(previousSequence) : 0) + 1).padStart(4, "0");
      const poNumber = `PO-${year}-${nextSequence}`;
      return tx.purchaseOrder.create({
        data: {
          organizationId: kitchen.organizationId, kitchenId, partnerId, poNumber, status: PurchaseOrderStatus.DRAFT,
          expectedDeliveryAt, notes: typeof notes === "string" ? notes.trim() || null : null,
          ...(member ? { createdBy: member.id } : {}), subtotal: new Prisma.Decimal(subtotal), taxAmount: new Prisma.Decimal(0), totalAmount: new Prisma.Decimal(subtotal),
          items: { create: items.map((item) => ({
            ...(item.ingredientId ? { ingredientId: item.ingredientId } : {}),
            descriptionSnapshot: item.ingredientId ? ingredientById.get(item.ingredientId)?.name ?? item.descriptionSnapshot : item.descriptionSnapshot,
            specificationSnapshot: item.specificationSnapshot, orderedQuantity: new Prisma.Decimal(item.orderedQuantity), unitSnapshot: item.unitSnapshot,
            unitPrice: new Prisma.Decimal(item.unitPrice), lineTotal: new Prisma.Decimal(item.orderedQuantity * item.unitPrice), notes: item.notes,
          })) },
        },
        select: orderSelect,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ data: serializeOrder(result), meta: { requestId } }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return jsonError(409, "CONFLICT", "Nomor PO sudah digunakan; silakan coba kembali.", requestId);
    console.error("Purchase order create failed", { requestId, error });
    return jsonError(500, "INTERNAL_ERROR", "Purchase order gagal dibuat.", requestId);
  }
}
