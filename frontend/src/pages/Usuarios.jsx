import React, { useCallback, useEffect, useState } from "react";
import { api, fmtDate, formatApiErrorDetail } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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

const empty = { email: "", password: "", name: "", role: "vendedor" };

export default function Usuarios() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [confirmDel, setConfirmDel] = useState(null);

  const load = useCallback(() => api.get("/users").then((r) => setRows(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (u) => { setEditing(u); setForm({ email: u.email, password: "", name: u.name, role: u.role }); setOpen(true); };

  const save = async () => {
    try {
      if (editing) {
        const payload = { name: form.name, role: form.role };
        if (form.password) payload.password = form.password;
        await api.put(`/users/${editing.id}`, payload);
        toast.success("Usuario actualizado");
      } else {
        await api.post("/users", form);
        toast.success("Usuario creado");
      }
      setOpen(false); load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const del = async () => {
    try {
      await api.delete(`/users/${confirmDel.id}`);
      toast.success("Usuario eliminado"); setConfirmDel(null); load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const roleColor = (r) => ({
    admin: "bg-purple-100 text-purple-800",
    vendedor: "bg-blue-100 text-[#0047FF]",
    almacenista: "bg-emerald-100 text-emerald-800",
  })[r] || "";

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="overline">Administración</div>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Usuarios</h1>
        </div>
        <Button onClick={openNew} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="new-user-btn">
          <Plus className="h-4 w-4 mr-2" /> Nuevo usuario
        </Button>
      </div>

      <Card className="border-zinc-200 shadow-none overflow-hidden">
        <table className="w-full data-table" data-testid="users-table">
          <thead className="bg-zinc-50 border-b border-zinc-200">
            <tr>
              <th className="text-left px-4 py-3">Nombre</th>
              <th className="text-left px-4 py-3">Email</th>
              <th className="text-left px-4 py-3">Rol</th>
              <th className="text-left px-4 py-3">Proveedor</th>
              <th className="text-left px-4 py-3">Creado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-zinc-100 hover:bg-zinc-50/50">
                <td className="px-4 py-3 font-medium">{u.name}</td>
                <td className="px-4 py-3 text-sm">{u.email}</td>
                <td className="px-4 py-3"><Badge className={`${roleColor(u.role)} hover:${roleColor(u.role)}`}>{u.role}</Badge></td>
                <td className="px-4 py-3 text-xs text-zinc-500">{u.auth_provider}</td>
                <td className="px-4 py-3 text-sm">{fmtDate(u.created_at)}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(u)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setConfirmDel(u)}><Trash2 className="h-4 w-4" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Editar" : "Nuevo"} usuario</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label className="overline">Nombre</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-2" data-testid="user-name-input" /></div>
            {!editing && (
              <div><Label className="overline">Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-2" data-testid="user-email-input" /></div>
            )}
            <div><Label className="overline">{editing ? "Nueva contraseña (opcional)" : "Contraseña"}</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-2" data-testid="user-password-input" /></div>
            <div>
              <Label className="overline">Rol</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger className="mt-2" data-testid="user-role-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Administrador</SelectItem>
                  <SelectItem value="vendedor">Vendedor</SelectItem>
                  <SelectItem value="almacenista">Almacenista</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} className="bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="save-user-btn">Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={() => setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>¿Eliminar usuario?</DialogTitle></DialogHeader>
          <p className="text-sm text-zinc-500">{confirmDel?.email}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>No</Button>
            <Button onClick={del} className="bg-red-600 hover:bg-red-700 text-white">Sí</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
