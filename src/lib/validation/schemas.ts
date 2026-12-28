import { z } from "zod";

/**
 * Esquemas Zod compartidos entre cliente y servidor.
 * Regla: todo input que llega a la BD pasa por estos esquemas en el servidor.
 */

// --- Auth ---
export const loginSchema = z.object({
  email: z.string().email("Email no válido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});

export const signupSchema = loginSchema
  .extend({
    displayName: z.string().min(2, "Nombre demasiado corto").max(60),
    passwordConfirm: z.string(),
  })
  .refine((d) => d.password === d.passwordConfirm, {
    message: "Las contraseñas no coinciden",
    path: ["passwordConfirm"],
  });

// --- Perfil deportivo ---
export const profileSchema = z.object({
  display_name: z.string().min(2).max(60).optional(),
  sex: z.enum(["male", "female", "other"]).optional(),
  birth_date: z.string().date().optional().or(z.literal("")),
  height_cm: z.number().min(80).max(272).optional().nullable(),
  current_weight_kg: z.number().min(25).max(400).optional().nullable(),
  target_weight_kg: z.number().min(25).max(400).optional().nullable(),
  body_fat_pct: z.number().min(2).max(60).optional().nullable(),
  training_years: z.number().min(0).max(80).optional().nullable(),
  training_days_per_week: z.number().int().min(0).max(14).optional().nullable(),
  activity_level: z
    .enum(["sedentary", "light", "moderate", "active", "very_active"])
    .optional(),
  timezone: z.string().optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

// --- Peso ---
export const weightLogSchema = z.object({
  logged_at: z.string().date(),
  weight_kg: z.number().min(25).max(400),
  note: z.string().max(500).optional(),
});

// --- Perímetros ---
export const measurementSchema = z.object({
  measured_at: z.string().date(),
  waist_cm: z.number().min(30).max(250).optional().nullable(),
  waist_fasted_cm: z.number().min(30).max(250).optional().nullable(),
  chest_cm: z.number().min(40).max(250).optional().nullable(),
  shoulders_cm: z.number().min(40).max(250).optional().nullable(),
  arm_left_cm: z.number().min(10).max(100).optional().nullable(),
  arm_right_cm: z.number().min(10).max(100).optional().nullable(),
  forearm_left_cm: z.number().min(10).max(80).optional().nullable(),
  forearm_right_cm: z.number().min(10).max(80).optional().nullable(),
  thigh_left_cm: z.number().min(20).max(150).optional().nullable(),
  thigh_right_cm: z.number().min(20).max(150).optional().nullable(),
  calf_left_cm: z.number().min(15).max(100).optional().nullable(),
  calf_right_cm: z.number().min(15).max(100).optional().nullable(),
  neck_cm: z.number().min(20).max(100).optional().nullable(),
  custom: z.record(z.string(), z.number()).optional(),
  note: z.string().max(500).optional(),
});

// --- Sueño / recuperación ---
export const sleepLogSchema = z.object({
  sleep_date: z.string().date(),
  duration_hours: z.number().min(0).max(24).optional().nullable(),
  quality: z.number().int().min(1).max(5).optional().nullable(),
  note: z.string().max(500).optional(),
});

export const recoveryLogSchema = z.object({
  recovery_date: z.string().date(),
  resting_hr: z.number().int().min(25).max(220).optional().nullable(),
  hrv_ms: z.number().min(1).max(500).optional().nullable(),
  fatigue: z.number().int().min(1).max(5).optional().nullable(),
  stress: z.number().int().min(1).max(5).optional().nullable(),
  soreness: z.number().int().min(1).max(5).optional().nullable(),
  motivation: z.number().int().min(1).max(5).optional().nullable(),
  perceived_recovery: z.number().int().min(1).max(5).optional().nullable(),
  performance: z.number().int().min(1).max(5).optional().nullable(),
  note: z.string().max(500).optional(),
});

// --- Cardio / pasos ---
export const cardioLogSchema = z.object({
  cardio_date: z.string().date(),
  activity: z.string().min(1).max(80),
  duration_min: z.number().min(0).max(1440).optional().nullable(),
  distance_km: z.number().min(0).max(500).optional().nullable(),
  avg_hr: z.number().int().min(30).max(250).optional().nullable(),
  estimated_kcal: z.number().min(0).max(10000).optional().nullable(),
  note: z.string().max(500).optional(),
});

export const stepsLogSchema = z.object({
  step_date: z.string().date(),
  steps: z.number().int().min(0).max(200000),
  source: z.string().max(80).optional(),
});

// --- Nutrición ---
export const foodSchema = z.object({
  name: z.string().min(1).max(120),
  brand: z.string().max(120).optional(),
  per_100g: z.object({
    kcal: z.number().min(0).max(9000),
    protein_g: z.number().min(0).max(1000),
    carbs_g: z.number().min(0).max(1000),
    fat_g: z.number().min(0).max(1000),
    fiber_g: z.number().min(0).max(100).optional(),
    sodium_mg: z.number().min(0).max(100000).optional(),
    potassium_mg: z.number().min(0).max(100000).optional(),
  }),
  state_at_100g: z.enum(["raw", "cooked", "dry"]).optional(),
  category: z.string().max(60).optional(),
});

export const nutritionLogSchema = z.object({
  logged_at: z.string().date(),
  meal: z.enum(["breakfast", "mid_morning", "lunch", "snack", "dinner", "late", "other"]),
  food_id: z.string().uuid().optional().nullable(),
  recipe_id: z.string().uuid().optional().nullable(),
  grams: z.number().min(0.1).max(10000),
  grams_state: z.enum(["raw", "cooked", "dry"]).optional(),
  note: z.string().max(500).optional(),
});

// --- Recetas y plantillas de comidas ---
export const recipeIngredientSchema = z.object({
  food_id: z.string().uuid(),
  grams: z.number().min(0.1).max(10000),
});

export const recipeSchema = z.object({
  name: z.string().min(1).max(120),
  note: z.string().max(1000).optional(),
  ingredients: z.array(recipeIngredientSchema).min(1).max(60),
});

export const mealTemplateItemSchema = z
  .object({
    food_id: z.string().uuid().optional(),
    recipe_id: z.string().uuid().optional(),
    grams: z.number().min(0.1).max(10000),
  })
  .refine((i) => Boolean(i.food_id) !== Boolean(i.recipe_id), {
    message: "Cada ingrediente debe ser un alimento o una receta",
  });

export const mealTemplateMealSchema = z.object({
  meal: z.enum(["breakfast", "mid_morning", "lunch", "snack", "dinner", "late", "other"]),
  items: z.array(mealTemplateItemSchema).min(1).max(30),
});

export const mealTemplateSchema = z.object({
  name: z.string().min(1).max(120),
  note: z.string().max(1000).optional(),
  meals: z.array(mealTemplateMealSchema).min(1).max(12),
});

// --- Entrenamiento ---
export const sessionSetSchema = z.object({
  exercise_id: z.string().uuid(),
  set_number: z.number().int().min(1).max(100),
  reps: z.number().int().min(0).max(500).optional().nullable(),
  weight_kg: z.number().min(0).max(2000).optional().nullable(),
  rir: z.number().int().min(0).max(10).optional().nullable(),
  rpe: z.number().min(1).max(10).optional().nullable(),
  rest_seconds: z.number().int().min(0).max(3600).optional().nullable(),
  tempo: z.string().max(20).optional(),
  technique: z.string().max(120).optional(),
  is_warmup: z.boolean().optional(),
  note: z.string().max(500).optional(),
});

// --- Rutinas (constructor + planificación por bloques) ---
export const routineSchema = z.object({
  name: z.string().min(1).max(120),
  split_type: z.enum(["ppl", "arnold", "upper_lower", "full_body", "custom"]),
  phase_id: z.string().uuid().optional().nullable(),
  note: z.string().max(1000).optional().nullable(),
});

export const routineExerciseSchema = z.object({
  routine_id: z.string().uuid(),
  exercise_id: z.string().uuid(),
  day_name: z.string().max(60).optional().nullable(),
  target_sets: z.number().int().min(1).max(50).optional().nullable(),
  target_reps: z.string().max(20).optional().nullable(),
  target_rir: z.number().int().min(0).max(10).optional().nullable(),
  note: z.string().max(500).optional().nullable(),
});

// --- Salud ---
export const labResultSchema = z.object({
  tested_at: z.string().date(),
  category: z.string().min(1).max(60),
  parameter: z.string().min(1).max(120),
  value: z.number().optional().nullable(),
  unit: z.string().max(40).optional(),
  ref_low: z.number().optional().nullable(),
  ref_high: z.number().optional().nullable(),
  lab: z.string().max(120).optional(),
  note: z.string().max(1000).optional(),
});

export const bloodPressureSchema = z.object({
  systolic: z.number().int().min(50).max(300),
  diastolic: z.number().int().min(30).max(200),
  heart_rate: z.number().int().min(25).max(250).optional().nullable(),
  note: z.string().max(500).optional(),
});

// --- Planificación ---
export const phaseSchema = z.object({
  name: z.string().min(1).max(120),
  phase_type: z.enum(["bulking", "cutting", "maintenance", "comp_prep", "deload", "other"]),
  start_date: z.string().date(),
  end_date: z.string().date().optional().or(z.literal("")),
  target_weight_kg: z.number().min(25).max(400).optional().nullable(),
  target_kcal: z.number().int().min(500).max(15000).optional().nullable(),
  target_protein_g: z.number().int().min(0).max(1000).optional().nullable(),
  target_carbs_g: z.number().int().min(0).max(2000).optional().nullable(),
  target_fat_g: z.number().int().min(0).max(500).optional().nullable(),
  note: z.string().max(1000).optional(),
});

// --- Recordatorios (Fase 5) ---
export const reminderKindSchema = z.enum([
  "weight",
  "meal",
  "training",
  "hydration",
  "measurement",
  "weekly_review",
  "monthly_report",
  "goal_alert",
  "anomaly",
]);
export type ReminderKindInput = z.infer<typeof reminderKindSchema>;

/**
 * Schedule de un recordatorio. Semántica de vencimiento en lib/reminders/schedule.ts:
 * intervalDays > 1 vence cada N días desde el ancla; si no, vence los `days`
 * de la semana (vacío = todos). `times` es informativo (HH:MM).
 */
export const reminderScheduleSchema = z.object({
  times: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora HH:MM no válida")).max(12).default([]),
  days: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  intervalDays: z.number().int().min(1).max(365).nullable().default(null),
});
export type ReminderScheduleInput = z.infer<typeof reminderScheduleSchema>;

export const reminderCreateSchema = z.object({
  kind: reminderKindSchema,
  schedule: reminderScheduleSchema,
});
export type ReminderCreateInput = z.infer<typeof reminderCreateSchema>;

// --- IA (Fase 4) ---
/** Propósitos de chat válidos (coach general / nutrición / entrenamiento). */
export const coachPurposeSchema = z.enum(["coach", "diet", "training"]);
export type CoachPurposeInput = z.infer<typeof coachPurposeSchema>;

/** Input del chat del Coach Mode (route handler /api/coach/chat). */
export const coachChatSchema = z.object({
  message: z.string().min(1, "El mensaje no puede estar vacío").max(4000, "Mensaje demasiado largo (máx. 4000 caracteres)"),
  purpose: coachPurposeSchema,
});
export type CoachChatInput = z.infer<typeof coachChatSchema>;

/** Esquema de la salida estructurada de la revisión semanal IA. */
export const weeklyReviewSchema = z.object({
  hypotheses: z.array(z.string()).describe("Posibles causas, formuladas como hipótesis (nunca como hecho)."),
  recommendations: z.array(z.string()).describe("Aspectos a revisar / objetivos accionables del siguiente periodo."),
  data_gaps: z.array(z.string()).describe("Dónde hay datos insuficientes para concluir algo."),
});
export type WeeklyReviewOutput = z.infer<typeof weeklyReviewSchema>;