"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Copy,
  Download,
  Eye,
  Filter,
  Leaf,
  ListFilter,
  Plus,
  Search,
  Sparkles,
  Utensils,
  Users,
} from "lucide-react";
import { useCreateMenuPlan, useMenuPlans, type MenuPlan as ApiMenuPlan, type MenuPlanStatus as ApiMenuPlanStatus } from "@/app/dashboard/menu/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type MenuStatus = ApiMenuPlanStatus;
type MenuPlan = ApiMenuPlan & { menuDays: number; servings: number; recipes: number; estimatedCost: number };

const statusMeta: Record<MenuStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  SUBMITTED: { label: "Menunggu review", className: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200" },
  REJECTED: { label: "Perlu revisi", className: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200" },
  APPROVED: { label: "Disetujui", className: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200" },
  ACTIVE: { label: "Aktif", className: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200" },
  COMPLETED: { label: "Selesai", className: "border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300" },
};

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}
function formatShortDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T12:00:00`));
}
function formatPeriod(start: string, end: string) {
  return `${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(`${start}T12:00:00`))} – ${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${end}T12:00:00`))}`;
}
function StatusBadge({ status }: { status: MenuStatus }) {
  return <Badge variant="outline" className={statusMeta[status].className}>{statusMeta[status].label}</Badge>;
}

function mapPlan(plan: ApiMenuPlan): MenuPlan {
  return {
    ...plan,
    menuDays: plan.items.length,
    servings: plan.items.reduce((total, item) => total + item.plannedServings, 0),
    recipes: new Set(plan.items.map((item) => item.recipeId)).size,
    estimatedCost: plan.estimatedTotalCost ?? 0,
  };
}

export function MenuPlanningPage() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [kitchenFilter, setKitchenFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("semua");
  const [page, setPage] = useState(1);
  const [createError, setCreateError] = useState<string | null>(null);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [newKitchen, setNewKitchen] = useState("");
  const menuPlansQuery = useMenuPlans({ page, pageSize: 20, q: query || undefined, status: statusFilter === "all" ? undefined : statusFilter as MenuStatus, kitchenId: kitchenFilter === "all" ? undefined : kitchenFilter });
  const createMenuPlanMutation = useCreateMenuPlan();
  const plans = useMemo(() => menuPlansQuery.data?.data.map(mapPlan) ?? [], [menuPlansQuery.data]);
  const kitchens = useMemo(() => menuPlansQuery.data?.included?.kitchens ?? [], [menuPlansQuery.data?.included?.kitchens]);
  const defaultKitchenId = kitchens[0]?.id ?? "";
  const selectedKitchenId = newKitchen || defaultKitchenId;
  const totalPlans = menuPlansQuery.data?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalPlans / 20));
  const statusCounts = useMemo(() => menuPlansQuery.data?.included?.statusCounts ?? {}, [menuPlansQuery.data?.included?.statusCounts]);
  const [selectedPlan, setSelectedPlan] = useState<MenuPlan | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");
  const [notice, setNotice] = useState("");

  const visiblePlans = useMemo(() => plans.filter((plan) =>
    activeTab === "semua" || (activeTab === "aktif"
      ? ["ACTIVE", "APPROVED"].includes(plan.status)
      : ["DRAFT", "SUBMITTED", "REJECTED"].includes(plan.status)),
  ), [plans, activeTab]);

  const counts = useMemo(() => ({
    all: totalPlans,
    active: (statusCounts.ACTIVE ?? 0) + (statusCounts.APPROVED ?? 0),
    review: statusCounts.SUBMITTED ?? 0,
    draft: statusCounts.DRAFT ?? 0,
  }), [totalPlans, statusCounts]);

  async function createPlan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim() || !selectedKitchenId || !newStart || !newEnd || newEnd < newStart) return;
    setCreateError(null);
    try {
      await createMenuPlanMutation.mutateAsync({
        name: newName.trim(),
        kitchenId: selectedKitchenId,
        periodStart: newStart,
        periodEnd: newEnd,
      });
      setCreateOpen(false);
      setNewName(""); setNewStart(""); setNewEnd("");
      setPage(1);
      setNotice("Rencana menu berhasil disimpan.");
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Rencana menu gagal disimpan.");
    }
  }

  function submitForReview(planId: string) {
    setApiNotice(`Pengajuan review untuk ${planId.slice(0, 8)} belum tersedia karena endpoint submit belum dibuat.`);
  }

  function duplicatePlan(plan: MenuPlan) {
    setApiNotice(`Duplikasi ${plan.name} belum tersedia. Buat rencana baru untuk menyimpan draft.`);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90 sm:px-7 lg:px-9">
        <div><p className="text-xs text-muted-foreground">Workspace / Perencanaan menu</p><h1 className="text-lg font-semibold tracking-tight">Perencanaan menu</h1></div>
        <div className="flex items-center gap-2 sm:gap-3"><span className="hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs text-muted-foreground sm:flex"><span className="size-2 rounded-full bg-emerald-500" />MBG · Operasional</span><div className="flex size-9 items-center justify-center rounded-full border bg-muted text-xs font-semibold">AD</div></div>
      </header>

      <main className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 sm:px-7 sm:py-8 lg:px-9">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div><div className="flex items-center gap-2 text-sm text-muted-foreground"><span>Modul</span><ChevronRight className="size-3.5" /><span>Menu & gizi</span></div><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-[30px]">Siklus menu</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Susun jadwal hidangan, pantau kecukupan gizi, dan siapkan kebutuhan bahan untuk dapur.</p></div>
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setNotice("Ekspor laporan akan tersedia saat backend disambungkan.")}><Download className="mr-2 size-4" />Ekspor</Button><Button className="bg-slate-900 text-white hover:bg-slate-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300" onClick={() => setCreateOpen(true)}><Plus className="mr-2 size-4" />Buat rencana menu</Button></div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Total rencana", value: counts.all, caption: "Semua siklus menu", icon: CalendarDays, tone: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
            { label: "Aktif / disetujui", value: counts.active, caption: "Siap dijalankan dapur", icon: Check, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
            { label: "Menunggu review", value: counts.review, caption: "Perlu tinjauan ahli gizi", icon: Clock3, tone: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
            { label: "Draft", value: counts.draft, caption: "Belum diajukan", icon: Utensils, tone: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300" },
          ].map(({ label, value, caption, icon: Icon, tone }) => <Card key={label} className="gap-4 rounded-2xl border-border/80 py-5 shadow-sm"><CardHeader className="flex flex-row items-start justify-between px-5 pb-0"><div><CardDescription>{label}</CardDescription><CardTitle className="mt-2 text-2xl">{menuPlansQuery.isLoading ? "—" : value}</CardTitle></div><span className={`flex size-10 items-center justify-center rounded-xl ${tone}`}><Icon className="size-[18px]" /></span></CardHeader><CardContent className="px-5 text-xs text-muted-foreground">{caption}</CardContent></Card>)}
        </div>

        {menuPlansQuery.isError && <Alert variant="destructive"><AlertTitle>Rencana menu gagal dimuat</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-2"><span>{menuPlansQuery.error.message}</span><Button variant="outline" size="sm" onClick={() => void menuPlansQuery.refetch()}>Coba lagi</Button></AlertDescription></Alert>}
        {createError && <Alert variant="destructive"><AlertTitle>Rencana menu belum tersimpan</AlertTitle><AlertDescription>{createError}</AlertDescription></Alert>}
        {apiNotice && <Alert><AlertTitle>Aksi belum tersedia</AlertTitle><AlertDescription className="flex items-center justify-between gap-2"><span>{apiNotice}</span><Button variant="ghost" size="sm" onClick={() => setApiNotice(null)}>Tutup</Button></AlertDescription></Alert>}
        {notice && <Alert><Sparkles className="size-4" /><AlertTitle>Berhasil</AlertTitle><AlertDescription className="flex items-center justify-between gap-2"><span>{notice}</span><Button variant="ghost" size="sm" onClick={() => setNotice("")}>Tutup</Button></AlertDescription></Alert>}

        <Card className="rounded-2xl border-border/80 shadow-sm">
          <CardHeader className="gap-4 pb-3">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center"><div><CardTitle className="text-base">Daftar rencana menu</CardTitle><CardDescription className="mt-1">Kelola siklus menu berdasarkan dapur dan periode pelayanan.</CardDescription></div><Tabs value={activeTab} onValueChange={(value) => { setActiveTab(value); setPage(1); }}><TabsList><TabsTrigger value="semua">Semua <span className="ml-1.5 text-xs text-muted-foreground">{counts.all}</span></TabsTrigger><TabsTrigger value="aktif">Aktif</TabsTrigger><TabsTrigger value="perlu-aksi">Perlu aksi</TabsTrigger></TabsList></Tabs></div>
            <Separator />
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="relative w-full xl:max-w-sm"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Cari nama rencana atau dapur..." className="pl-9" /></div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Select value={kitchenFilter} onValueChange={(value) => { setKitchenFilter(value); setPage(1); }}><SelectTrigger className="w-full sm:w-[210px]"><Users className="mr-2 size-4 text-muted-foreground" /><SelectValue placeholder="Semua dapur" /></SelectTrigger><SelectContent><SelectItem value="all">Semua dapur</SelectItem>{kitchens.map((kitchen) => <SelectItem key={kitchen.id} value={kitchen.id}>{kitchen.name}</SelectItem>)}</SelectContent></Select>
                <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}><SelectTrigger className="w-full sm:w-[180px]"><ListFilter className="mr-2 size-4 text-muted-foreground" /><SelectValue placeholder="Semua status" /></SelectTrigger><SelectContent><SelectItem value="all">Semua status</SelectItem>{Object.entries(statusMeta).map(([status, meta]) => <SelectItem key={status} value={status}>{meta.label}</SelectItem>)}</SelectContent></Select>
                <Button variant="outline" className="col-span-2 sm:col-span-1" onClick={() => { setQuery(""); setStatusFilter("all"); setKitchenFilter("all"); setActiveTab("semua"); setPage(1); }}><Filter className="mr-2 size-4" />Reset filter</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {menuPlansQuery.isLoading ? <div className="space-y-3 p-6">{[0, 1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div> : visiblePlans.length ? <Table><TableHeader><TableRow className="bg-muted/40 hover:bg-muted/40"><TableHead className="pl-6">Nama rencana</TableHead><TableHead>Periode</TableHead><TableHead>Dapur</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Porsi</TableHead><TableHead className="text-right">Est. biaya</TableHead><TableHead className="pr-6 text-right">Aksi</TableHead></TableRow></TableHeader><TableBody>{visiblePlans.map((plan) => <TableRow key={plan.id} className="cursor-pointer" onClick={() => setSelectedPlan(plan)}><TableCell className="pl-6"><div className="font-medium">{plan.name}</div><div className="mt-1 text-xs text-muted-foreground">{plan.id.slice(0, 8)} · diperbarui {formatShortDate(plan.updatedAt.slice(0, 10))}</div></TableCell><TableCell><div className="whitespace-nowrap text-sm">{formatPeriod(plan.periodStart, plan.periodEnd)}</div><div className="mt-1 text-xs text-muted-foreground">{plan.menuDays || "—"} hari layanan</div></TableCell><TableCell><span className="inline-flex max-w-[190px] items-center gap-1.5 truncate text-sm"><Users className="size-3.5 shrink-0 text-muted-foreground" />{plan.kitchen.name}</span></TableCell><TableCell><StatusBadge status={plan.status} /></TableCell><TableCell className="text-right tabular-nums">{plan.servings ? plan.servings.toLocaleString("id-ID") : "—"}</TableCell><TableCell className="text-right tabular-nums">{plan.estimatedCost ? formatRupiah(plan.estimatedCost) : "—"}</TableCell><TableCell className="pr-6 text-right"><Button variant="ghost" size="icon" aria-label={`Lihat ${plan.name}`} onClick={(event) => { event.stopPropagation(); setSelectedPlan(plan); }}><Eye className="size-4" /></Button></TableCell></TableRow>)}</TableBody></Table> : <div className="px-6 py-14 text-center"><Search className="mx-auto size-8 text-muted-foreground/50" /><p className="mt-3 text-sm font-medium">{activeTab === "semua" ? "Tidak ada rencana yang cocok" : "Tidak ada rencana pada kategori ini"}</p><p className="mt-1 text-xs text-muted-foreground">Coba ubah kata kunci atau filter yang dipilih.</p><Button variant="link" onClick={() => { setQuery(""); setStatusFilter("all"); setKitchenFilter("all"); setActiveTab("semua"); setPage(1); }}>Hapus semua filter</Button></div>}
            <div className="flex flex-col justify-between gap-3 border-t px-5 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center"><span>Menampilkan {visiblePlans.length} dari {totalPlans} rencana</span><div className="flex items-center gap-1"><Button variant="outline" size="icon" className="size-8" disabled={page <= 1 || menuPlansQuery.isFetching} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="size-4" /></Button><span className="px-2">Halaman {page} dari {totalPages}</span><Button variant="outline" size="icon" className="size-8" disabled={page >= totalPages || menuPlansQuery.isFetching} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}><ChevronRight className="size-4" /></Button></div></div>
          </CardContent>
        </Card>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
          <Card className="rounded-2xl border-border/80 shadow-sm"><CardHeader className="flex flex-row items-start justify-between"><div><CardTitle className="text-base">Preview siklus aktif</CardTitle><CardDescription className="mt-1">{plans.find((plan) => plan.status === "ACTIVE")?.name ?? "Belum ada siklus aktif"}</CardDescription></div>{plans.some((plan) => plan.status === "ACTIVE") && <StatusBadge status="ACTIVE" />}</CardHeader><CardContent className="space-y-3">{plans.find((plan) => plan.status === "ACTIVE") ? <><div className="rounded-xl border p-4"><p className="text-sm font-medium">{plans.find((plan) => plan.status === "ACTIVE")?.kitchen.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatPeriod(plans.find((plan) => plan.status === "ACTIVE")!.periodStart, plans.find((plan) => plan.status === "ACTIVE")!.periodEnd)}</p><p className="mt-3 text-xs text-muted-foreground">{plans.find((plan) => plan.status === "ACTIVE")!.itemCount} hidangan tercatat. Detail resep dan gizi akan tersedia setelah modul resep terhubung.</p></div><Button variant="outline" className="w-full" onClick={() => setSelectedPlan(plans.find((plan) => plan.status === "ACTIVE") ?? null)}>Lihat detail siklus <ArrowRight className="ml-2 size-4" /></Button></> : <div className="py-10 text-center text-sm text-muted-foreground">Tidak ada rencana berstatus aktif.</div>}</CardContent></Card>
          <Card className="rounded-2xl border-border/80 shadow-sm"><CardHeader><div className="flex items-center gap-2"><Leaf className="size-4 text-emerald-600" /><CardTitle className="text-base">Ringkasan menu aktif</CardTitle></div><CardDescription>Data berdasarkan item menu yang tersimpan</CardDescription></CardHeader><CardContent className="space-y-4">{plans.find((plan) => plan.status === "ACTIVE") ? <><div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Hidangan terjadwal</p><p className="mt-2 text-3xl font-semibold">{plans.find((plan) => plan.status === "ACTIVE")!.itemCount}</p><p className="mt-1 text-xs text-muted-foreground">item pada rencana aktif</p></div><div className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-relaxed text-blue-900 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-100"><CircleHelp className="mt-0.5 size-4 shrink-0" /><p>Data gizi belum tersedia pada ringkasan rencana. Nilai gizi hanya dapat ditampilkan setelah kalkulasi resep dan snapshot nutrisi tersedia.</p></div></> : <p className="py-8 text-center text-sm text-muted-foreground">Ringkasan akan muncul setelah ada menu aktif.</p>}</CardContent></Card>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row"><span>MBG-ERP · Perencanaan menu & gizi</span><span>Data rencana menu dari server</span></div>
      </main>

      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) setCreateError(null); }}><DialogContent><DialogHeader><DialogTitle>Buat rencana menu</DialogTitle><DialogDescription>Simpan draft siklus menu ke database.</DialogDescription></DialogHeader>{kitchens.length === 0 && <Alert><AlertTitle>Dapur aktif belum tersedia</AlertTitle><AlertDescription>Tambahkan dapur aktif sebelum membuat rencana menu.</AlertDescription></Alert>}<form id="create-menu-plan" onSubmit={createPlan} className="space-y-4"><div className="space-y-2"><Label htmlFor="plan-name">Nama rencana</Label><Input id="plan-name" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Contoh: Siklus Menu Minggu 1" required maxLength={160} /></div><div className="space-y-2"><Label>Dapur</Label><Select value={selectedKitchenId} onValueChange={setNewKitchen} disabled={!kitchens.length}><SelectTrigger><SelectValue placeholder="Pilih dapur" /></SelectTrigger><SelectContent>{kitchens.map((kitchen) => <SelectItem key={kitchen.id} value={kitchen.id}>{kitchen.name}</SelectItem>)}</SelectContent></Select></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="plan-start">Mulai</Label><Input id="plan-start" type="date" value={newStart} onChange={(event) => setNewStart(event.target.value)} required /></div><div className="space-y-2"><Label htmlFor="plan-end">Selesai</Label><Input id="plan-end" type="date" min={newStart || undefined} value={newEnd} onChange={(event) => setNewEnd(event.target.value)} required /></div></div>{newEnd && newStart && newEnd < newStart && <p className="text-xs text-destructive">Tanggal selesai harus setelah tanggal mulai.</p>}</form>{createError && <p role="alert" className="text-sm text-destructive">{createError}</p>}<DialogFooter><Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button><Button type="submit" form="create-menu-plan" disabled={!newName.trim() || !selectedKitchenId || !newStart || !newEnd || newEnd < newStart || createMenuPlanMutation.isPending}>{createMenuPlanMutation.isPending ? "Menyimpan…" : "Simpan draft"}</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={Boolean(selectedPlan)} onOpenChange={(open) => { if (!open) setSelectedPlan(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"><DialogHeader><div className="flex flex-wrap items-center gap-2"><DialogTitle>{selectedPlan?.name}</DialogTitle>{selectedPlan && <StatusBadge status={selectedPlan.status} />}</div><DialogDescription>{selectedPlan && `${selectedPlan.id.slice(0, 8)} · ${selectedPlan.kitchen.name} · ${formatPeriod(selectedPlan.periodStart, selectedPlan.periodEnd)}`}</DialogDescription></DialogHeader>{selectedPlan && <div className="space-y-5"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{ label: "Hari layanan", value: selectedPlan.menuDays || "—" }, { label: "Total porsi", value: selectedPlan.servings ? selectedPlan.servings.toLocaleString("id-ID") : "—" }, { label: "Jenis resep", value: selectedPlan.recipes || "—" }, { label: "Estimasi biaya", value: selectedPlan.estimatedCost ? formatRupiah(selectedPlan.estimatedCost) : "—" }].map((item) => <div key={item.label} className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">{item.label}</p><p className="mt-1 text-sm font-semibold">{item.value}</p></div>)}</div><Separator /><div><h3 className="mb-3 text-sm font-semibold">Rencana hidangan</h3><div className="space-y-2">{selectedPlan.items.length ? selectedPlan.items.map((item) => <div key={item.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[120px_1fr_auto]"><p className="text-xs font-medium text-muted-foreground">{formatShortDate(item.serviceDate)}</p><p className="text-sm">{item.recipeName}</p><p className="whitespace-nowrap text-xs text-muted-foreground">{item.plannedServings.toLocaleString("id-ID")} porsi</p></div>) : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Belum ada hidangan yang ditambahkan ke rencana ini.</p>}</div></div><div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"><CircleHelp className="size-4 shrink-0" /><p>Resep, bahan, serta angka gizi dan biaya pada halaman ini merupakan data contoh. Perhitungan tervalidasi akan dibuat saat backend menu dan resep tersedia.</p></div></div>}<DialogFooter className="flex-col-reverse sm:flex-row"><Button type="button" variant="outline" onClick={() => selectedPlan && duplicatePlan(selectedPlan)}><Copy className="mr-2 size-4" />Duplikasi draft</Button>{selectedPlan?.status === "DRAFT" && <Button type="button" onClick={() => selectedPlan && submitForReview(selectedPlan.id)}>Ajukan review <ArrowRight className="ml-2 size-4" /></Button>}</DialogFooter></DialogContent></Dialog>
    </div>
  );
}
