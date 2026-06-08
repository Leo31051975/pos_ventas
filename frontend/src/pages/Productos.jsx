import React, { useCallback, useEffect, useState } from "react";
import { api, fmtMoney, fmtNumber, formatApiErrorDetail } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

const empty = {
  codigo: "", nombre: "", descripcion: "",
  proveedor_id: "", unidad_principal: "piezas", multi_inventario: false,
  cantidad_empaque: 1,
  precio_venta: 0, precio_compra: 0,
  stock_kilos: 0, stock_piezas: 0, stock_cajas: 0,
};

export default function Productos() {
  const [rows, setRows] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [confirmDel, setConfirmDel] = useState(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([api.get("/productos"), api.get("/proveedores")]);
    setRows(a.data); setProveedores(b.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (p) => { setEditing(p); setForm({ ...empty, ...p, proveedor_id: p.proveedor_id || "" }); setOpen(true); };

  const save = async () => {
    try {
      const payload = { ...form, proveedor_id: form.proveedor_id || null };
      if (editing) await api.put(`/productos/${editing.id}`, payload);
      else await api.post("/productos", payload);
      toast.success(editing ? "Producto actualizado" : "Producto creado");
      setOpen(false); load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const del = async () => {
    try {
      await api.delete(`/productos/${confirmDel.id}`);
      toast.success("Producto eliminado"); setConfirmDel(null); load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const filtered = search
    ? rows.filter((r) => r.nombre.toLowerCase().includes(search.toLowerCase()) || r.codigo.includes(search))
    : rows;

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto">
      <div className="mb-6 flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="overline">Catálogo</div>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Productos</h1>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Buscar…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-64 h-10" data-testid="productos-search" />
          <Button onClick={openNew} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="new-producto-btn">
            <Plus className="h-4 w-4 mr-2" /> Nuevo producto
          </Button>
        </div>
      </div>

      <Card className="border-zinc-200 shadow-none overflow-hidden">
        <table className="w-full data-table" data-testid="productos-table">
          <thead className="bg-zinc-50 border-b border-zinc-200">
            <tr>
              <th className="text-left px-4 py-3">Código</th>
              <th className="text-left px-4 py-3">Nombre</th>
              <th className="text-left px-4 py-3">Unidad</th>
              <th className="num px-4 py-3">Precio venta</th>
              <th className="num px-4 py-3">Stock KG</th>
              <th className="num px-4 py-3">Stock Pz</th>
              <th className="num px-4 py-3">Stock Cj</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={8} className="text-center py-10 text-zinc-400 text-sm">Sin productos</td></tr>}
            {filtered.map((p) => (
              <tr key={p.id} className="border-b border-zinc-100 hover:bg-zinc-50/50">
                <td className="px-4 py-3 font-mono text-sm">{p.codigo}</td>
                <td className="px-4 py-3 font-medium">{p.nombre}</td>
                <td className="px-4 py-3 text-sm capitalize">{p.unidad_principal}</td>
                <td className="num px-4 py-3 font-semibold">{fmtMoney(p.precio_venta)}</td>
                <td className="num px-4 py-3">{fmtNumber(p.stock_kilos, 3)}</td>
                <td className="num px-4 py-3">{fmtNumber(p.stock_piezas, 0)}</td>
                <td className="num px-4 py-3">{fmtNumber(p.stock_cajas, 0)}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(p)} data-testid={`edit-producto-${p.codigo}`}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setConfirmDel(p)} data-testid={`delete-producto-${p.codigo}`}><Trash2 className="h-4 w-4" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editing ? "Editar" : "Nuevo"} producto</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div><Label className="overline">Código</Label><Input value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} className="mt-2 font-mono" data-testid="producto-codigo-input" /></div>
            <div><Label className="overline">Nombre</Label><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="mt-2" data-testid="producto-nombre-input" /></div>
            <div className="col-span-2"><Label className="overline">Descripción</Label><Input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} className="mt-2" /></div>
            <div>
              <Label className="overline">Proveedor</Label>
              <Select value={form.proveedor_id || "none"} onValueChange={(v) => setForm({ ...form, proveedor_id: v === "none" ? "" : v })}>
                <SelectTrigger className="mt-2"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Ninguno —</SelectItem>
                  {proveedores.map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="overline">Unidad principal</Label>
              <Select value={form.unidad_principal} onValueChange={(v) => setForm({ ...form, unidad_principal: v })}>
                <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="kilos">Kilos</SelectItem>
                  <SelectItem value="piezas">Piezas</SelectItem>
                  <SelectItem value="cajas">Cajas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.multi_inventario}
                  onChange={(e) => setForm({ ...form, multi_inventario: e.target.checked })}
                  className="h-4 w-4 rounded border-zinc-300 text-[#0047FF] focus:ring-[#0047FF]"
                  data-testid="producto-multi-inventario"
                />
                <div>
                  <div className="overline">Usar múltiples unidades</div>
                  <p className="text-xs text-zinc-500 mt-0.5">Kilos, piezas y cajas</p>
                </div>
              </label>
            </div>
            <div>
              <Label className="overline">
                {form.unidad_principal === "kilos" ? "KG por empaque" :
                 form.unidad_principal === "cajas" ? "Cajas por empaque" :
                 "Piezas por empaque"}
              </Label>
              <Input type="number" step="0.001" value={form.cantidad_empaque}
                onChange={(e) => setForm({ ...form, cantidad_empaque: Number(e.target.value) })}
                className="mt-2 font-mono" />
            </div>
            <div><Label className="overline">Precio venta</Label><Input type="number" step="0.01" value={form.precio_venta} onChange={(e) => setForm({ ...form, precio_venta: Number(e.target.value) })} className="mt-2 font-mono" /></div>
            <div><Label className="overline">Precio compra</Label><Input type="number" step="0.01" value={form.precio_compra} onChange={(e) => setForm({ ...form, precio_compra: Number(e.target.value) })} className="mt-2 font-mono" /></div>
            {(form.multi_inventario || form.unidad_principal === "kilos") && <div><Label className="overline">Stock KG</Label><Input type="number" step="0.001" value={form.stock_kilos} onChange={(e) => setForm({ ...form, stock_kilos: Number(e.target.value) })} className="mt-2 font-mono" /></div>}
            {(form.multi_inventario || form.unidad_principal === "piezas") && <div><Label className="overline">Stock Pz</Label><Input type="number" value={form.stock_piezas} onChange={(e) => setForm({ ...form, stock_piezas: Number(e.target.value) })} className="mt-2 font-mono" /></div>}
            {(form.multi_inventario || form.unidad_principal === "cajas") && <div><Label className="overline">Stock Cj</Label><Input type="number" value={form.stock_cajas} onChange={(e) => setForm({ ...form, stock_cajas: Number(e.target.value) })} className="mt-2 font-mono" /></div>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="save-producto-btn">Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={() => setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>¿Eliminar producto?</DialogTitle></DialogHeader>
          <p className="text-sm text-zinc-500">{confirmDel?.nombre}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>No</Button>
            <Button onClick={del} className="bg-red-600 hover:bg-red-700 text-white">Sí</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
