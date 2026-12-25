import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Planificación anual" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Planificación anual"
      phase={3}
      description="Fases del año: volumen, definición, mantenimiento, descargas y objetivos mensuales."
    />
  );
}