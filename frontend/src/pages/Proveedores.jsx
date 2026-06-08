import React, { useCallback, useEffect, useState } from "react";
import { api, formatApiErrorDetail } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, ScanBarcode } from "lucide-react";
import { toast } from "sonner";

const emptyConfig = {
  enabled: false,
  code_start: 2, code_length: 4,
  kg_start: 12, kg_length: 2,
  gr_start: 15, gr_length: 2,
  ver_start: 18, ver_length: 2, ver_value: "",
  pz_start: 1, pz_length: 0,
  pv_start: 1, pv_length: 0,
};
const empty = { nombre: "", rfc: "", email: "", telefono: "", direccion: "", barcode_config: emptyConfig };

const SAMPLE = "0090010202127560017"; // 19 chars

export default function Proveedores() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [confirmDel, setConfirmDel] = useState(null);

  const load = useCallback(() => api.get("/proveedores").then((r) => setRows(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (p) => { setEditing(p); setForm({ ...empty, ...p, barcode_config: { ...emptyConfig, ...(p.barcode_config || {}) } }); setOpen(true); };

  const save = async () => {
    try {
      if (editing) await api.put(`/proveedores/${editing.id}`, form);
      else await api.post("/proveedores", form);
      toast.success(editing ? "Proveedor actualizado" : "Proveedor creado");
      setOpen(false);
      load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const del = async () => {
    try {
      await api.delete(`/proveedores/${confirmDel.id}`);
      toast.success("Proveedor eliminado");
      setConfirmDel(null);
      load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const setBC = (k, v) => setForm({ ...form, barcode_config: { ...form.barcode_config, [k]: v } });

  // Live preview
  const cfg = form.barcode_config;
  let preview = null;
  try {
    const code = SAMPLE.slice(cfg.code_start - 1, cfg.code_start - 1 + cfg.code_length);
    const kg = SAMPLE.slice(cfg.kg_start - 1, cfg.kg_start - 1 + cfg.kg_length);
    const gr = SAMPLE.slice(cfg.gr_start - 1, cfg.gr_start - 1 + cfg.gr_length);
    const ver = SAMPLE.slice(cfg.ver_start - 1, cfg.ver_start - 1 + cfg.ver_length);
    const pz = cfg.pz_length > 0 ? SAMPLE.slice(cfg.pz_start - 1, cfg.pz_start - 1 + cfg.pz_length) : "—";
    const pv = cfg.pv_length > 0 ? SAMPLE.slice(cfg.pv_start - 1, cfg.pv_start - 1 + cfg.pv_length) : "—";
    preview = { code, kg, gr, ver, pz, pv };
  } catch (err) {
    console.warn("Barcode preview failed:", err);
    preview = { code: "—", kg: "—", gr: "—", ver: "—" };
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="overline">Catálogo</div>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Proveedores</h1>
        </div>
        <Button onClick={openNew} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="new-proveedor-btn">
          <Plus className="h-4 w-4 mr-2" /> Nuevo proveedor
        </Button>
      </div>

      <Card className="border-zinc-200 shadow-none overflow-hidden">
        <table className="w-full data-table" data-testid="proveedores-table">
          <thead className="bg-zinc-50 border-b border-zinc-200">
            <tr>
              <th className="text-left px-4 py-3">Nombre</th>
              <th className="text-left px-4 py-3">RFC</th>
              <th className="text-left px-4 py-3">Contacto</th>
              <th className="text-left px-4 py-3">Parser</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-zinc-400 text-sm">Sin proveedores</td></tr>}
            {rows.map((p) => (
              <tr key={p.id} className="border-b border-zinc-100 hover:bg-zinc-50/50">
                <td className="px-4 py-3 font-medium">{p.nombre}</td>
                <td className="px-4 py-3 font-mono text-sm">{p.rfc || "—"}</td>
                <td className="px-4 py-3 text-sm">{p.email || p.telefono || "—"}</td>
                <td className="px-4 py-3">
                  {p.barcode_config?.enabled ? <Badge className="bg-blue-100 text-[#0047FF] hover:bg-blue-100"><ScanBarcode className="h-3 w-3 mr-1" />Activo</Badge> : <span className="text-xs text-zinc-400">—</span>}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(p)} data-testid={`edit-proveedor-${p.id}`}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setConfirmDel(p)} data-testid={`delete-proveedor-${p.id}`}><Trash2 className="h-4 w-4" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Editar" : "Nuevo"} proveedor</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div><Label className="overline">Nombre</Label><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="mt-2" data-testid="proveedor-nombre-input" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="overline">RFC</Label><Input value={form.rfc} onChange={(e) => setForm({ ...form, rfc: e.target.value })} className="mt-2 font-mono" /></div>
                <div><Label className="overline">Teléfono</Label><Input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className="mt-2 font-mono" /></div>
              </div>
              <div><Label className="overline">Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-2" /></div>
              <div><Label className="overline">Dirección</Label><Input value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} className="mt-2" /></div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="overline">Parser de código de barras</Label>
                  <p className="text-xs text-zinc-500 mt-1">Posiciones 1-indexed. Largo en caracteres.</p>
                </div>
                <Switch checked={cfg.enabled} onCheckedChange={(v) => setBC("enabled", v)} data-testid="proveedor-parser-switch" />
              </div>

              {cfg.enabled && (
                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label className="overline">Código inicio</Label><Input type="number" value={cfg.code_start} onChange={(e) => setBC("code_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">Código largo</Label><Input type="number" value={cfg.code_length} onChange={(e) => setBC("code_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">KG inicio</Label><Input type="number" value={cfg.kg_start} onChange={(e) => setBC("kg_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">KG largo</Label><Input type="number" value={cfg.kg_length} onChange={(e) => setBC("kg_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">GR inicio</Label><Input type="number" value={cfg.gr_start} onChange={(e) => setBC("gr_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">GR largo</Label><Input type="number" value={cfg.gr_length} onChange={(e) => setBC("gr_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">Verif. inicio</Label><Input type="number" value={cfg.ver_start} onChange={(e) => setBC("ver_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">Verif. largo</Label><Input type="number" value={cfg.ver_length} onChange={(e) => setBC("ver_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">Valor verif.</Label><Input value={cfg.ver_value} onChange={(e) => setBC("ver_value", e.target.value)} className="mt-2 font-mono" placeholder="Ej: 17" /></div>
                    <div><Label className="overline">Pz inicio</Label><Input type="number" value={cfg.pz_start} onChange={(e) => setBC("pz_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">Pz largo</Label><Input type="number" value={cfg.pz_length} onChange={(e) => setBC("pz_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">PV inicio</Label><Input type="number" value={cfg.pv_start} onChange={(e) => setBC("pv_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
                    <div><Label className="overline">PV largo</Label><Input type="number" value={cfg.pv_length} onChange={(e) => setBC("pv_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-md p-3 mt-3">
                    <div className="overline mb-2">Vista previa con {SAMPLE}</div>
                    <div className="font-mono text-sm space-y-1">
                      <div>Código: <span className="font-semibold text-[#0047FF]">{preview?.code}</span></div>
                      <div>Kilos: <span className="font-semibold text-[#0047FF]">{preview?.kg}</span></div>
                      <div>Gramos: <span className="font-semibold text-[#0047FF]">{preview?.gr}</span></div>
                      <div>Verif.: <span className="font-semibold text-[#0047FF]">{preview?.ver}</span></div>
                      {cfg.pz_length > 0 && <div>Piezas: <span className="font-semibold text-[#0047FF]">{preview?.pz}</span></div>}
                      {cfg.pv_length > 0 && <div>Precio: <span className="font-semibold text-[#0047FF]">{preview?.pv}</span></div>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="save-proveedor-btn">Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={() => setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>¿Eliminar proveedor?</DialogTitle></DialogHeader>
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
