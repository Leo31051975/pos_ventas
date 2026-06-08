import React, { useEffect, useState } from "react";
import { api, fmtMoney, fmtNumber } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export default function Reportes() {
  const [tab, setTab] = useState("ventas-cliente");
  const [vCliente, setVCliente] = useState([]);
  const [cProv, setCProv] = useState([]);
  const [inv, setInv] = useState({ productos: [], totales: {} });
  const [vProd, setVProd] = useState([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get("/reportes/ventas-por-cliente"),
      api.get("/reportes/compras-por-proveedor"),
      api.get("/reportes/inventario"),
      api.get("/reportes/ventas-por-producto"),
    ])
      .then(([a, b, c, d]) => {
        if (cancelled) return;
        setVCliente(a.data); setCProv(b.data); setInv(c.data); setVProd(d.data);
      })
      .catch((err) => console.error("Reportes failed:", err));
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto">
      <div className="mb-6">
        <div className="overline">Análisis</div>
        <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Reportes</h1>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="ventas-cliente" data-testid="tab-ventas-cliente">Ventas por cliente</TabsTrigger>
          <TabsTrigger value="compras-prov" data-testid="tab-compras-proveedor">Compras por proveedor</TabsTrigger>
          <TabsTrigger value="inventario" data-testid="tab-inventario">Inventario</TabsTrigger>
          <TabsTrigger value="ventas-prod" data-testid="tab-ventas-producto">Ventas por producto</TabsTrigger>
        </TabsList>

        <TabsContent value="ventas-cliente" className="mt-6">
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="report-ventas-cliente">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Cliente</th>
                  <th className="num px-4 py-3"># Ventas</th>
                  <th className="num px-4 py-3">Total</th>
                </tr>
              </thead>
              <tbody>
                {vCliente.length === 0 && <tr><td colSpan={3} className="text-center py-10 text-zinc-400 text-sm">Sin datos</td></tr>}
                {vCliente.map((r) => (
                  <tr key={r.cliente_id || r.cliente_nombre || "anon"} className="border-b border-zinc-100">
                    <td className="px-4 py-3">{r.cliente_nombre || "Público en general"}</td>
                    <td className="num px-4 py-3">{r.ventas}</td>
                    <td className="num px-4 py-3 font-semibold">{fmtMoney(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="compras-prov" className="mt-6">
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="report-compras-proveedor">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Proveedor</th>
                  <th className="num px-4 py-3"># Compras</th>
                  <th className="num px-4 py-3">Total</th>
                </tr>
              </thead>
              <tbody>
                {cProv.length === 0 && <tr><td colSpan={3} className="text-center py-10 text-zinc-400 text-sm">Sin datos</td></tr>}
                {cProv.map((r) => (
                  <tr key={r.proveedor_id || r.proveedor_nombre || "anon"} className="border-b border-zinc-100">
                    <td className="px-4 py-3">{r.proveedor_nombre || "—"}</td>
                    <td className="num px-4 py-3">{r.compras}</td>
                    <td className="num px-4 py-3 font-semibold">{fmtMoney(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="inventario" className="mt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-5 border-zinc-200 shadow-none">
              <div className="overline">Total kilos</div>
              <div className="font-mono font-semibold text-3xl mt-2">{fmtNumber(inv.totales?.total_kilos || 0, 3)}</div>
            </Card>
            <Card className="p-5 border-zinc-200 shadow-none">
              <div className="overline">Total piezas</div>
              <div className="font-mono font-semibold text-3xl mt-2">{fmtNumber(inv.totales?.total_piezas || 0, 0)}</div>
            </Card>
            <Card className="p-5 border-zinc-200 shadow-none">
              <div className="overline">Total cajas</div>
              <div className="font-mono font-semibold text-3xl mt-2">{fmtNumber(inv.totales?.total_cajas || 0, 0)}</div>
            </Card>
          </div>
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="report-inventario">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Código</th>
                  <th className="text-left px-4 py-3">Nombre</th>
                  <th className="text-left px-4 py-3">Unidad</th>
                  <th className="num px-4 py-3">Kilos</th>
                  <th className="num px-4 py-3">Piezas</th>
                  <th className="num px-4 py-3">Cajas</th>
                </tr>
              </thead>
              <tbody>
                {(inv.productos || []).map((p) => (
                  <tr key={p.id} className="border-b border-zinc-100">
                    <td className="px-4 py-3 font-mono text-sm">{p.codigo}</td>
                    <td className="px-4 py-3">{p.nombre}</td>
                    <td className="px-4 py-3 text-sm capitalize">{p.unidad_principal}</td>
                    <td className="num px-4 py-3">{fmtNumber(p.stock_kilos, 3)}</td>
                    <td className="num px-4 py-3">{fmtNumber(p.stock_piezas, 0)}</td>
                    <td className="num px-4 py-3">{fmtNumber(p.stock_cajas, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="ventas-prod" className="mt-6">
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="report-ventas-producto">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Código</th>
                  <th className="text-left px-4 py-3">Producto</th>
                  <th className="num px-4 py-3">Kilos</th>
                  <th className="num px-4 py-3">Piezas</th>
                  <th className="num px-4 py-3">Cajas</th>
                  <th className="num px-4 py-3">Total</th>
                </tr>
              </thead>
              <tbody>
                {vProd.length === 0 && <tr><td colSpan={6} className="text-center py-10 text-zinc-400 text-sm">Sin datos</td></tr>}
                {vProd.map((r) => (
                  <tr key={r.producto_id} className="border-b border-zinc-100">
                    <td className="px-4 py-3 font-mono text-sm">{r.codigo}</td>
                    <td className="px-4 py-3">{r.nombre}</td>
                    <td className="num px-4 py-3">{fmtNumber(r.kilos, 3)}</td>
                    <td className="num px-4 py-3">{fmtNumber(r.piezas, 0)}</td>
                    <td className="num px-4 py-3">{fmtNumber(r.cajas, 0)}</td>
                    <td className="num px-4 py-3 font-semibold">{fmtMoney(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
