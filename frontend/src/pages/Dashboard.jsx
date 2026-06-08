import React, { useEffect, useState } from "react";
import { api, fmtMoney } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Package, ShoppingCart, Truck, Users, Boxes, Tag } from "lucide-react";

function StatCard({ label, value, icon: Icon, sub, testid }) {
  return (
    <Card className="p-5 border-zinc-200 shadow-none" data-testid={testid}>
      <div className="flex items-center justify-between">
        <div className="overline">{label}</div>
        <Icon className="h-4 w-4 text-zinc-400" />
      </div>
      <div className="mt-3 font-mono font-semibold text-3xl tracking-tight">{value}</div>
      {sub && <div className="text-xs text-zinc-500 mt-1">{sub}</div>}
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.get("/dashboard/stats")
      .then((r) => { if (!cancelled) setStats(r.data); })
      .catch((err) => {
        console.error("Dashboard stats failed:", err);
        if (!cancelled) setStats({});
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="p-6 sm:p-10 max-w-[1600px] mx-auto">
      <div className="mb-8">
        <div className="overline">Bienvenido, {user?.name}</div>
        <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight mt-2">Panel general</h1>
        <p className="text-zinc-500 mt-2">Resumen operativo de hoy.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Ventas hoy"
          value={fmtMoney(stats?.ventas_hoy_total || 0)}
          icon={ShoppingCart}
          sub={`${stats?.ventas_hoy_count || 0} tickets`}
          testid="stat-ventas-hoy"
        />
        <StatCard
          label="Compras hoy"
          value={fmtMoney(stats?.compras_hoy_total || 0)}
          icon={Truck}
          sub={`${stats?.compras_hoy_count || 0} órdenes`}
          testid="stat-compras-hoy"
        />
        <StatCard
          label="Productos"
          value={stats?.productos_count ?? "—"}
          icon={Package}
          sub="catálogo activo"
          testid="stat-productos"
        />
        <StatCard
          label="Clientes"
          value={stats?.clientes_count ?? "—"}
          icon={Users}
          sub="registrados"
          testid="stat-clientes"
        />
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-6 border-zinc-200 shadow-none lg:col-span-2">
          <div className="overline mb-4">Atajos rápidos</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <a href="/pos" className="border border-zinc-200 rounded-md p-4 hover:border-[#0047FF] hover:bg-blue-50/40 transition-colors" data-testid="shortcut-pos">
              <Tag className="h-5 w-5 text-[#0047FF] mb-2" />
              <div className="font-semibold">Nueva Venta</div>
              <div className="text-xs text-zinc-500 mt-0.5">Escanear + cobrar</div>
            </a>
            <a href="/compras" className="border border-zinc-200 rounded-md p-4 hover:border-[#0047FF] hover:bg-blue-50/40 transition-colors" data-testid="shortcut-compras">
              <Truck className="h-5 w-5 text-[#0047FF] mb-2" />
              <div className="font-semibold">Nueva Compra</div>
              <div className="text-xs text-zinc-500 mt-0.5">Recibir mercancía</div>
            </a>
            <a href="/productos" className="border border-zinc-200 rounded-md p-4 hover:border-[#0047FF] hover:bg-blue-50/40 transition-colors" data-testid="shortcut-productos">
              <Package className="h-5 w-5 text-[#0047FF] mb-2" />
              <div className="font-semibold">Productos</div>
              <div className="text-xs text-zinc-500 mt-0.5">Catálogo</div>
            </a>
            <a href="/proveedores" className="border border-zinc-200 rounded-md p-4 hover:border-[#0047FF] hover:bg-blue-50/40 transition-colors" data-testid="shortcut-proveedores">
              <Boxes className="h-5 w-5 text-[#0047FF] mb-2" />
              <div className="font-semibold">Proveedores</div>
              <div className="text-xs text-zinc-500 mt-0.5">Códigos de barras</div>
            </a>
            <a href="/reportes" className="border border-zinc-200 rounded-md p-4 hover:border-[#0047FF] hover:bg-blue-50/40 transition-colors" data-testid="shortcut-reportes">
              <Tag className="h-5 w-5 text-[#0047FF] mb-2" />
              <div className="font-semibold">Reportes</div>
              <div className="text-xs text-zinc-500 mt-0.5">Análisis</div>
            </a>
          </div>
        </Card>
        <Card className="p-6 border-zinc-200 shadow-none">
          <div className="overline mb-3">Inventario global</div>
          <div className="space-y-3">
            <div className="flex items-end justify-between">
              <span className="text-sm text-zinc-600">Proveedores</span>
              <span className="font-mono text-2xl font-medium">{stats?.proveedores_count ?? "—"}</span>
            </div>
            <div className="h-px bg-zinc-200" />
            <div className="text-xs text-zinc-500 leading-relaxed">
              El inventario se mide en <span className="font-mono">kilos</span>, <span className="font-mono">piezas</span> y <span className="font-mono">cajas</span>. Consulta el reporte de inventario para detalle por SKU.
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
