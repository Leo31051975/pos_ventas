import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export default function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (user === null) {
    return (
      <div className="h-screen w-full flex items-center justify-center text-zinc-500" data-testid="auth-loading">
        Cargando…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center gap-2">
        <h1 className="text-2xl font-semibold">Acceso denegado</h1>
        <p className="text-zinc-500">Tu rol ({user.role}) no tiene permiso para esta sección.</p>
      </div>
    );
  }
  return children;
}
