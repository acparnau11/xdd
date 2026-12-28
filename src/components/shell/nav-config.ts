import {
  LayoutDashboard,
  UtensilsCrossed,
  Dumbbell,
  ScanLine,
  HeartPulse,
  Moon,
  Stethoscope,
  CalendarRange,
  BrainCircuit,
  MessageSquareText,
  Calculator,
  BookOpen,
  BarChart3,
  BellRing,
  Settings,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Mostrar en la barra inferior móvil */
  mobile?: boolean;
  /** Módulo aún no implementado (se muestra deshabilitado, nunca simulado) */
  phase: 1 | 2 | 3 | 4 | 5;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, mobile: true, phase: 1 },
  { href: "/nutrition", label: "Nutrición", icon: UtensilsCrossed, mobile: true, phase: 2 },
  { href: "/training", label: "Entrenamiento", icon: Dumbbell, mobile: true, phase: 2 },
  { href: "/physique", label: "Físico", icon: ScanLine, mobile: true, phase: 2 },
  { href: "/journal", label: "Diario", icon: BookOpen, mobile: true, phase: 2 },
  { href: "/cardio", label: "Cardio", icon: HeartPulse, phase: 2 },
  { href: "/recovery", label: "Recuperación", icon: Moon, phase: 3 },
  { href: "/health", label: "Salud", icon: Stethoscope, phase: 3 },
  { href: "/planner", label: "Planificación", icon: CalendarRange, phase: 3 },
  { href: "/intelligence", label: "Inteligencia", icon: BrainCircuit, phase: 3 },
  { href: "/coach", label: "AI Coach", icon: MessageSquareText, phase: 4 },
  { href: "/calculators", label: "Calculadoras", icon: Calculator, phase: 3 },
  { href: "/reminders", label: "Recordatorios", icon: BellRing, phase: 5 },
  { href: "/reports", label: "Informes", icon: BarChart3, phase: 3 },
  { href: "/settings", label: "Ajustes", icon: Settings, phase: 1 },
];