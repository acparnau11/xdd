import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Inteligencia" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Inteligencia"
      phase={3}
      description="Cruce de datos de todos los módulos, tendencias, estancamientos e informes."
    />
  );
}