import React, { useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Layout from "@/components/Layout";
import { Toaster } from "@/components/ui/sonner";
import { captureError } from "@/lib/api";

import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import POS from "@/pages/POS";
import Ventas from "@/pages/Ventas";
import Compras from "@/pages/Compras";
import Clientes from "@/pages/Clientes";
import Proveedores from "@/pages/Proveedores";
import Productos from "@/pages/Productos";
import Usuarios from "@/pages/Usuarios";
import Reportes from "@/pages/Reportes";
import Logs from "@/pages/Logs";

const Page = ({ roles, children }) => (
  <ProtectedRoute roles={roles}>
    <Layout>{children}</Layout>
  </ProtectedRoute>
);

function App() {
  return (
    <div className="App">
      <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<Page><Dashboard /></Page>} />
            <Route path="/pos" element={<Page roles={["admin", "vendedor"]}><POS /></Page>} />
            <Route path="/ventas" element={<Page roles={["admin", "vendedor"]}><Ventas /></Page>} />
            <Route path="/compras" element={<Page roles={["admin", "almacenista"]}><Compras /></Page>} />
            <Route path="/productos" element={<Page><Productos /></Page>} />
            <Route path="/clientes" element={<Page roles={["admin", "vendedor"]}><Clientes /></Page>} />
            <Route path="/proveedores" element={<Page roles={["admin", "almacenista"]}><Proveedores /></Page>} />
            <Route path="/usuarios" element={<Page roles={["admin"]}><Usuarios /></Page>} />
            <Route path="/reportes" element={<Page><Reportes /></Page>} />
            <Route path="/logs" element={<Page roles={["admin"]}><Logs /></Page>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster richColors position="top-right" />
        </BrowserRouter>
      </AuthProvider>
      </ThemeProvider>
    </div>
  );
}

export default App;
