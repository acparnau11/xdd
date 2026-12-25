import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Salud" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Salud"
      phase={3}
      description="Analíticas clínicas, presión arterial y frecuencia cardíaca. Privado: la IA nunca diagnostica."
    />
  );
}