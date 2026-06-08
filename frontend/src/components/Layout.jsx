import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import {
  LayoutDashboard,
  ScanBarcode,
  ShoppingCart,
  Truck,
  Users,
  UserCog,
  Package,
  BarChart3,
  LogOut,
  Boxes,
  ScrollText,
} from "lucide-react";

const ALL_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "vendedor", "almacenista"], testid: "nav-dashboard" },
  { to: "/pos", label: "Punto de Venta", icon: ScanBarcode, roles: ["admin", "vendedor"], testid: "nav-pos" },
  { to: "/ventas", label: "Ventas", icon: ShoppingCart, roles: ["admin", "vendedor"], testid: "nav-ventas" },
  { to: "/compras", label: "Compras", icon: Truck, roles: ["admin", "almacenista"], testid: "nav-compras" },
  { to: "/productos", label: "Productos", icon: Package, roles: ["admin", "vendedor", "almacenista"], testid: "nav-productos" },
  { to: "/clientes", label: "Clientes", icon: Users, roles: ["admin", "vendedor"], testid: "nav-clientes" },
  { to: "/proveedores", label: "Proveedores", icon: Boxes, roles: ["admin", "almacenista"], testid: "nav-proveedores" },
  { to: "/usuarios", label: "Usuarios", icon: UserCog, roles: ["admin"], testid: "nav-usuarios" },
  { to: "/reportes", label: "Reportes", icon: BarChart3, roles: ["admin", "vendedor", "almacenista"], testid: "nav-reportes" },
  { to: "/logs", label: "Logs", icon: ScrollText, roles: ["admin"], testid: "nav-logs" },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const items = ALL_ITEMS.filter((i) => i.roles.includes(user?.role));

  const handleLogout = async () => {
    await logout();
    nav("/login");
  };

  return (
    <div className="flex h-screen bg-background">
      <aside className="w-64 bg-card border-r border-border flex flex-col" data-testid="sidebar">
        <div className="px-5 py-5 border-b border-border">
          <div className="font-display font-black text-2xl tracking-tight text-foreground">
            Ventas<span className="text-[#0047FF] dark:text-blue-400">POS</span>
          </div>
          <div className="overline mt-1">Inventario · Ventas · Compras</div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.to === "/"}
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                data-testid={it.testid}
              >
                <Icon className="h-4 w-4" />
                <span>{it.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-border p-3 space-y-2">
          <div className="px-2 py-2">
            <div className="text-sm font-semibold truncate text-foreground" data-testid="current-user-name">{user?.name}</div>
            <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
            <div className="overline mt-1">Rol · {user?.role}</div>
          </div>
          <ThemeToggle />
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={handleLogout}
            data-testid="logout-btn"
          >
            <LogOut className="h-4 w-4 mr-2" /> Cerrar sesión
          </Button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
