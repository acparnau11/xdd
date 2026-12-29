"use client";

import { useMemo, useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NumberField, SelectField } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  mifflinStJeor,
  katchMcArdleBmr,
  calculateTdee,
  calculateMacros,
  expectedWeeklyChangeKg,
  ACTIVITY_FACTORS,
  hydrationGuideMl,
  type ActivityLevel,
} from "@/lib/calculations/nutrition";
import { estimate1RM } from "@/lib/calculations/strength";

/**
 * Calculadoras del módulo. Todas consumen las funciones puras de
 * src/lib/calculations (con tests unitarios). Cada una muestra:
 * variables editables, resultado instantáneo, fórmula utilizada y limitaciones.
 */

function ResultRow({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-edge/40 py-2 last:border-0">
      <span className="text-xs text-ash">{label}</span>
      <span className="tabular text-sm font-semibold text-bone">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-ash">{unit}</span>}
      </span>
    </div>
  );
}

function FormulaNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 rounded-lg bg-carbon px-3 py-2 font-mono text-[11px] leading-relaxed text-dim">
      {children}
    </p>
  );
}

// ---------------------------------------------------------------- TDEE
export function TdeeCalculator() {
  const [weight, setWeight] = useState(80);
  const [height, setHeight] = useState(178);
  const [age, setAge] = useState(30);
  const [sex, setSex] = useState<"male" | "female" | "other">("male");
  const [activity, setActivity] = useState<ActivityLevel>("moderate");
  const [bodyFat, setBodyFat] = useState<number | "">("");
  const [useKatch, setUseKatch] = useState(false);

  const result = useMemo(() => {
    const bmrMifflin = mifflinStJeor({
      weightKg: weight,
      heightCm: height,
      ageYears: age,
      sex,
    });
    const bmrKatch =
      bodyFat !== "" && bodyFat > 0 ? katchMcArdleBmr(weight, bodyFat) : null;
    const bmr = useKatch && bmrKatch !== null ? bmrKatch : bmrMifflin;
    const tdee = calculateTdee(bmr, activity);
    return { bmrMifflin, bmrKatch, bmr, tdee };
  }, [weight, height, age, sex, activity, bodyFat, useKatch]);

  return (
    <Card>
      <CardHeader
        title="TMB & TDEE"
        subtitle="Gasto energético basal y mantenimiento diario"
        action={
          result.bmrKatch !== null ? (
            <button
              onClick={() => setUseKatch(!useKatch)}
              className="text-[11px] text-accent underline underline-offset-2"
            >
              {useKatch ? "Usar Mifflin" : "Usar Katch-McArdle"}
            </button>
          ) : undefined
        }
      />
      <CardBody className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Peso (kg)" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          <NumberField label="Altura (cm)" value={height} onChange={(e) => setHeight(Number(e.target.value))} />
          <NumberField label="Edad (años)" value={age} onChange={(e) => setAge(Number(e.target.value))} />
          <SelectField label="Sexo" value={sex} onChange={(e) => setSex(e.target.value as typeof sex)}>
            <option value="male">Hombre</option>
            <option value="female">Mujer</option>
            <option value="other">Otro (media)</option>
          </SelectField>
          <NumberField
            label="% grasa (opcional)"
            value={bodyFat}
            onChange={(e) => setBodyFat(e.target.value === "" ? "" : Number(e.target.value))}
            hint="Habilita Katch-McArdle"
          />
          <SelectField
            label="Actividad"
            value={activity}
            onChange={(e) => setActivity(e.target.value as ActivityLevel)}
          >
            {Object.entries(ACTIVITY_FACTORS).map(([k, f]) => (
              <option key={k} value={k}>
                {k} (×{f})
              </option>
            ))}
          </SelectField>
        </div>
        <div>
          <ResultRow label="TMB (Mifflin-St Jeor)" value={result.bmrMifflin.toFixed(0)} unit="kcal" />
          {result.bmrKatch !== null && (
            <ResultRow label="TMB (Katch-McArdle)" value={result.bmrKatch.toFixed(0)} unit="kcal" />
          )}
          <ResultRow label="TDEE (mantenimiento)" value={result.tdee.toFixed(0)} unit="kcal" />
        </div>
        <FormulaNote>
          Mifflin-St Jeor: 10·peso + 6.25·altura − 5·edad + 5 (H) / −161 (M).
          Katch-McArdle: 370 + 21.6·MLG. TDEE = TMB × factor de actividad.
          Limitación: estimaciones poblacionales; el impacto real var ±10%.
        </FormulaNote>
      </CardBody>
    </Card>
  );
}

