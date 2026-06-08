import React, { useCallback, useEffect, useRef, useState } from "react";
import { api, fmtMoney, fmtNumber, fmtDate, formatApiErrorDetail } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScanBarcode, Camera, Trash2, Ban, CheckCircle2 } from "lucide-react";
import BarcodeScanner from "@/components/BarcodeScanner";
import { toast } from "sonner";

export default function Compras() {
  const [tab, setTab] = useState("nueva");
  const [productos, setProductos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [proveedorId, setProveedorId] = useState("");
  const [scanInput, setScanInput] = useState("");
  const [showCamera, setShowCamera] = useState(false);
  const [items, setItems] = useState([]);
  const [metodoPago, setMetodoPago] = useState("transferencia");
  const [referenciaPago, setReferenciaPago] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [compras, setCompras] = useState([]);
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [motivoCancel, setMotivoCancel] = useState("");
  const inputRef = useRef(null);

  const loadAll = useCallback(async () => {
    const [p, pr, c] = await Promise.all([
      api.get("/productos"),
      api.get("/proveedores"),
      api.get("/compras"),
    ]);
    setProductos(p.data);
    setProveedores(pr.data);
    setCompras(c.data);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const addItem = (producto, cantidad_kilos = 0, cantidad_piezas = 0, cantidad_cajas = 0) => {
    if (!cantidad_kilos && !cantidad_piezas && !cantidad_cajas) {
      if (producto.unidad_principal === "kilos") cantidad_kilos = producto.cantidad_empaque || 1;
      else if (producto.unidad_principal === "cajas") cantidad_cajas = producto.cantidad_empaque || 1;
      else cantidad_piezas = producto.cantidad_empaque || 1;
    }
    let qty = 0;
    if (producto.unidad_principal === "kilos") qty = Number(cantidad_kilos || 0);
    else if (producto.unidad_principal === "piezas") qty = Number(cantidad_piezas || 0);
    else if (producto.unidad_principal === "cajas") qty = Number(cantidad_cajas || 0);
    const subtotal = Number(producto.precio_compra) * qty;
    setItems((prev) => [
      ...prev,
      {
        key: Date.now() + Math.random(),
        producto,
        cantidad_kilos: Number(cantidad_kilos) || 0,
        cantidad_piezas: Number(cantidad_piezas) || 0,
        cantidad_cajas: Number(cantidad_cajas) || 0,
        precio_unitario: Number(producto.precio_compra) || 0,
        subtotal,
      },
    ]);
  };

  const recalc = (it) => {
    const prod = it.producto;
    let qty = 0;
    if (prod.unidad_principal === "kilos") qty = Number(it.cantidad_kilos || 0);
    else if (prod.unidad_principal === "piezas") qty = Number(it.cantidad_piezas || 0);
    else if (prod.unidad_principal === "cajas") qty = Number(it.cantidad_cajas || 0);
    return Number(it.precio_unitario) * qty;
  };

  const updateItem = (key, patch) => {
    setItems((prev) => prev.map((it) => (it.key !== key ? it : { ...it, ...patch, subtotal: recalc({ ...it, ...patch }) })));
  };

  const removeItem = (key) => setItems((prev) => prev.filter((it) => it.key !== key));

  const total = items.reduce((s, i) => s + i.subtotal, 0);

  const handleScan = async (raw) => {
    setScanInput("");
    setShowCamera(false);
    try {
      const { data } = await api.post("/barcode/parse", {
        barcode: raw.trim(),
        proveedor_id: proveedorId || null,
      });
      if (data.matched && data.producto) {
        if (data.mode === "supplier" && data.kilos > 0) {
          addItem(data.producto, data.kilos, 0, 0);
          toast.success(`+${fmtNumber(data.kilos, 3)} kg · ${data.producto.nombre}`);
        } else {
          addItem(data.producto);
          toast.success(`+1 · ${data.producto.nombre}`);
        }
      } else {
        toast.error(`Código no reconocido: ${raw}`);
      }
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Error");
    }
    inputRef.current?.focus();
  };

  const submitScan = (e) => { e.preventDefault(); if (scanInput.trim()) handleScan(scanInput.trim()); };

  const finalize = async () => {
    if (!proveedorId) { toast.error("Selecciona un proveedor"); return; }
    if (items.length === 0) { toast.error("Agrega productos"); return; }
    setBusy(true);
    try {
      const payload = {
        proveedor_id: proveedorId,
        items: items.map((it) => ({
          producto_id: it.producto.id,
          cantidad_kilos: it.cantidad_kilos,
          cantidad_piezas: it.cantidad_piezas,
          cantidad_cajas: it.cantidad_cajas,
          precio_unitario: it.precio_unitario,
          subtotal: it.subtotal,
        })),
        metodo_pago: metodoPago,
        referencia_pago: referenciaPago,
        total,
        notas: "",
      };
      const { data } = await api.post("/compras", payload);
      toast.success(`Compra ${data.folio} registrada. Inventario actualizado.`);
      setItems([]);
      setReferenciaPago("");
      setConfirmOpen(false);
      loadAll();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Error al guardar");
    } finally {
      setBusy(false);
    }
  };

  const cancelarCompra = async () => {
    try {
      await api.post(`/compras/${confirmCancel.id}/cancel`, { motivo: motivoCancel });
      toast.success(`Compra ${confirmCancel.folio} cancelada. Inventario revertido.`);
      setConfirmCancel(null);
      setMotivoCancel("");
      loadAll();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Error");
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1800px] mx-auto">
      <div className="mb-6">
        <div className="overline">Almacén</div>
        <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Compras</h1>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="nueva" data-testid="tab-nueva-compra">Nueva compra</TabsTrigger>
          <TabsTrigger value="historial" data-testid="tab-historial-compras">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="nueva" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              <Card className="p-5 border-zinc-200 shadow-none">
                <Label className="overline">Proveedor</Label>
                <Select value={proveedorId} onValueChange={setProveedorId}>
                  <SelectTrigger className="mt-2 h-11" data-testid="compras-proveedor-select">
                    <SelectValue placeholder="Selecciona proveedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {proveedores.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <form onSubmit={submitScan} className="mt-4">
                  <Label className="overline">Escanear / Capturar código</Label>
                  <div className="mt-2 flex gap-2">
                    <div className="relative flex-1">
                      <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                      <Input
                        ref={inputRef}
                        value={scanInput}
                        onChange={(e) => setScanInput(e.target.value)}
                        placeholder="0090010202127560017"
                        className="pl-10 h-12 font-mono text-lg"
                        data-testid="compras-scan-input"
                      />
                    </div>
                    <Button type="button" variant="outline" onClick={() => setShowCamera((v) => !v)} className="h-12">
                      <Camera className="h-4 w-4" />
                    </Button>
                    <Button type="submit" className="h-12 bg-[#0047FF] hover:bg-[#0035CC] text-white px-6">Agregar</Button>
                  </div>
                </form>
                {showCamera && <div className="mt-4"><BarcodeScanner onScan={handleScan} onClose={() => setShowCamera(false)} /></div>}

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Select onValueChange={(v) => { const p = productos.find((x) => x.id === v); if (p) addItem(p); }}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Agregar manualmente…" />
                    </SelectTrigger>
                    <SelectContent>
                      {productos.map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre} · {p.codigo}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </Card>

              <Card className="border-zinc-200 shadow-none overflow-hidden">
                <table className="w-full data-table">
                  <thead className="bg-zinc-50 border-b border-zinc-200">
                    <tr>
                      <th className="text-left px-4 py-3">Producto</th>
                      <th className="num px-3 py-3">KG</th>
                      <th className="num px-3 py-3">Pz</th>
                      <th className="num px-3 py-3">Cj</th>
                      <th className="num px-3 py-3">P.Unit</th>
                      <th className="num px-3 py-3">Subtotal</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 && <tr><td colSpan={7} className="text-center py-10 text-zinc-400 text-sm">Agrega productos al pedido</td></tr>}
                    {items.map((it) => (
                      <tr key={it.key} className="border-b border-zinc-100">
                        <td className="px-4 py-2"><div className="text-sm font-medium">{it.producto.nombre}</div><div className="text-xs text-zinc-500 font-mono">{it.producto.codigo}</div></td>
                        <td className="num px-3 py-2">
                          {it.producto.multi_inventario || it.producto.unidad_principal === "kilos" ? (
                            <Input type="number" step="0.001" value={it.cantidad_kilos} onChange={(e) => updateItem(it.key, { cantidad_kilos: Number(e.target.value) })} className="h-8 w-20 text-right font-mono" />
                          ) : (
                            <span className="text-zinc-300 font-mono text-sm">—</span>
                          )}
                        </td>
                        <td className="num px-3 py-2">
                          {it.producto.multi_inventario || it.producto.unidad_principal === "piezas" ? (
                            <Input type="number" value={it.cantidad_piezas} onChange={(e) => updateItem(it.key, { cantidad_piezas: Number(e.target.value) })} className="h-8 w-20 text-right font-mono" />
                          ) : (
                            <span className="text-zinc-300 font-mono text-sm">—</span>
                          )}
                        </td>
                        <td className="num px-3 py-2">
                          {it.producto.multi_inventario || it.producto.unidad_principal === "cajas" ? (
                            <Input type="number" value={it.cantidad_cajas} onChange={(e) => updateItem(it.key, { cantidad_cajas: Number(e.target.value) })} className="h-8 w-20 text-right font-mono" />
                          ) : (
                            <span className="text-zinc-300 font-mono text-sm">—</span>
                          )}
                        </td>
                        <td className="num px-3 py-2"><Input type="number" step="0.01" value={it.precio_unitario} onChange={(e) => updateItem(it.key, { precio_unitario: Number(e.target.value) })} className="h-8 w-24 text-right font-mono" /></td>
                        <td className="num px-3 py-2 font-semibold">{fmtMoney(it.subtotal)}</td>
                        <td className="px-3 py-2 text-right"><Button variant="ghost" size="sm" onClick={() => removeItem(it.key)} className="text-red-600"><Trash2 className="h-4 w-4" /></Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </div>

            <div className="lg:col-span-4">
              <Card className="p-5 border-zinc-200 shadow-none sticky top-6">
                <div className="overline mb-3">Forma de pago</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { v: "efectivo", l: "Efectivo" },
                    { v: "transferencia", l: "Transfer." },
                    { v: "tarjeta", l: "Tarjeta" },
                  ].map((m) => (
                    <button
                      key={m.v}
                      type="button"
                      onClick={() => setMetodoPago(m.v)}
                      className={`h-11 rounded-md border text-sm font-medium ${metodoPago === m.v ? "bg-[#0047FF] border-[#0047FF] text-white" : "border-zinc-200 hover:border-[#0047FF] text-zinc-700"}`}
                      data-testid={`compras-payment-${m.v}`}
                    >
                      {m.l}
                    </button>
                  ))}
                </div>
                {(metodoPago === "tarjeta" || metodoPago === "transferencia") && (
                  <div className="mt-3">
                    <Label className="overline">Referencia</Label>
                    <Input value={referenciaPago} onChange={(e) => setReferenciaPago(e.target.value)} className="mt-2 h-10 font-mono" data-testid="compras-reference" />
                  </div>
                )}

                <div className="mt-6 border-t border-zinc-200 pt-4">
                  <div className="flex justify-between text-sm"><span className="text-zinc-500">Productos</span><span className="font-mono">{items.length}</span></div>
                  <div className="flex justify-between mt-3"><span className="font-semibold">Total</span><span className="font-mono font-bold text-2xl text-[#0047FF]">{fmtMoney(total)}</span></div>
                </div>

                <Button onClick={() => setConfirmOpen(true)} disabled={items.length === 0 || !proveedorId} className="w-full h-12 mt-5 bg-[#0047FF] hover:bg-[#0035CC] text-white font-semibold" data-testid="compras-finalize-btn">
                  <CheckCircle2 className="h-4 w-4 mr-2" /> Registrar compra
                </Button>
                <Button variant="outline" onClick={() => setItems([])} disabled={items.length === 0} className="w-full mt-2 text-red-600 border-red-200 hover:bg-red-50">
                  <Ban className="h-4 w-4 mr-2" /> Cancelar
                </Button>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="historial" className="mt-6">
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="compras-table">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Folio</th>
                  <th className="text-left px-4 py-3">Fecha</th>
                  <th className="text-left px-4 py-3">Proveedor</th>
                  <th className="text-left px-4 py-3">Pago</th>
                  <th className="num px-4 py-3">Total</th>
                  <th className="px-4 py-3">Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {compras.length === 0 && <tr><td colSpan={7} className="text-center py-10 text-zinc-400 text-sm">Sin compras</td></tr>}
                {compras.map((c) => (
                  <tr key={c.id} className="border-b border-zinc-100 hover:bg-zinc-50/50">
                    <td className="px-4 py-3 font-mono text-sm font-medium">{c.folio}</td>
                    <td className="px-4 py-3 text-sm">{fmtDate(c.created_at)}</td>
                    <td className="px-4 py-3 text-sm">{c.proveedor_nombre}</td>
                    <td className="px-4 py-3 text-sm capitalize">{c.metodo_pago}</td>
                    <td className="num px-4 py-3 font-semibold">{fmtMoney(c.total)}</td>
                    <td className="px-4 py-3">
                      <Badge className={c.status === "completada" ? "bg-green-100 text-green-800 hover:bg-green-100" : "bg-red-100 text-red-800"}>
                        {c.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {c.status === "completada" && (
                        <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setConfirmCancel(c)} data-testid={`cancel-compra-${c.folio}`}>
                          <Ban className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirmar compra</DialogTitle></DialogHeader>
          <div className="py-2">Total: <span className="font-mono font-bold text-2xl text-[#0047FF]">{fmtMoney(total)}</span></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancelar</Button>
            <Button onClick={finalize} disabled={busy} className="bg-[#0047FF] hover:bg-[#0035CC] text-white">Confirmar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmCancel} onOpenChange={() => { setConfirmCancel(null); setMotivoCancel(""); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>¿Cancelar compra {confirmCancel?.folio}?</DialogTitle></DialogHeader>
          <p className="text-sm text-zinc-500">El inventario se revertirá automáticamente.</p>
          <div className="mt-3">
            <label className="text-sm font-medium">Motivo de cancelación</label>
            <textarea
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm mt-1"
              rows={3}
              placeholder="Opcional: describa el motivo"
              value={motivoCancel}
              onChange={(e) => setMotivoCancel(e.target.value)}
              data-testid="motivo-cancel-compra"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setConfirmCancel(null); setMotivoCancel(""); }}>No</Button>
            <Button onClick={cancelarCompra} className="bg-red-600 hover:bg-red-700 text-white" data-testid="confirm-cancel-compra-btn">Sí</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
