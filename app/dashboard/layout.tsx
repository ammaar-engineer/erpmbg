import type { ReactNode } from "react";
import { DashboardSidebar } from "@/app/dashboard/components/dashboard-sidebar";

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar />
      <div className="min-h-screen lg:pl-[260px]">{children}</div>
    </div>
  );
}
