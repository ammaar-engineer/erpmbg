import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

function jsonError(status: number, code: string, message: string, requestId: string) {
  return NextResponse.json({ error: { code, message, requestId } }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || randomUUID();
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return jsonError(401, "UNAUTHENTICATED", "Sesi login tidak valid atau telah berakhir.", requestId);

  const memberships = await prisma.organizationMember.findMany({ where: { authUserId: user.id, status: "ACTIVE" }, select: { organizationId: true } });
  const organizationIds = memberships.map((membership) => membership.organizationId);
  if (organizationIds.length === 0) return NextResponse.json({ data: [], meta: { requestId } }, { headers: { "Cache-Control": "private, no-store" } });
  const params = request.nextUrl.searchParams;
  const q = params.get("q")?.trim() ?? "";
  const type = params.get("type");
  const allowedTypes = new Set(["COOPERATIVE", "SUPPLIER", "FARMER"]);
  if (q.length > 120 || (type && !allowedTypes.has(type))) {
    return jsonError(400, "VALIDATION_ERROR", "Filter mitra tidak valid.", requestId);
  }

  try {
    const partners = await prisma.partner.findMany({
      where: {
        organizationId: { in: organizationIds },
        status: "ACTIVE",
        ...(type ? { type: type as "COOPERATIVE" | "SUPPLIER" | "FARMER" } : {}),
        ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      },
      select: { id: true, type: true, name: true, businessIdentifier: true, email: true, phone: true },
      orderBy: { name: "asc" },
      take: 100,
    });
    return NextResponse.json({ data: partners, meta: { requestId } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Partner list failed", { requestId, error });
    return jsonError(500, "INTERNAL_ERROR", "Daftar mitra gagal dimuat.", requestId);
  }
}
