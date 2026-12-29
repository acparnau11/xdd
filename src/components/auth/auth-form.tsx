"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { getBrowserClient } from "@/lib/supabase/client";
import { loginSchema, signupSchema } from "@/lib/validation/schemas";
import { TextField } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/config";
import { Dumbbell } from "lucide-react";

function traducirError(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email o contraseña incorrectos.";
  if (m.includes("email not confirmed"))
    return "Email sin confirmar. Revisa tu bandeja de entrada.";
  if (m.includes("rate limit")) return "Demasiados intentos. Espera un momento.";
  if (m.includes("already registered")) return "Ya existe una cuenta con este email.";
  return `Error de autenticación: ${mensaje}`;
}

function SetupNotice() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-warn/30 bg-warn/5 p-6 text-center">
      <p className="text-sm font-medium text-warn">Supabase no está configurado</p>
      <p className="text-xs text-ash">
        Crea un proyecto gratuito en supabase.com, ejecuta la migración
        <code className="mx-1 rounded bg-steel px-1">
          supabase/migrations/0001_schema.sql
        </code>
        y copia las credenciales en
        <code className="mx-1 rounded bg-steel px-1">.env.local</code>.
      </p>
      <Link
        href="/setup"
        className="text-xs text-accent underline underline-offset-4"
      >
        Ver instrucciones completas
      </Link>
    </div>
  );
}

function AuthHeader({ subtitle }: { subtitle: string }) {
  return (
    <header className="flex flex-col items-center gap-2 text-center">
      <div className="flex size-12 items-center justify-center rounded-xl border border-accent/30 bg-accent/10">
        <Dumbbell className="size-6 text-accent" aria-hidden />
      </div>
      <h1 className="font-display text-xl font-extrabold tracking-tight uppercase">
        BODYBUILDING PERFORMANCE OS
        <span className="ml-1.5 rounded-[3px] bg-accent/15 px-1.5 py-0.5 text-[11px] font-bold text-accent">
          2027
        </span>
      </h1>
      <p className="text-xs text-ash">{subtitle}</p>
    </header>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "/dashboard";
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    setServerError(null);
    const supabase = getBrowserClient();
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setServerError(traducirError(error.message));
      return;
    }
    router.push(nextPath);
    router.refresh();
  }

  if (!isSupabaseConfigured) return <SetupNotice />;

  return (
    <div className="flex flex-col gap-6">
      <AuthHeader subtitle="Accede a tu preparación" />
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Email"
          type="email"
          placeholder="tu@email.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        {serverError && (
          <p
            className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad"
            role="alert"
          >
            {serverError}
          </p>
        )}
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          Entrar
        </Button>
      </form>
      <p className="text-center text-xs text-ash">
        ¿Sin cuenta?{" "}
        <Link
          href="/signup"
          className="text-accent underline underline-offset-4 hover:text-accent-bright"
        >
          Regístrate
        </Link>
      </p>
    </div>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: { email: "", password: "", displayName: "", passwordConfirm: "" },
  });

  async function onSubmit(values: z.infer<typeof signupSchema>) {
    setServerError(null);
    const supabase = getBrowserClient();
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { display_name: values.displayName },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) {
      setServerError(traducirError(error.message));
      return;
    }
    if (data.session) {
      router.push("/dashboard");
      router.refresh();
    } else {
      setNotice(
        "Cuenta creada. Revisa tu email para confirmarla antes de iniciar sesión (depende de la configuración de tu proyecto Supabase).",
      );
    }
  }

  if (!isSupabaseConfigured) return <SetupNotice />;

  return (
    <div className="flex flex-col gap-6">
      <AuthHeader subtitle="Crea tu acceso privado" />
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Nombre"
          placeholder="Tu nombre"
          autoComplete="name"
          error={errors.displayName?.message}
          {...register("displayName")}
        />
        <TextField
          label="Email"
          type="email"
          placeholder="tu@email.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          hint="Mínimo 8 caracteres"
          {...register("password")}
        />
        <TextField
          label="Repetir contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.passwordConfirm?.message}
          {...register("passwordConfirm")}
        />
        {serverError && (
          <p
            className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad"
            role="alert"
          >
            {serverError}
          </p>
        )}
        {notice && (
          <p
            className="rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok"
            role="status"
          >
            {notice}
          </p>
        )}
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          Crear cuenta
        </Button>
      </form>
      <p className="text-center text-xs text-ash">
        ¿Ya tienes cuenta?{" "}
        <Link
          href="/login"
          className="text-accent underline underline-offset-4 hover:text-accent-bright"
        >
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}