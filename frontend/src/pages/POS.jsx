import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, fmtMoney, fmtNumber, formatApiErrorDetail } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ScanBarcode, Camera, Trash2, Ban, CheckCircle2, Search } from "lucide-react";
import BarcodeScanner from "@/components/BarcodeScanner";
import TicketSale from "@/components/TicketSale";
import { toast } from "sonner";

export default function POS() {
  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [clienteId, setClienteId] = useState("none");
  const [scanInput, setScanInput] = useState("");
  const [showCamera, setShowCamera] = useState(false);
  const [items, setItems] = useState([]); // {producto, cantidad_kilos, cantidad_piezas, cantidad_cajas, precio_unitario}
  const [metodoPago, setMetodoPago] = useState("efectivo");
  const [referenciaPago, setReferenciaPago] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [lastTicket, setLastTicket] = useState(null);
  const inputRef = useRef(null);

  const loadAll = useCallback(async () => {
    const [p, c] = await Promise.all([
      api.get("/productos"),
      api.get("/clientes"),
    ]);
    setProductos(p.data);
    setClientes(c.data);
  }, []);

  useEffect(() => {
    loadAll();
    inputRef.current?.focus();
  }, [loadAll]);

  const addItem = (producto, cantidad_kilos = 0, cantidad_piezas = 0, cantidad_cajas = 0, precio_override = null) => {
    if (!producto) return;
    if (!cantidad_kilos && !cantidad_piezas && !cantidad_cajas) {
      if (producto.unidad_principal === "kilos") cantidad_kilos = producto.cantidad_empaque || 1;
      else if (producto.unidad_principal === "cajas") cantidad_cajas = producto.cantidad_empaque || 1;
      else cantidad_piezas = producto.cantidad_empaque || 1;
    }
    const precio = precio_override !== null ? precio_override : (Number(producto.precio_venta) || 0);
    let qty = 0;
    if (producto.unidad_principal === "kilos") qty = Number(cantidad_kilos || 0);
    else if (producto.unidad_principal === "piezas") qty = Number(cantidad_piezas || 0);
    else if (producto.unidad_principal === "cajas") qty = Number(cantidad_cajas || 0);
    const subtotal = precio * qty;
    setItems((prev) => [
      ...prev,
      {
        key: Date.now() + Math.random(),
        producto,
        cantidad_kilos: Number(cantidad_kilos) || 0,
        cantidad_piezas: Number(cantidad_piezas) || 0,
        cantidad_cajas: Number(cantidad_cajas) || 0,
        precio_unitario: precio,
        subtotal,
      },
    ]);
  };

  const recalc = (item) => {
    const prod = item.producto;
    let qty = 0;
    if (prod.unidad_principal === "kilos") qty = Number(item.cantidad_kilos || 0);
    else if (prod.unidad_principal === "piezas") qty = Number(item.cantidad_piezas || 0);
    else if (prod.unidad_principal === "cajas") qty = Number(item.cantidad_cajas || 0);
    return Number(item.precio_unitario) * qty;
  };

  const updateItem = (key, patch) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const next = { ...it, ...patch };
        next.subtotal = recalc(next);
        return next;
      }),
    );
  };

  const removeItem = (key) => setItems((prev) => prev.filter((it) => it.key !== key));

  const total = items.reduce((s, it) => s + (Number(it.subtotal) || 0), 0);

  const handleScan = async (raw) => {
    setScanInput("");
    setShowCamera(false);
    try {
      const { data } = await api.post("/barcode/parse", {
        barcode: raw.trim(),
      });
      if (data.matched && data.producto) {
        if (data.mode === "supplier" && (data.kilos > 0 || data.piezas > 0)) {
          const precio = data.precio_venta_parseado || data.producto.precio_venta;
          addItem(data.producto, data.kilos, data.piezas || 0, 0, precio);
          const parts = [];
          if (data.kilos > 0) parts.push(`${fmtNumber(data.kilos, 3)} kg`);
          if (data.piezas > 0) parts.push(`${data.piezas} pz`);
          toast.success(`${parts.join(" · ")} · ${data.producto.nombre}`);
          if (data.proveedor) toast.info(`Proveedor: ${data.proveedor.nombre}`);
        } else {
          addItem(data.producto);
          toast.success(`+1 · ${data.producto.nombre}`);
        }
      } else {
        toast.error(`Código no reconocido: ${raw}`);
      }
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Error al leer código");
    }
    inputRef.current?.focus();
  };

  const submitScan = (e) => {
    e.preventDefault();
    if (scanInput.trim()) handleScan(scanInput.trim());
  };

  const finalize = async () => {
    if (items.length === 0) {
      toast.error("Agrega al menos un producto");
      return;
    }
    if (metodoPago === "tarjeta" && !referenciaPago.trim()) {
      toast.error("Captura la referencia de la terminal bancaria");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        cliente_id: clienteId !== "none" ? clienteId : null,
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
      const { data } = await api.post("/ventas", payload);
      toast.success(`Venta ${data.folio} registrada`);
      setLastTicket(data);
      setItems([]);
      setReferenciaPago("");
      setClienteId("none");
      setConfirmOpen(false);
      loadAll();
      inputRef.current?.focus();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "No se pudo guardar la venta");
    } finally {
      setBusy(false);
    }
  };

  const cancelTicket = () => {
    setItems([]);
    setReferenciaPago("");
    setConfirmCancelOpen(false);
    inputRef.current?.focus();
    toast.info("Ticket cancelado");
  };

  const filteredProducts = useMemo(() => {
    const base = productSearch
      ? productos.filter(
          (p) =>
            p.nombre.toLowerCase().includes(productSearch.toLowerCase()) ||
            p.codigo.includes(productSearch),
        )
      : productos;
    return base.slice(0, 30);
  }, [productSearch, productos]);

  return (
    <div className="p-6 lg:p-8 max-w-[1800px] mx-auto h-full">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="overline">Punto de venta</div>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Nueva venta</h1>
        </div>
        <div className="text-right">
          <div className="overline">Total</div>
          <div className="font-mono font-semibold text-3xl text-[#0047FF]" data-testid="pos-total">
            {fmtMoney(total)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: cart + scan */}
        <div className="lg:col-span-8 space-y-4">
          <Card className="p-5 border-zinc-200 shadow-none">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCamera((v) => !v)}
                className="h-11"
                data-testid="pos-camera-btn"
              >
                <Camera className="h-4 w-4 mr-2" /> {showCamera ? "Cerrar cámara" : "Cámara"}
              </Button>
            </div>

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
                    className="pl-10 h-12 font-mono text-lg scan-input"
                    data-testid="pos-scan-input"
                    autoFocus
                  />
                </div>
                <Button type="submit" className="h-12 bg-[#0047FF] hover:bg-[#0035CC] text-white px-6" data-testid="pos-scan-submit">
                  Agregar
                </Button>
              </div>
            </form>

            {showCamera && (
              <div className="mt-4">
                <BarcodeScanner onScan={handleScan} onClose={() => setShowCamera(false)} />
              </div>
            )}

            <div className="mt-4 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <Input
                  value={productSearch}
                  onChange={(e) => {
                    setProductSearch(e.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => setSearchOpen(true)}
                  placeholder="Buscar producto por nombre o código…"
                  className="pl-10 h-10"
                  data-testid="pos-search-input"
                />
              </div>
              {searchOpen && (
                <Button variant="ghost" size="sm" onClick={() => setSearchOpen(false)}>
                  Cerrar
                </Button>
              )}
            </div>

            {searchOpen && (
              <div className="mt-2 border border-zinc-200 rounded-md max-h-56 overflow-y-auto" data-testid="pos-search-results">
                {filteredProducts.length === 0 ? (
                  <div className="p-3 text-sm text-zinc-500">Sin resultados</div>
                ) : (
                  filteredProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="w-full text-left px-3 py-2 hover:bg-zinc-50 border-b border-zinc-100 last:border-b-0 flex items-center justify-between"
                      onClick={() => {
                        addItem(p);
                        setProductSearch("");
                        setSearchOpen(false);
                        inputRef.current?.focus();
                      }}
                    >
                      <div>
                        <div className="text-sm font-medium">{p.nombre}</div>
                        <div className="text-xs text-zinc-500 font-mono">{p.codigo}</div>
                      </div>
                      <div className="text-sm font-mono">{fmtMoney(p.precio_venta)}</div>
                    </button>
                  ))
                )}
              </div>
            )}
          </Card>

          {/* Cart table */}
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="pos-cart">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Producto</th>
                  <th className="num px-3 py-3">KG</th>
                  <th className="num px-3 py-3">Pz</th>
                  <th className="num px-3 py-3">Cj</th>
                  <th className="num px-3 py-3">P.Unit</th>
                  <th className="num px-3 py-3">Subtotal</th>
                  <th className="px-3 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-zinc-400 text-sm">
                      Escanea o busca productos para empezar
                    </td>
                  </tr>
                )}
                {items.map((it) => (
                  <tr key={it.key} className="border-b border-zinc-100 hover:bg-zinc-50/50">
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium">{it.producto.nombre}</div>
                      <div className="text-xs text-zinc-500 font-mono">{it.producto.codigo}</div>
                    </td>
                    {it.producto.multi_inventario || it.producto.unidad_principal === "kilos" ? (
                      <td className="num px-3 py-3">
                        <Input
                          type="number"
                          step="0.001"
                          value={it.cantidad_kilos}
                          onChange={(e) => updateItem(it.key, { cantidad_kilos: Number(e.target.value) })}
                          className="h-8 w-20 text-right font-mono"
                        />
                      </td>
                    ) : (
                      <td className="num px-3 py-3 text-zinc-300 font-mono text-sm">—</td>
                    )}
                    {it.producto.multi_inventario || it.producto.unidad_principal === "piezas" ? (
                      <td className="num px-3 py-3">
                        <Input
                          type="number"
                          value={it.cantidad_piezas}
                          onChange={(e) => updateItem(it.key, { cantidad_piezas: Number(e.target.value) })}
                          className="h-8 w-20 text-right font-mono"
                        />
                      </td>
                    ) : (
                      <td className="num px-3 py-3 text-zinc-300 font-mono text-sm">—</td>
                    )}
                    {it.producto.multi_inventario || it.producto.unidad_principal === "cajas" ? (
                      <td className="num px-3 py-3">
                        <Input
                          type="number"
                          value={it.cantidad_cajas}
                          onChange={(e) => updateItem(it.key, { cantidad_cajas: Number(e.target.value) })}
                          className="h-8 w-20 text-right font-mono"
                        />
                      </td>
                    ) : (
                      <td className="num px-3 py-3 text-zinc-300 font-mono text-sm">—</td>
                    )}
                    <td className="num px-3 py-3">
                      <Input
                        type="number"
                        step="0.01"
                        value={it.precio_unitario}
                        onChange={(e) => updateItem(it.key, { precio_unitario: Number(e.target.value) })}
                        className="h-8 w-24 text-right font-mono"
                      />
                    </td>
                    <td className="num px-3 py-3 font-semibold">{fmtMoney(it.subtotal)}</td>
                    <td className="px-3 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeItem(it.key)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        data-testid={`remove-item-${it.producto.codigo}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>

        {/* RIGHT: checkout */}
        <div className="lg:col-span-4">
          <Card className="p-5 border-zinc-200 shadow-none sticky top-6">
            <div className="overline mb-3">Cliente</div>
            <Select value={clienteId} onValueChange={setClienteId}>
              <SelectTrigger className="h-11" data-testid="pos-cliente-select">
                <SelectValue placeholder="Público en general" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Público en general</SelectItem>
                {clientes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="overline mt-6 mb-3">Forma de pago</div>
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
                  className={`h-11 rounded-md border text-sm font-medium transition-colors ${
                    metodoPago === m.v
                      ? "bg-[#0047FF] border-[#0047FF] text-white"
                      : "border-zinc-200 hover:border-[#0047FF] text-zinc-700"
                  }`}
                  data-testid={`pos-payment-${m.v}`}
                >
                  {m.l}
                </button>
              ))}
            </div>

            {metodoPago === "tarjeta" && (
              <div className="mt-3">
                <Label className="overline">Referencia terminal</Label>
                <Input
                  value={referenciaPago}
                  onChange={(e) => setReferenciaPago(e.target.value)}
                  placeholder="Auth / referencia"
                  className="mt-2 h-10 font-mono"
                  data-testid="pos-card-reference"
                />
              </div>
            )}
            {metodoPago === "transferencia" && (
              <div className="mt-3">
                <Label className="overline">Referencia (opcional)</Label>
                <Input
                  value={referenciaPago}
                  onChange={(e) => setReferenciaPago(e.target.value)}
                  placeholder="Folio SPEI"
                  className="mt-2 h-10 font-mono"
                  data-testid="pos-transfer-reference"
                />
              </div>
            )}

            <div className="mt-6 border-t border-zinc-200 pt-4">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">Productos</span>
                <span className="font-mono">{items.length}</span>
              </div>
              <div className="flex justify-between text-sm mt-1">
                <span className="text-zinc-500">Total kg</span>
                <span className="font-mono">{fmtNumber(items.reduce((s, i) => s + i.cantidad_kilos, 0), 3)}</span>
              </div>
              <div className="flex justify-between mt-3 text-base">
                <span className="font-semibold">Total</span>
                <span className="font-mono font-bold text-2xl text-[#0047FF]">{fmtMoney(total)}</span>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <Button
                onClick={() => setConfirmOpen(true)}
                disabled={items.length === 0 || busy}
                className="w-full h-12 bg-[#0047FF] hover:bg-[#0035CC] text-white text-base font-semibold"
                data-testid="pos-finalize-btn"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" /> Cobrar y finalizar
              </Button>
              <Button
                variant="outline"
                onClick={() => setConfirmCancelOpen(true)}
                disabled={items.length === 0}
                className="w-full h-10 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                data-testid="pos-cancel-btn"
              >
                <Ban className="h-4 w-4 mr-2" /> Cancelar ticket
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar cobro</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            Total a cobrar: <span className="font-mono font-bold text-2xl text-[#0047FF]">{fmtMoney(total)}</span>
            <div className="mt-2 text-sm text-zinc-500">
              {metodoPago === "tarjeta"
                ? "Procesa el cobro en la terminal bancaria y registra la referencia."
                : `Pago en ${metodoPago}.`}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancelar</Button>
            <Button
              onClick={finalize}
              disabled={busy}
              className="bg-[#0047FF] hover:bg-[#0035CC] text-white"
              data-testid="confirm-sale-btn"
            >
              {busy ? "Guardando…" : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Cancelar ticket completo?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-zinc-500">Se descartarán todos los productos del ticket actual.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmCancelOpen(false)}>Volver</Button>
            <Button
              onClick={cancelTicket}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="confirm-cancel-ticket-btn"
            >
              Sí, cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TicketSale
        open={!!lastTicket}
        onClose={() => setLastTicket(null)}
        venta={lastTicket}
        productos={productos}
      />
    </div>
  );
}
