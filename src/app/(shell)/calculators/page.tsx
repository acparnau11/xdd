import {
  TdeeCalculator,
  MacrosCalculator,
  WeightRateCalculator,
  OneRmCalculator,
  HydrationCalculator,
  UnitConverter,
} from "@/components/calculators/calculators";

export const metadata = { title: "Calculadoras" };

export default function CalculatorsPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Calculadoras</h1>
        <p className="mt-0.5 text-xs text-ash">
          Todas usan las mismas funciones puras testeadas del núcleo de cálculos.
          Cada una muestra su fórmula y sus limitaciones.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <TdeeCalculator />
        <MacrosCalculator />
        <WeightRateCalculator />
        <OneRmCalculator />
        <HydrationCalculator />
        <UnitConverter />
      </div>
    </div>
  );
}