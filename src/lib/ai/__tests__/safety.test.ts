import { describe, it, expect } from "vitest";
import { buildSystemPrompt, buildWeeklyReviewUserMessage, COACH_PURPOSES, type AiPurpose } from "../safety";

const PURPOSES: AiPurpose[] = [...COACH_PURPOSES, "weekly_review"];

describe("buildSystemPrompt — reglas de seguridad comunes", () => {
  for (const purpose of PURPOSES) {
    it(`incluye rol, reglas inquebrantables y el contexto verbatim para ${purpose}`, () => {
      const context = "PESO: 80.5 kg (dato de prueba)";
      const out = buildSystemPrompt(purpose, context);
      // El prompt empieza por la línea de rol ("Eres el …")
      expect(out.split("\n\n")[0]).toMatch(/^Eres el /);
      expect(out).toContain("REGLAS INQUEBRANTABLES");
      // Reglas clave presentes en TODOS los propósitos
      expect(out).toContain("Usa ÚNICAMENTE los datos reales");
      expect(out).toContain("No eres médico");
      expect(out).toContain("Nunca recomiendes dopaje");
      expect(out).toContain("Responde en español");
      // El contexto se entrega íntegro y delimitado
      expect(out).toContain(context);
      expect(out).toContain("--- DATOS REALES DE LA APP (única fuente de hechos) ---");
      expect(out).toContain("--- FIN DE LOS DATOS ---");
    });
  }
});

describe("buildSystemPrompt — foco por propósito", () => {
  it("cada propósito tiene su línea de foco distinta", () => {
    const coach = buildSystemPrompt("coach", "CTX");
    const diet = buildSystemPrompt("diet", "CTX");
    const training = buildSystemPrompt("training", "CTX");
    const review = buildSystemPrompt("weekly_review", "CTX");
    expect(coach).not.toContain(diet.split("\n\n")[2]);
    expect(diet).toContain("ingesta energética y proteína");
    expect(training).toContain("progresión de cargas");
    expect(review).toContain("hipótesis");
  });

  it("el propósito coach menciona su rol de coach; el de nutrición su frontera clínica", () => {
    expect(buildSystemPrompt("coach", "")).toContain("asistente de entrenamiento");
    expect(buildSystemPrompt("diet", "")).toContain("No eres dietista-nutricionista clínico");
  });
});

describe("buildWeeklyReviewUserMessage", () => {
  it("entrega el agregado determinista como JSON y exige la salida estructurada", () => {
    const content = { measured_facts: ["Peso: 80 kg"], hypotheses: ["h1"] };
    const out = buildWeeklyReviewUserMessage(content as unknown as Record<string, unknown>);
    expect(out).toContain("agregado determinista");
    expect(out).toContain(JSON.stringify(content, null, 2));
    expect(out).toContain("hypotheses");
    expect(out).toContain("No contradigas los hechos medidos");
  });
});