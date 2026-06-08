import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const ESTATUS_STYLES = {
  ACTIVO: "bg-red-100 text-red-700 border-red-200",
  SOLUCIONADO: "bg-green-100 text-green-700 border-green-200",
  CANCELADO: "bg-zinc-100 text-zinc-500 border-zinc-200",
};

export default function Logs() {
  const [tab, setTab] = useState("errores");
  const [errores, setErrores] = useState([]);
  const [ejecuciones, setEjecuciones] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [er, ej] = await Promise.all([
        api.get("/log-errores"),
        api.get("/log-ejecuciones"),
      ]);
      setErrores(er.data);
      setEjecuciones(ej.data);
    } catch (err) {
      console.error("Logs failed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleEstatusChange = async (id, estatus) => {
    try {
      await api.put(`/log-errores/${id}`, { estatus });
      toast.success(`Log marcado como ${estatus}`);
      load();
    } catch (err) {
      toast.error("Error al actualizar estatus");
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto">
      <div className="mb-6">
        <div className="overline">Administración</div>
        <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight mt-1">Logs del Sistema</h1>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="errores" data-testid="tab-log-errores">
            Errores {errores.filter((e) => e.estatus === "ACTIVO").length > 0 && (
              <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold rounded-full bg-red-100 text-red-700">
                {errores.filter((e) => e.estatus === "ACTIVO").length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="ejecuciones" data-testid="tab-log-ejecuciones">Ejecuciones</TabsTrigger>
        </TabsList>

        <TabsContent value="errores" className="mt-6">
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="table-log-errores">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Fecha</th>
                  <th className="text-left px-4 py-3">Hora</th>
                  <th className="text-left px-4 py-3">Error</th>
                  <th className="text-left px-4 py-3">Descripción</th>
                  <th className="text-center px-4 py-3">Estatus</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={5} className="text-center py-10 text-zinc-400 text-sm">Cargando...</td></tr>}
                {!loading && errores.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-zinc-400 text-sm">Sin errores registrados</td></tr>}
                {errores.map((r) => (
                  <tr key={r.id} className="border-b border-zinc-100">
                    <td className="px-4 py-3 font-mono text-sm">{r.fecha}</td>
                    <td className="px-4 py-3 font-mono text-sm">{r.hora}</td>
                    <td className="px-4 py-3 font-semibold">{r.nombre_error}</td>
                    <td className="px-4 py-3 text-sm text-zinc-600 max-w-md truncate">{r.descripcion}</td>
                    <td className="px-4 py-3 text-center">
                      <Select
                        value={r.estatus}
                        onValueChange={(v) => handleEstatusChange(r.id, v)}
                      >
                        <SelectTrigger className={`w-36 h-8 text-xs border ${ESTATUS_STYLES[r.estatus] || ""}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ACTIVO">ACTIVO</SelectItem>
                          <SelectItem value="SOLUCIONADO">SOLUCIONADO</SelectItem>
                          <SelectItem value="CANCELADO">CANCELADO</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="ejecuciones" className="mt-6">
          <Card className="border-zinc-200 shadow-none overflow-hidden">
            <table className="w-full data-table" data-testid="table-log-ejecuciones">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left px-4 py-3">Fecha</th>
                  <th className="text-left px-4 py-3">Hora</th>
                  <th className="text-left px-4 py-3">Actividad</th>
                  <th className="text-left px-4 py-3">Descripción</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={4} className="text-center py-10 text-zinc-400 text-sm">Cargando...</td></tr>}
                {!loading && ejecuciones.length === 0 && <tr><td colSpan={4} className="text-center py-10 text-zinc-400 text-sm">Sin ejecuciones registradas</td></tr>}
                {ejecuciones.map((r) => (
                  <tr key={r.id} className="border-b border-zinc-100">
                    <td className="px-4 py-3 font-mono text-sm">{r.fecha}</td>
                    <td className="px-4 py-3 font-mono text-sm">{r.hora}</td>
                    <td className="px-4 py-3 font-semibold">{r.nombre_actividad}</td>
                    <td className="px-4 py-3 text-sm text-zinc-600 max-w-md truncate">{r.descripcion}</td>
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
