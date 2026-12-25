import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Cardio y actividad" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Cardio y actividad"
      phase={2}
      description="Pasos, sesiones de cardio y estadísticas diarias, semanales y mensuales."
    />
  );
}