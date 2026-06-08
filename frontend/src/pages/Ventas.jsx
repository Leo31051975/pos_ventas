import React, { useCallback, useEffect, useState } from "react";
import { api, fmtMoney, fmtDate, formatApiErrorDetail } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Ban, Printer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import TicketSale from "@/components/TicketSale";

export default function Ventas() {
  const [ventas, setVentas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [selected, setSelected] = useState(null);
  const [ticketVenta, setTicketVenta] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [motivoCancel, setMotivoCancel] = useState("");

  const load = useCallback(() => Promise.all([
    api.get("/ventas").then((r) => setVentas(r.data)),
    api.get("/productos").then((r) => setProductos(r.data)),
  ]), []);
  useEffect(() => { load(); }, [load]);

  const cancelar = async () => {
    try {
      await api.post(`/ventas/${confirmCancel.id}/cancel`, { motivo: motivoCancel });
      toast.success(`Venta ${confirmCancel.folio} cancelada. Inventario restaurado.`);
      setConfirmCancel(null);
      setMotivoCancel("");
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Error al cancelar");
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto">
      <div className="mb-6">
        <div className="overline">Historial</div>
        <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Ventas</h1>
      </div>

      <Card className="border-zinc-200 shadow-none overflow-hidden">
        <table className="w-full data-table" data-testid="ventas-table">
          <thead className="bg-zinc-50 border-b border-zinc-200">
            <tr>
              <th className="text-left px-4 py-3">Folio</th>
              <th className="text-left px-4 py-3">Fecha</th>
              <th className="text-left px-4 py-3">Cliente</th>
              <th className="text-left px-4 py-3">Vendedor</th>
              <th className="text-left px-4 py-3">Pago</th>
              <th className="num px-4 py-3">Total</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {ventas.length === 0 && (
              <tr><td colSpan={8} className="text-center py-10 text-zinc-400 text-sm">Sin ventas registradas</td></tr>
            )}
            {ventas.map((v) => (
              <tr key={v.id} className="border-b border-zinc-100 hover:bg-zinc-50/50">
                <td className="px-4 py-3 font-mono text-sm font-medium">{v.folio}</td>
                <td className="px-4 py-3 text-sm">{fmtDate(v.created_at)}</td>
                <td className="px-4 py-3 text-sm">{v.cliente_nombre || "—"}</td>
                <td className="px-4 py-3 text-sm">{v.created_by_name || "—"}</td>
                <td className="px-4 py-3 text-sm capitalize">{v.metodo_pago}</td>
                <td className="num px-4 py-3 font-semibold">{fmtMoney(v.total)}</td>
                <td className="px-4 py-3">
                  <Badge
                    variant={v.status === "completada" ? "default" : "destructive"}
                    className={v.status === "completada" ? "bg-green-100 text-green-800 hover:bg-green-100" : ""}
                  >
                    {v.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" onClick={() => setTicketVenta(v)} data-testid={`print-venta-${v.folio}`} title="Imprimir ticket">
                    <Printer className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setSelected(v)} data-testid={`view-venta-${v.folio}`}>Ver</Button>
                  {v.status === "completada" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
                      onClick={() => setConfirmCancel(v)}
                      data-testid={`cancel-venta-${v.folio}`}
                    >
                      <Ban className="h-4 w-4" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Detail */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ticket {selected?.folio}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div>
              <div className="text-sm text-zinc-500">{fmtDate(selected.created_at)} · {selected.cliente_nombre}</div>
              <table className="w-full mt-3 text-sm">
                <thead className="border-b border-zinc-200">
                  <tr>
                    <th className="text-left py-2">Producto</th>
                    <th className="text-right py-2">Kg</th>
                    <th className="text-right py-2">Pz</th>
                    <th className="text-right py-2">Cj</th>
                    <th className="text-right py-2">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((it, i) => (
                    <tr key={`${it.producto_id}-${i}`} className="border-b border-zinc-100">
                      <td className="py-2 font-mono text-xs">{it.producto_id.slice(0, 8)}</td>
                      <td className="text-right py-2 font-mono">{it.cantidad_kilos}</td>
                      <td className="text-right py-2 font-mono">{it.cantidad_piezas}</td>
                      <td className="text-right py-2 font-mono">{it.cantidad_cajas}</td>
                      <td className="text-right py-2 font-mono">{fmtMoney(it.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-right mt-3 font-mono font-bold text-xl">{fmtMoney(selected.total)}</div>
              {selected.referencia_pago && (
                <div className="text-xs mt-2 text-zinc-500">Referencia: <span className="font-mono">{selected.referencia_pago}</span></div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmCancel} onOpenChange={() => { setConfirmCancel(null); setMotivoCancel(""); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>¿Cancelar venta {confirmCancel?.folio}?</DialogTitle></DialogHeader>
          <p className="text-sm text-zinc-500">El inventario se restaurará automáticamente.</p>
          <div className="mt-3">
            <label className="text-sm font-medium">Motivo de cancelación</label>
            <textarea
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm mt-1"
              rows={3}
              placeholder="Opcional: describa el motivo"
              value={motivoCancel}
              onChange={(e) => setMotivoCancel(e.target.value)}
              data-testid="motivo-cancel-venta"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setConfirmCancel(null); setMotivoCancel(""); }}>No</Button>
            <Button onClick={cancelar} className="bg-red-600 hover:bg-red-700 text-white" data-testid="confirm-cancel-venta-btn">Sí, cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TicketSale
        open={!!ticketVenta}
        onClose={() => setTicketVenta(null)}
        venta={ticketVenta}
        productos={productos}
      />
    </div>
  );
}
