import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ScanBarcode, AlertCircle } from "lucide-react";

export default function Login() {
  const { user, login, error } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("admin@ventaspos.com");
  const [password, setPassword] = useState("Admin123!");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) nav("/", { replace: true });
  }, [user, nav]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await login(email, password);
    setBusy(false);
    if (ok) nav("/", { replace: true });
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2">
      {/* Left: marketing panel */}
      <div
        className="relative hidden lg:flex items-end p-12 text-white login-bg"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1573552991725-c7b115591d04?crop=entropy&cs=srgb&fm=jpg&q=85&w=1600')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="relative z-10 max-w-md">
          <div className="overline text-white/70 mb-3">VentasPOS · Sistema 2026</div>
          <h1 className="font-display text-5xl font-black leading-tight tracking-tight mb-4">
            Punto de venta diseñado para velocidad.
          </h1>
          <p className="text-white/80 text-base leading-relaxed">
            Inventario en kilos, piezas y cajas. Lectura de código de barras
            parametrizable por proveedor. Reportes en tiempo real.
          </p>
          <div className="mt-8 flex items-center gap-3 text-white/70 text-sm font-mono">
            <ScanBarcode className="h-4 w-4" /> 0090 01 02 02 12 75 60 00 17
          </div>
        </div>
      </div>

      {/* Right: login form */}
      <div className="flex items-center justify-center p-6 sm:p-12 bg-white">
        <Card className="w-full max-w-md p-8 border-zinc-200 shadow-none">
          <div className="font-display font-black text-3xl tracking-tight">
            Ventas<span className="text-[#0047FF]">POS</span>
          </div>
          <p className="text-zinc-500 mt-1 mb-8">Inicia sesión para continuar</p>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2" data-testid="login-error">
              <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
              <span className="text-sm text-red-700">{error}</span>
            </div>
          )}

          <form onSubmit={submit} className="space-y-5">
            <div>
              <Label htmlFor="email" className="overline">Correo electrónico</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="mt-2 h-11"
                data-testid="login-email-input"
                autoComplete="email"
              />
            </div>
            <div>
              <Label htmlFor="password" className="overline">Contraseña</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-2 h-11"
                data-testid="login-password-input"
                autoComplete="current-password"
              />
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="w-full h-11 bg-[#0047FF] hover:bg-[#0035CC] text-white font-medium"
              data-testid="login-submit-btn"
            >
              {busy ? "Entrando…" : "Entrar"}
            </Button>
          </form>

          <div className="mt-6 p-3 bg-zinc-50 rounded-md text-xs text-zinc-600 font-mono">
            <div className="font-semibold mb-1 font-sans">Cuentas demo:</div>
            <div>admin@ventaspos.com · Admin123!</div>
            <div>vendedor@ventaspos.com · Vendedor123!</div>
            <div>almacen@ventaspos.com · Almacen123!</div>
          </div>
        </Card>
      </div>
    </div>
  );
}
