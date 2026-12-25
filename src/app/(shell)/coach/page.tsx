import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "AI Coach" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="AI Coach"
      phase={4}
      description="Asistente de IA conectado a tus datos reales. Requiere configurar proveedor y clave en el servidor."
    />
  );
}