// ---------------------------------------------------------------- Macros
export function MacrosCalculator() {
  const [targetKcal, setTargetKcal] = useState(2500);
  const [weight, setWeight] = useState(80);
  const [proteinPerKg, setProteinPerKg] = useState(2.2);
  const [fatPerKg, setFatPerKg] = useState(1);

  const macros = useMemo(
    () =>
      calculateMacros(targetKcal, weight, {
        proteinGperKgBodyweight: proteinPerKg,
        fatGperKgBodyweight: fatPerKg,
      }),
    [targetKcal, weight, proteinPerKg, fatPerKg],
  );

  return (
    <Card>
      <CardHeader title="Distribución de macros" subtitle="Proteína y grasa por kg; carbs reciben el resto" />
      <CardBody className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Kcal objetivo" value={targetKcal} onChange={(e) => setTargetKcal(Number(e.target.value))} />
          <NumberField label="Peso (kg)" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          <NumberField label="Proteína (g/kg)" value={proteinPerKg} step={0.1} onChange={(e) => setProteinPerKg(Number(e.target.value))} />
          <NumberField label="Grasa (g/kg)" value={fatPerKg} step={0.1} onChange={(e) => setFatPerKg(Number(e.target.value))} />
        </div>
        <div>
          <ResultRow label="Proteína" value={String(macros.proteinG)} unit="g" />
          <ResultRow label="Carbohidratos" value={String(macros.carbsG)} unit="g" />
          <ResultRow label="Grasa" value={String(macros.fatG)} unit="g" />
          <ResultRow label="Kcal resultantes" value={String(macros.kcal)} unit="kcal" />
        </div>
        <FormulaNote>
          4 kcal/g proteína · 4 kcal/g carbs · 9 kcal/g grasa. Los carbs se
          ajustan al resto para cerrar las kcal objetivo.
        </FormulaNote>
      </CardBody>
    </Card>
  );
}

// ---------------------------------------------------------------- Ritmo de peso
export function WeightRateCalculator() {
  const [dailyDeficit, setDailyDeficit] = useState(-500);
  const weekly = expectedWeeklyChangeKg(dailyDeficit);
  const months12 = weekly * 4.345;

  return (
    <Card>
      <CardHeader title="Ritmo de cambio de peso" subtitle="Déficit/superávit diario → kg por semana" />
      <CardBody className="flex flex-col gap-3">
        <NumberField
          label="Déficit diario (negativo) / superávit (positivo), kcal"
          value={dailyDeficit}
          onChange={(e) => setDailyDeficit(Number(e.target.value))}
        />
        <div>
          <ResultRow label="Cambio esperado" value={weekly.toFixed(2)} unit="kg/semana" />
          <ResultRow label="Proyección 1 mes" value={months12.toFixed(2)} unit="kg/mes" />
        </div>
        <FormulaNote>
          (déficit × 7) ÷ 7700 kcal/kg. Limitación: el cuerpo no es lineal; el
          ritmo real se desacopla con adaptaciones metabólicas. Úsalo como
          tendencia, no como promesa.
        </FormulaNote>
      </CardBody>
    </Card>
  );
}

// ---------------------------------------------------------------- 1RM
export function OneRmCalculator() {
  const [weight, setWeight] = useState(100);
  const [reps, setReps] = useState(8);
  const est = estimate1RM(weight, reps);

  return (
    <Card>
      <CardHeader
        title="1RM estimado (Epley)"
        action={
          <Badge tone={est.reliable ? "ok" : "warn"}>
            {est.reliable ? "Fitable (≤12 reps)" : "Muy aproximado (>12 reps)"}
          </Badge>
        }
      />
      <CardBody className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Peso (kg)" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          <NumberField label="Repeticiones" value={reps} onChange={(e) => setReps(Number(e.target.value))} />
        </div>
        <div>
          <ResultRow label="1RM estimado" value={est.oneRm.toFixed(1)} unit="kg" />
        </div>
        <FormulaNote>
          Epley: w × (1 + reps/30). Fiabilidad baja sobre 12 reps: la fórmula
          extrapola de forma no lineal. Nunca usar 1RM estimado como carga de
          trabajo real.
        </FormulaNote>
      </CardBody>
    </Card>
  );
}

// ---------------------------------------------------------------- Hidratación
export function HydrationCalculator() {
  const [weight, setWeight] = useState(80);
  const [trainingMin, setTrainingMin] = useState(60);
  const guide = useMemo(() => hydrationGuideMl(weight, trainingMin), [weight, trainingMin]);

  return (
    <Card>
      <CardHeader title="Hidratación orientativa" subtitle="Solo orientativo: la sed y el color de orina mandan" />
      <CardBody className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Peso (kg)" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          <NumberField label="Minutos de entreno" value={trainingMin} onChange={(e) => setTrainingMin(Number(e.target.value))} />
        </div>
        <div>
          <ResultRow label="Base (~35 ml/kg)" value={(guide.base / 1000).toFixed(2)} unit="L" />
          <ResultRow label="+ entreno (+500 ml/30min)" value={(guide.withTraining / 1000).toFixed(2)} unit="L" />
        </div>
        <FormulaNote>
          Orientativo. No considera clima, sudoración ni dieta. En definición con
          mucho sodio, la necesidad puede variar.
        </FormulaNote>
      </CardBody>
    </Card>
  );
}

// ---------------------------------------------------------------- Conversor
export function UnitConverter() {
  const [kg, setKg] = useState(80);
  const [cm, setCm] = useState(178);
  const lbs = kg * 2.20462;
  const inches = cm / 2.54;
  const ft = Math.floor(inches / 12);
  const inRest = Math.round(inches % 12);

  return (
    <Card>
      <CardHeader title="Conversión de unidades" />
      <CardBody className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Peso (kg)" value={kg} step={0.1} onChange={(e) => setKg(Number(e.target.value))} />
          <NumberField label="Altura (cm)" value={cm} step={0.1} onChange={(e) => setCm(Number(e.target.value))} />
        </div>
        <div>
          <ResultRow label="Peso" value={lbs.toFixed(1)} unit="lbs" />
          <ResultRow label="Altura" value={`${ft}' ${inRest}"`} unit="" />
        </div>
      </CardBody>
    </Card>
  );
}