"use client";

import { useState } from "react";
import Link from "next/link";
import { Banknote, LayoutDashboard, Menu as MenuIcon, PackageCheck, ShoppingCart, Utensils } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const navigation = [
  { label: "Ringkasan", href: "/dashboard", icon: LayoutDashboard },
  { label: "Perencanaan menu", href: "/dashboard/menu", icon: Utensils },
  { label: "Pengadaan", href: "/dashboard/procurement", icon: ShoppingCart },
  { label: "Penerimaan barang", href: "/dashboard/receipts", icon: PackageCheck },
  { label: "Keuangan", href: "/dashboard/finance", icon: Banknote },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
        <div className="flex size-10 items-center justify-center rounded-xl bg-amber-400 text-slate-950"><Utensils className="size-5" aria-hidden="true" /></div>
        <div><p className="font-bold tracking-tight">MBG<span className="text-amber-400">.ERP</span></p><p className="text-xs text-slate-400">Manajemen operasional</p></div>
      </div>
      <div className="px-4 pt-7">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Workspace</p>
        <nav aria-label="Navigasi dashboard" className="mt-3 space-y-1">
          {navigation.map(({ label, href, icon: Icon }, index) => (
            <Link key={href} href={href} onClick={onNavigate} aria-current={index === 0 ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${index === 0 ? "bg-white/10 font-medium text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
              <Icon className="size-[18px]" aria-hidden="true" />{label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mt-auto border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <Avatar className="size-9"><AvatarFallback className="bg-amber-400/15 text-xs font-semibold text-amber-300">AD</AvatarFallback></Avatar>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">Admin Dapur</p><p className="truncate text-xs text-slate-400">Organisasi aktif</p></div>
          <span className="size-2 rounded-full bg-emerald-400" aria-label="Aktif" />
        </div>
      </div>
    </div>
  );
}

export function DashboardSidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] border-r border-slate-800 lg:block"><SidebarContent /></aside>
      <div className="fixed left-4 top-5 z-40 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild><Button variant="outline" size="icon" aria-label="Buka navigasi"><MenuIcon className="size-4" /></Button></SheetTrigger>
          <SheetContent side="left" showCloseButton={false} className="w-[280px] border-0 bg-slate-950 p-0 text-slate-100 sm:max-w-[280px]">
            <SheetTitle className="sr-only">Navigasi MBG ERP</SheetTitle><SidebarContent onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
