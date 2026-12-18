"use client";

import { useMemo, useState } from "react";
import { useCreatePurchaseOrder, usePurchaseOrders, type PurchaseOrder as ApiPurchaseOrder, type PurchaseOrderStatus } from "@/app/dashboard/procurement/api";
import { ArrowDownUp, CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardList, Download, Eye, Filter, Plus, Search, Truck, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type OrderStatus = PurchaseOrderStatus;
const statusMeta: Record<OrderStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  PENDING_APPROVAL: { label: "Menunggu persetujuan", className: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200" },
  APPROVED: { label: "Disetujui", className: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200" },
  SENT: { label: "Dikirim ke supplier", className: "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-200" },
  CONFIRMED: { label: "Dikonfirmasi", className: "border-cyan-300 bg-cyan-50 text-cyan-800 dark:border-cyan-900 dark:bg-cyan-950/60 dark:text-cyan-200" },
  PARTIAL: { label: "Diterima sebagian", className: "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-900 dark:bg-orange-950/60 dark:text-orange-200" },
  COMPLETED: { label: "Selesai", className: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200" },
  CANCELLED: { label: "Dibatalkan", className: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200" },
};
const openStatuses: OrderStatus[] = ["PENDING_APPROVAL", "APPROVED", "SENT", "CONFIRMED", "PARTIAL"];
function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}
function formatDate(value: string | null) {
  if (!value) return "Belum dijadwalkan";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}
function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant="outline" className={statusMeta[status].className}>{statusMeta[status].label}</Badge>;
}

export function ProcurementPage() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [kitchenFilter, setKitchenFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<ApiPurchaseOrder | null>(null);
  const [notice, setNotice] = useState("");
  const [newSupplier, setNewSupplier] = useState("");
  const [newKitchen, setNewKitchen] = useState("");
  const [newDeliveryDate, setNewDeliveryDate] = useState("");
  const [newItem, setNewItem] = useState("");
  const [newQuantity, setNewQuantity] = useState("1");
  const [newUnit, setNewUnit] = useState("kg");
  const [newUnitPrice, setNewUnitPrice] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [formError, setFormError] = useState("");
  const purchaseOrdersQuery = usePurchaseOrders({
    page, pageSize: 20, q: query.trim() || undefined,
    status: statusFilter === "all" ? undefined : statusFilter as OrderStatus,
    kitchenId: kitchenFilter === "all" ? undefined : kitchenFilter,
  });
  const createMutation = useCreatePurchaseOrder();
  const response = purchaseOrdersQuery.data;
  const orders = useMemo(() => response?.data ?? [], [response?.data]);
  const kitchens = response?.included.kitchens ?? [];
  const partners = (response?.included.partners ?? []).filter((partner) => partner.type !== "FARMER");
  const statusCounts = response?.included.statusCounts ?? {};
  const totalPages = Math.max(1, Math.ceil((response?.meta.total ?? 0) / 20));
  const visibleOrders = useMemo(() => orders.filter((order) => activeTab === "all" || (activeTab === "open" ? openStatuses.includes(order.status) : order.status === "DRAFT")), [orders, activeTab]);
  const openCount = openStatuses.reduce((sum, status) => sum + (statusCounts[status]?.count ?? 0), 0);
  const pendingCount = statusCounts.PENDING_APPROVAL?.count ?? 0;
  const deliveryCount = ["SENT", "CONFIRMED", "PARTIAL"].reduce((sum, status) => sum + (statusCounts[status as OrderStatus]?.count ?? 0), 0);
  const openValue = openStatuses.reduce((sum, status) => sum + (statusCounts[status]?.totalAmount ?? 0), 0);

  function resetForm() {
    setNewSupplier(""); setNewKitchen(""); setNewDeliveryDate(""); setNewItem(""); setNewQuantity("1"); setNewUnit("kg"); setNewUnitPrice(""); setNewNotes(""); setFormError("");
  }
  async function createDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(newQuantity); const unitPrice = Number(newUnitPrice);
    if (!newSupplier || !newKitchen || !newDeliveryDate || !newItem.trim() || !newUnit.trim() || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
      setFormError("Lengkapi supplier, dapur, jadwal, serta item dengan jumlah, satuan, dan harga yang valid."); return;
    }
    setFormError("");
    try {
      const result = await createMutation.mutateAsync({
        partnerId: newSupplier, kitchenId: newKitchen, expectedDeliveryAt: newDeliveryDate, notes: newNotes.trim() || undefined,
        items: [{ description: newItem.trim(), quantity, unit: newUnit.trim(), unitPrice }],
      });
      setCreateOpen(false); resetForm(); setPage(1); setActiveTab("all");
      setNotice(`${result.data.poNumber} berhasil disimpan sebagai draft.`);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Purchase order gagal disimpan.");
    }
  }
  function resetFilters() {
    setQuery(""); setStatusFilter("all"); setKitchenFilter("all"); setActiveTab("all"); setPage(1);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90 sm:px-7 lg:px-9">
        <div><p className="text-xs text-muted-foreground">Workspace / Pengadaan</p><h1 className="text-lg font-semibold tracking-tight">Pengadaan &amp; Purchase Order</h1></div>
        <div className="flex items-center gap-2"><Badge variant="outline" className="hidden border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200 sm:inline-flex">Terhubung ke server</Badge><div className="flex size-9 items-center justify-center rounded-full border bg-muted text-xs font-semibold">AD</div></div>
      </header>
      <main className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 sm:px-7 sm:py-8 lg:px-9">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><div><div className="flex items-center gap-2 text-sm text-muted-foreground"><span>Modul</span><ChevronRight className="size-3.5" /><span>Pengadaan</span></div><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-[30px]">Pesanan pembelian</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Buat dan pantau pesanan bahan ke supplier, dari draft hingga barang diterima.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setNotice("Ekspor belum tersedia pada cakupan API PO saat ini.")}><Download className="mr-2 size-4" />Ekspor</Button><Button className="bg-slate-900 text-white hover:bg-slate-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300" onClick={() => { resetForm(); setCreateOpen(true); }}><Plus className="mr-2 size-4" />Buat PO</Button></div></div>
        {notice && <Alert><Check className="size-4" /><AlertTitle>Informasi</AlertTitle><AlertDescription className="flex items-center justify-between gap-2"><span>{notice}</span><Button variant="ghost" size="sm" onClick={() => setNotice("")}>Tutup</Button></AlertDescription></Alert>}
        {purchaseOrdersQuery.isError && <Alert variant="destructive"><AlertTitle>Purchase order gagal dimuat</AlertTitle><AlertDescription className="flex items-center justify-between gap-2"><span>{purchaseOrdersQuery.error.message}</span><Button variant="outline" size="sm" onClick={() => void purchaseOrdersQuery.refetch()}>Coba lagi</Button></AlertDescription></Alert>}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "PO berjalan", value: openCount, caption: "Belum selesai atau dibatalkan", icon: ClipboardList, tone: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
            { label: "Menunggu persetujuan", value: pendingCount, caption: "Perlu ditinjau sebelum dikirim", icon: CalendarDays, tone: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
            { label: "Dalam proses pengiriman", value: deliveryCount, caption: "Dikirim, dikonfirmasi, atau parsial", icon: Truck, tone: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300" },
            { label: "Nilai PO berjalan", value: formatCurrency(openValue, "IDR"), caption: "Total pesanan yang masih terbuka", icon: ArrowDownUp, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
          ].map(({ label, value, caption, icon: Icon, tone }) => <Card key={label} className="gap-4 rounded-2xl border-border/80 py-5 shadow-sm"><CardHeader className="flex flex-row items-start justify-between px-5 pb-0"><div><CardDescription>{label}</CardDescription><CardTitle className="mt-2 text-2xl">{purchaseOrdersQuery.isLoading ? "—" : value}</CardTitle></div><span className={`flex size-10 items-center justify-center rounded-xl ${tone}`}><Icon className="size-[18px]" /></span></CardHeader><CardContent className="px-5 text-xs text-muted-foreground">{caption}</CardContent></Card>)}
        </div>
        <Card className="rounded-2xl border-border/80 shadow-sm"><CardHeader className="gap-4 pb-3"><div className="flex flex-col justify-between gap-3 md:flex-row md:items-center"><div><CardTitle className="text-base">Daftar purchase order</CardTitle><CardDescription className="mt-1">Cari pesanan dan pantau status pengadaan per dapur.</CardDescription></div><Tabs value={activeTab} onValueChange={(value) => { setActiveTab(value); setPage(1); }}><TabsList><TabsTrigger value="all">Semua <span className="ml-1.5 text-xs text-muted-foreground">{response?.meta.total ?? 0}</span></TabsTrigger><TabsTrigger value="open">Berjalan</TabsTrigger><TabsTrigger value="draft">Draft</TabsTrigger></TabsList></Tabs></div><Separator /><div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between"><div className="relative w-full xl:max-w-sm"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Cari nomor PO atau supplier..." className="pl-9" /></div><div className="grid grid-cols-2 gap-2 sm:flex"><Select value={kitchenFilter} onValueChange={(value) => { setKitchenFilter(value); setPage(1); }}><SelectTrigger className="w-full sm:w-[190px]"><SelectValue placeholder="Semua dapur" /></SelectTrigger><SelectContent><SelectItem value="all">Semua dapur</SelectItem>{kitchens.map((kitchen) => <SelectItem key={kitchen.id} value={kitchen.id}>{kitchen.name}</SelectItem>)}</SelectContent></Select><Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}><SelectTrigger className="w-full sm:w-[210px]"><SelectValue placeholder="Semua status" /></SelectTrigger><SelectContent><SelectItem value="all">Semua status</SelectItem>{Object.entries(statusMeta).map(([status, meta]) => <SelectItem key={status} value={status}>{meta.label}</SelectItem>)}</SelectContent></Select><Button variant="outline" className="col-span-2 sm:col-span-1" onClick={resetFilters}><Filter className="mr-2 size-4" />Reset filter</Button></div></div></CardHeader>
          <CardContent className="px-0 pb-0">{purchaseOrdersQuery.isLoading ? <div className="space-y-3 p-6">{[0,1,2,3].map((item) => <Skeleton key={item} className="h-14 w-full" />)}</div> : visibleOrders.length ? <div className="overflow-x-auto"><Table><TableHeader><TableRow className="bg-muted/40 hover:bg-muted/40"><TableHead className="pl-6">Nomor PO</TableHead><TableHead>Supplier</TableHead><TableHead>Dapur</TableHead><TableHead>Jadwal kirim</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Item</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="pr-6 text-right">Aksi</TableHead></TableRow></TableHeader><TableBody>{visibleOrders.map((order) => <TableRow key={order.id} className="cursor-pointer" onClick={() => setSelectedOrder(order)}><TableCell className="pl-6"><div className="font-medium">{order.poNumber}</div><div className="mt-1 text-xs text-muted-foreground">Dibuat {formatDate(order.orderedAt)}</div></TableCell><TableCell><span className="block max-w-[190px] truncate text-sm">{order.partner.name}</span></TableCell><TableCell><span className="text-sm">{order.kitchen.name}</span></TableCell><TableCell><div className="whitespace-nowrap text-sm">{formatDate(order.expectedDeliveryAt)}</div><div className="mt-1 text-xs text-muted-foreground">Target diterima</div></TableCell><TableCell><StatusBadge status={order.status} /></TableCell><TableCell className="text-right tabular-nums">{order.itemCount}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{formatCurrency(order.totalAmount, order.currencyCode)}</TableCell><TableCell className="pr-6 text-right"><Button variant="ghost" size="icon" aria-label={`Lihat ${order.poNumber}`} onClick={(event) => { event.stopPropagation(); setSelectedOrder(order); }}><Eye className="size-4" /></Button></TableCell></TableRow>)}</TableBody></Table></div> : <div className="px-6 py-14 text-center"><Search className="mx-auto size-8 text-muted-foreground/50" /><p className="mt-3 text-sm font-medium">{purchaseOrdersQuery.isError ? "Data tidak dapat ditampilkan" : "Tidak ada PO yang cocok"}</p><p className="mt-1 text-xs text-muted-foreground">Coba ubah kata kunci atau filter yang dipilih.</p><Button variant="link" onClick={resetFilters}>Hapus semua filter</Button></div>}<div className="flex flex-col justify-between gap-3 border-t px-5 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center"><span>Menampilkan {visibleOrders.length} dari {response?.meta.total ?? 0} pesanan</span><div className="flex items-center gap-1"><Button variant="outline" size="icon" className="size-8" disabled={page <= 1 || purchaseOrdersQuery.isFetching} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="size-4" /></Button><span className="px-2">Halaman {page} dari {totalPages}</span><Button variant="outline" size="icon" className="size-8" disabled={page >= totalPages || purchaseOrdersQuery.isFetching} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}><ChevronRight className="size-4" /></Button></div></div></CardContent>
        </Card>
        <div className="flex flex-col justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row"><span>MBG-ERP · Pengadaan dan Purchase Order</span><span>Data Purchase Order dari server</span></div>
      </main>
      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) { setFormError(""); createMutation.reset(); } }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Buat purchase order</DialogTitle><DialogDescription>PO akan disimpan sebagai draft. Nilai total dihitung dan divalidasi oleh server.</DialogDescription></DialogHeader>{(!kitchens.length || !partners.length) && <Alert><AlertTitle>Data master belum tersedia</AlertTitle><AlertDescription>Pastikan organisasi aktif memiliki dapur dan supplier/koperasi aktif.</AlertDescription></Alert>}<form id="create-purchase-order" onSubmit={createDraft} className="space-y-5"><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="po-partner">Supplier / mitra</Label><Select value={newSupplier} onValueChange={setNewSupplier}><SelectTrigger id="po-partner"><SelectValue placeholder="Pilih supplier" /></SelectTrigger><SelectContent>{partners.map((partner) => <SelectItem key={partner.id} value={partner.id}>{partner.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="po-kitchen">Dapur tujuan</Label><Select value={newKitchen} onValueChange={setNewKitchen}><SelectTrigger id="po-kitchen"><SelectValue placeholder="Pilih dapur" /></SelectTrigger><SelectContent>{kitchens.map((kitchen) => <SelectItem key={kitchen.id} value={kitchen.id}>{kitchen.name}</SelectItem>)}</SelectContent></Select></div></div><div className="space-y-2"><Label htmlFor="po-delivery-date">Jadwal kirim</Label><Input id="po-delivery-date" type="date" value={newDeliveryDate} onChange={(event) => setNewDeliveryDate(event.target.value)} required /></div><div className="space-y-3 rounded-xl border p-4"><div><h3 className="text-sm font-medium">Item pesanan</h3><p className="text-xs text-muted-foreground">Tambahkan bahan, jumlah, satuan, serta harga snapshot.</p></div><div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_100px_100px_140px]"><div className="space-y-2"><Label htmlFor="po-item">Nama bahan / deskripsi</Label><Input id="po-item" value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="Contoh: Beras medium" required maxLength={200} /></div><div className="space-y-2"><Label htmlFor="po-quantity">Jumlah</Label><Input id="po-quantity" type="number" min="0.0001" step="0.01" value={newQuantity} onChange={(event) => setNewQuantity(event.target.value)} required /></div><div className="space-y-2"><Label htmlFor="po-unit">Satuan</Label><Input id="po-unit" value={newUnit} onChange={(event) => setNewUnit(event.target.value)} required maxLength={40} /></div><div className="space-y-2"><Label htmlFor="po-unit-price">Harga satuan (Rp)</Label><Input id="po-unit-price" type="number" min="0" step="1" value={newUnitPrice} onChange={(event) => setNewUnitPrice(event.target.value)} placeholder="0" required /></div></div>{newQuantity && newUnitPrice && Number(newQuantity) > 0 && Number(newUnitPrice) >= 0 && <p className="text-right text-sm text-muted-foreground">Subtotal indikatif <span className="font-semibold text-foreground">{formatCurrency(Number(newQuantity) * Number(newUnitPrice), "IDR")}</span></p>}</div><div className="space-y-2"><Label htmlFor="po-notes">Catatan (opsional)</Label><Input id="po-notes" value={newNotes} onChange={(event) => setNewNotes(event.target.value)} maxLength={2000} placeholder="Catatan untuk pesanan" /></div>{formError && <Alert variant="destructive"><X className="size-4" /><AlertTitle>PO belum tersimpan</AlertTitle><AlertDescription>{formError}</AlertDescription></Alert>}</form><DialogFooter><Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button><Button type="submit" form="create-purchase-order" disabled={!partners.length || !kitchens.length || createMutation.isPending}><Plus className="mr-2 size-4" />{createMutation.isPending ? "Menyimpan…" : "Simpan draft PO"}</Button></DialogFooter></DialogContent></Dialog>
      <Dialog open={Boolean(selectedOrder)} onOpenChange={(open) => { if (!open) setSelectedOrder(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><div className="flex flex-wrap items-center gap-2"><DialogTitle>{selectedOrder?.poNumber}</DialogTitle>{selectedOrder && <StatusBadge status={selectedOrder.status} />}</div><DialogDescription>Detail purchase order dan item snapshot yang tersimpan.</DialogDescription></DialogHeader>{selectedOrder && <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2">{[{ label: "Supplier / mitra", value: selectedOrder.partner.name }, { label: "Dapur tujuan", value: selectedOrder.kitchen.name }, { label: "Tanggal pesanan", value: formatDate(selectedOrder.orderedAt) }, { label: "Jadwal kirim", value: formatDate(selectedOrder.expectedDeliveryAt) }].map((item) => <div key={item.label} className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">{item.label}</p><p className="mt-1 text-sm font-medium">{item.value}</p></div>)}</div><Separator /><div><h3 className="mb-3 text-sm font-semibold">Item pesanan</h3><div className="space-y-2">{selectedOrder.items.map((item) => <div key={item.id} className="rounded-lg border p-3"><div className="flex flex-col justify-between gap-2 sm:flex-row"><div><p className="text-sm font-medium">{item.descriptionSnapshot}</p>{item.specificationSnapshot && <p className="text-xs text-muted-foreground">{item.specificationSnapshot}</p>}</div><p className="text-sm font-semibold">{formatCurrency(item.lineTotal, selectedOrder.currencyCode)}</p></div><p className="mt-2 text-xs text-muted-foreground">{item.orderedQuantity.toLocaleString("id-ID")} {item.unitSnapshot} × {formatCurrency(item.unitPrice, selectedOrder.currencyCode)}</p></div>)}</div><div className="mt-4 space-y-2 border-t pt-3 text-sm"><div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(selectedOrder.subtotal, selectedOrder.currencyCode)}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Pajak</span><span>{formatCurrency(selectedOrder.taxAmount, selectedOrder.currencyCode)}</span></div><div className="flex justify-between font-semibold"><span>Total</span><span>{formatCurrency(selectedOrder.totalAmount, selectedOrder.currencyCode)}</span></div></div></div>{selectedOrder.notes && <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Catatan</p><p className="mt-1 text-sm">{selectedOrder.notes}</p></div>}<Alert><AlertTitle>Perubahan status PO</AlertTitle><AlertDescription>Endpoint transisi status tersedia terpisah dan belum dihubungkan pada halaman ini.</AlertDescription></Alert></div>}<DialogFooter><Button variant="outline" onClick={() => setSelectedOrder(null)}>Tutup</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}
