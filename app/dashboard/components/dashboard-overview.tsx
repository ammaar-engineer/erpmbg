"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  ClipboardCheck,
  FileClock,
  PackageCheck,
  RefreshCw,
  ShoppingCart,
  Utensils,
} from "lucide-react";
import { useDashboardSummary } from "@/app/dashboard/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function formatCurrency(amount: number, currencyCode = "IDR") {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    DRAFT: "Draft",
    RECEIVED: "Diterima",
    PARTIAL: "Sebagian",
    FOLLOW_UP_REQUIRED: "Perlu tindak lanjut",
    PENDING_MATCHING: "Menunggu pencocokan",
    DISCREPANCY: "Ada selisih",
    APPROVED: "Disetujui",
    PARTIALLY_PAID: "Dibayar sebagian",
    PAID: "Lunas",
  };
  return labels[status] ?? status.replaceAll("_", " ").toLowerCase();
}

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (["DISCREPANCY", "FOLLOW_UP_REQUIRED"].includes(status)) return "destructive";
  if (["APPROVED", "PAID", "RECEIVED"].includes(status)) return "secondary";
  return "outline";
}

export function DashboardOverview() {
  const [period, setPeriod] = useState("30");
  const [dateRange, setDateRange] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    const today = new Date();
    const to = today.toISOString().slice(0, 10);
    const fromDate = new Date(today);
    fromDate.setDate(today.getDate() - Number(period));
    setDateRange({ from: fromDate.toISOString().slice(0, 10), to });
  }, [period]);
  const from = dateRange?.from;
  const to = dateRange?.to;
  const summary = useDashboardSummary({ from, to });
  const data = summary.data;

  const primaryCurrency = "IDR";
  const billedTotal = data?.totalBilled.find((item) => item.currencyCode === primaryCurrency)?.amount
    ?? data?.totalBilled.reduce((total, item) => total + item.amount, 0)
    ?? 0;
  const paymentTotal = data?.payments.find((item) => item.currencyCode === primaryCurrency)?.amount
    ?? data?.payments.reduce((total, item) => total + item.amount, 0)
    ?? 0;

  const kpis = [
    {
      label: "PO aktif",
      value: data ? String(data.purchaseOrders.activeCount) : "—",
      detail: "Pesanan dalam proses",
      icon: ShoppingCart,
      accent: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
      trend: ArrowUpRight,
    },
    {
      label: "GRN terbaru",
      value: data ? String(data.receipts.count) : "—",
      detail: "Penerimaan pada periode ini",
      icon: PackageCheck,
      accent: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
      trend: ArrowDownRight,
    },
    {
      label: "Invoice ditinjau",
      value: data ? String(data.invoices.count) : "—",
      detail: "Menunggu pemeriksaan",
      icon: FileClock,
      accent: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
      trend: Activity,
    },
    {
      label: "Total tagihan",
      value: data ? formatCurrency(billedTotal, primaryCurrency) : "—",
      detail: "Nilai tagihan pada periode ini",
      icon: Banknote,
      accent: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
      trend: ArrowUpRight,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90 sm:px-7 lg:px-9">
          <div>
            <p className="text-xs text-muted-foreground">Workspace / Ringkasan</p>
            <h1 className="text-lg font-semibold tracking-tight">Dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 sm:flex">
              <span className="size-2 rounded-full bg-emerald-500" />
              MBG · Operasional
            </div>
            <Avatar className="size-9 border border-slate-200 dark:border-slate-700">
              <AvatarFallback className="text-xs font-semibold">AD</AvatarFallback>
            </Avatar>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 sm:px-7 sm:py-8 lg:px-9">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm text-muted-foreground">Ikhtisar operasional organisasi</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">Selamat datang kembali</h2>
              <p className="mt-1 text-sm text-muted-foreground">Pantau menu, pengadaan, penerimaan, dan keuangan dalam satu tempat.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="dashboard-period">Periode ringkasan</label>
              <select
                id="dashboard-period"
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="7">7 hari terakhir</option>
                <option value="30">30 hari terakhir</option>
                <option value="90">90 hari terakhir</option>
              </select>
              <Button variant="outline" onClick={() => void summary.refetch()} disabled={summary.isFetching}>
                <RefreshCw className={`mr-2 size-4 ${summary.isFetching ? "animate-spin" : ""}`} />
                Perbarui
              </Button>
            </div>
          </div>

          {summary.isError && (
            <Alert variant="destructive" className="border-red-900/60 bg-slate-900 text-red-300 [&_[data-slot=alert-description]]:text-slate-300">
              <AlertTitle>Ringkasan belum dapat dimuat</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>{summary.error.message}</span>
                <Button variant="outline" size="sm" onClick={() => void summary.refetch()}>Coba lagi</Button>
              </AlertDescription>
            </Alert>
          )}

          <section aria-label="Indikator utama" className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {kpis.map(({ label, value, detail, icon: Icon, accent, trend: Trend }) => (
              <Card key={label} className="gap-4 rounded-2xl border-slate-200/80 py-5 shadow-sm dark:border-slate-800">
                <CardHeader className="flex flex-row items-start justify-between gap-2 px-5 pb-0">
                  <div>
                    <CardDescription>{label}</CardDescription>
                    <CardTitle className="mt-2 text-2xl font-semibold tracking-tight">{summary.isLoading ? <span className="inline-block h-7 w-20 animate-pulse rounded bg-muted" /> : value}</CardTitle>
                  </div>
                  <span className={`flex size-10 items-center justify-center rounded-xl ${accent}`}><Icon className="size-[18px]" aria-hidden="true" /></span>
                </CardHeader>
                <CardContent className="flex items-center gap-1.5 px-5 text-xs text-muted-foreground">
                  <Trend className="size-3.5" aria-hidden="true" />{detail}
                </CardContent>
              </Card>
            ))}
          </section>

          <section className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,0.85fr)]">
            <Card className="gap-0 overflow-hidden rounded-2xl border-slate-200/80 py-0 shadow-sm dark:border-slate-800">
              <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 py-5 dark:border-slate-800">
                <div>
                  <CardTitle className="text-base">Penerimaan terbaru</CardTitle>
                  <CardDescription className="mt-1">Aktivitas GRN pada periode yang dipilih</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild><Link href="/dashboard/receipts">Semua <ArrowRight className="ml-1 size-4" /></Link></Button>
              </CardHeader>
              <CardContent className="p-0">
                {summary.isLoading ? (
                  <div className="space-y-4 p-5">{[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded-lg bg-muted" />)}</div>
                ) : data?.recentGoodsReceipts.length ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentGoodsReceipts.slice(0, 5).map((receipt) => (
                      <div key={receipt.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><ClipboardCheck className="size-[18px]" /></span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{receipt.grnNumber}</p>
                            <p className="mt-1 truncate text-xs text-muted-foreground">{receipt.purchaseOrderNumber ?? "PO terkait"} · {receipt.kitchenName ?? "Dapur"}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 pl-[52px] sm:pl-0">
                          <Badge variant={statusVariant(receipt.status)}>{statusLabel(receipt.status)}</Badge>
                          <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(receipt.receivedAt)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center">
                    <PackageCheck className="mx-auto size-8 text-muted-foreground/50" />
                    <p className="mt-3 text-sm font-medium">Belum ada penerimaan</p>
                    <p className="mt-1 text-xs text-muted-foreground">Data GRN akan muncul setelah penerimaan dicatat.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="gap-0 overflow-hidden rounded-2xl border-slate-200/80 py-0 shadow-sm dark:border-slate-800">
              <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 py-5 dark:border-slate-800">
                <div>
                  <CardTitle className="text-base">Perlu ditinjau</CardTitle>
                  <CardDescription className="mt-1">Invoice menunggu tindak lanjut</CardDescription>
                </div>
                <Badge variant="outline">{data?.invoicesToReview.length ?? "—"}</Badge>
              </CardHeader>
              <CardContent className="p-0">
                {summary.isLoading ? (
                  <div className="space-y-4 p-5">{[0, 1].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div>
                ) : data?.invoicesToReview.length ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.invoicesToReview.slice(0, 4).map((invoice) => (
                      <div key={invoice.id} className="px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{invoice.partnerName}</p>
                            <p className="mt-1 truncate text-xs text-muted-foreground">{invoice.invoiceNumber} · {formatDate(invoice.invoiceDate)}</p>
                          </div>
                          <p className="whitespace-nowrap text-sm font-semibold">{formatCurrency(invoice.totalAmount, invoice.currencyCode)}</p>
                        </div>
                        <Badge className="mt-2" variant={statusVariant(invoice.status)}>{statusLabel(invoice.status)}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center">
                    <FileClock className="mx-auto size-8 text-muted-foreground/50" />
                    <p className="mt-3 text-sm font-medium">Semua sudah tertangani</p>
                    <p className="mt-1 text-xs text-muted-foreground">Invoice yang perlu ditinjau akan tampil di sini.</p>
                  </div>
                )}
              </CardContent>
              <div className="border-t border-slate-100 p-3 dark:border-slate-800">
                <Button variant="ghost" className="w-full justify-between" asChild><Link href="/dashboard/finance">Buka modul keuangan <ArrowRight className="size-4" /></Link></Button>
              </div>
            </Card>
          </section>

          <section className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,0.85fr)]">
            <Card className="rounded-2xl border-slate-200/80 shadow-sm dark:border-slate-800">
              <CardHeader>
                <div className="flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground" /><CardTitle className="text-base">Aktivitas operasional</CardTitle></div>
                <CardDescription>Ikhtisar pembayaran tercatat dan siklus kerja utama.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-900">
                  <div>
                    <p className="text-xs text-muted-foreground">Pembayaran tercatat</p>
                    <p className="mt-1 text-2xl font-semibold">{summary.isLoading ? "—" : formatCurrency(paymentTotal, primaryCurrency)}</p>
                  </div>
                  <Badge variant="secondary">Pembayaran eksternal</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { title: "Rencanakan menu", description: "Susun rencana dan kebutuhan", href: "/dashboard/menu", icon: Utensils },
                    { title: "Buat pengadaan", description: "Kelola PO untuk dapur", href: "/dashboard/procurement", icon: ShoppingCart },
                    { title: "Catat penerimaan", description: "Rekam GRN aktual", href: "/dashboard/receipts", icon: PackageCheck },
                  ].map(({ title, description, href, icon: Icon }) => (
                    <Link key={href} href={href} className="group rounded-xl border border-slate-200 p-4 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900">
                      <Icon className="size-5 text-slate-500" aria-hidden="true" />
                      <p className="mt-3 text-sm font-medium">{title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
                      <ArrowRight className="mt-3 size-4 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-200/80 shadow-sm dark:border-slate-800">
              <CardHeader>
                <CardTitle className="text-base">Alur kerja MVP</CardTitle>
                <CardDescription>Dari perencanaan hingga pencatatan pembayaran.</CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="space-y-0">
                  {[
                    { title: "Perencanaan menu", href: "/dashboard/menu", state: "Menu & resep" },
                    { title: "Pengadaan / PO", href: "/dashboard/procurement", state: "Pemesanan bahan" },
                    { title: "Penerimaan / GRN", href: "/dashboard/receipts", state: "Barang aktual" },
                    { title: "Invoice & pembayaran", href: "/dashboard/finance", state: "Pencocokan & rekap" },
                  ].map(({ title, href, state }, index, items) => (
                    <li key={href} className="relative flex gap-3 pb-5 last:pb-0">
                      {index < items.length - 1 && <span className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />}
                      <span className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${index === 0 ? "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200" : "border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900"}`}>{index + 1}</span>
                      <Link href={href} className="pt-0.5 hover:underline">
                        <p className="text-sm font-medium">{title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{state}</p>
                      </Link>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </section>

              <footer className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-5 text-xs text-muted-foreground dark:border-slate-800 sm:flex-row">
            <p>MBG-ERP · Ringkasan operasional</p>
            <p>Data ditampilkan berdasarkan organisasi dan dapur aktif Anda.</p>
          </footer>
        </main>
    </div>
  );
}
