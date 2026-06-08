import React, { useCallback, useEffect, useState } from "react";
import { api, formatApiErrorDetail } from "@/lib/api";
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
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

const empty = { nombre: "", rfc: "", email: "", telefono: "", direccion: "" };

export default function Clientes() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [confirmDel, setConfirmDel] = useState(null);

  const load = useCallback(() => api.get("/clientes").then((r) => setRows(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (c) => { setEditing(c); setForm({ ...empty, ...c }); setOpen(true); };

  const save = async () => {
    try {
      if (editing) {
        await api.put(`/clientes/${editing.id}`, form);
        toast.success("Cliente actualizado");
      } else {
        await api.post("/clientes", form);
        toast.success("Cliente creado");
      }
      setOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  const del = async () => {
    try {
      await api.delete(`/clientes/${confirmDel.id}`);
      toast.success("Cliente eliminado");
      setConfirmDel(null);
      load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="overline">Catálogo</div>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Clientes</h1>
        </div>
        <Button onClick={openNew} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="new-cliente-btn">
          <Plus className="h-4 w-4 mr-2" /> Nuevo cliente
        </Button>
      </div>

      <Card className="border-zinc-200 shadow-none overflow-hidden">
        <table className="w-full data-table" data-testid="clientes-table">
          <thead className="bg-zinc-50 border-b border-zinc-200">
            <tr>
              <th className="text-left px-4 py-3">Nombre</th>
              <th className="text-left px-4 py-3">RFC</th>
              <th className="text-left px-4 py-3">Email</th>
              <th className="text-left px-4 py-3">Teléfono</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-zinc-400 text-sm">Sin clientes</td></tr>}
            {rows.map((c) => (
              <tr key={c.id} className="border-b border-zinc-100 hover:bg-zinc-50/50">
                <td className="px-4 py-3 font-medium">{c.nombre}</td>
                <td className="px-4 py-3 font-mono text-sm">{c.rfc || "—"}</td>
                <td className="px-4 py-3 text-sm">{c.email || "—"}</td>
                <td className="px-4 py-3 font-mono text-sm">{c.telefono || "—"}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(c)} data-testid={`edit-cliente-${c.id}`}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setConfirmDel(c)} data-testid={`delete-cliente-${c.id}`}><Trash2 className="h-4 w-4" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Editar" : "Nuevo"} cliente</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label className="overline">Nombre</Label><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="mt-2" data-testid="cliente-nombre-input" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="overline">RFC</Label><Input value={form.rfc} onChange={(e) => setForm({ ...form, rfc: e.target.value })} className="mt-2 font-mono" /></div>
              <div><Label className="overline">Teléfono</Label><Input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className="mt-2 font-mono" /></div>
            </div>
            <div><Label className="overline">Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-2" /></div>
            <div><Label className="overline">Dirección</Label><Input value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} className="mt-2" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="save-cliente-btn">Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={() => setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>¿Eliminar cliente?</DialogTitle></DialogHeader>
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
