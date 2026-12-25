import { ModulePlaceholder } from "@/components/shell/module-placeholder";

export const metadata = { title: "Calculadoras" };

export default function Page() {
  return (
    <ModulePlaceholder
      module="Calculadoras"
      phase={3}
      description="TMB, TDEE, macros, 1RM, ritmo de peso, volumen semanal y más."
    />
  );
}