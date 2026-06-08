import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-[#0047FF] hover:bg-blue-50/40 dark:hover:bg-zinc-800 transition-colors text-sm"
      data-testid="theme-toggle"
      aria-label="Cambiar tema"
    >
      <span className="text-zinc-700 dark:text-zinc-200">
        {theme === "dark" ? "Modo oscuro" : "Modo claro"}
      </span>
      {theme === "dark" ? (
        <Moon className="h-4 w-4 text-blue-400" />
      ) : (
        <Sun className="h-4 w-4 text-amber-500" />
      )}
    </button>
  );
}
