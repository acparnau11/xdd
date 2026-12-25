import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Nutrición" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Nutrición"
      phase={2}
      description="Base de datos de alimentos, registro de ingesta, macronutrientes, agua, recetas y plantillas de comidas."
    />
  );
}