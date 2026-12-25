import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Entrenamiento" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Entrenamiento"
      phase={2}
      description="Constructor de rutinas, biblioteca de ejercicios, registro de sesiones y series, progresión de cargas."
    />
  );
}