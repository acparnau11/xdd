import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Diario" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Diario"
      phase={2}
      description="Diario deportivo con calendario interactivo y búsqueda histórica."
    />
  );
}