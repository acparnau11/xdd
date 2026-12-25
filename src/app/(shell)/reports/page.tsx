import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Informes" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Informes"
      phase={3}
      description="Informes diarios, semanales, mensuales y anuales. Exportación CSV/PDF."
    />
  );
}