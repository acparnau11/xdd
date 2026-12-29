"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Send } from "lucide-react";

/**
 * Coach Mode — chat con streaming (Fase 4).
 *
 * - POST /api/coach/chat (route handler): auth + contexto de datos reales +
 *   proveedor de IA. La respuesta se muestra token a token.
 * - El propósito (coach / nutrición / entrenamiento) cambia el foco del
 *   system prompt en el servidor; el cliente nunca decide reglas de seguridad.
 * - Los errores del servidor se muestran honestamente (banner role="alert").
 */

type Role = "user" | "assistant";

interface ChatMessage {
  id: string;
  role: Role;
  content: string;
}

const PURPOSES: { value: "coach" | "diet" | "training"; label: string }[] = [
  { value: "coach", label: "Coach" },
  { value: "diet", label: "Nutrición" },
  { value: "training", label: "Entrenamiento" },
];

let nextId = 0;
function newId(): string {
  nextId += 1;
  return `m-${nextId}`;
}

export function CoachChat({ initialMessages }: { initialMessages: { role: string; content: string }[] }) {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    initialMessages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ id: newId(), role: m.role as Role, content: m.content })),
  );
  const [input, setInput] = useState("");
  const [purpose, setPurpose] = useState<(typeof PURPOSES)[number]["value"]>("coach");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll mientras llega la respuesta (solo si el usuario está abajo).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom) el.scrollTop = el.scrollHeight;
  }, [messages, pending]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (text.length === 0 || pending) return;
    setInput("");
    setError(null);
    setPending(true);

    const userMsg: ChatMessage = { id: newId(), role: "user", content: text };
    const assistantMsg: ChatMessage = { id: newId(), role: "assistant", content: "" };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    try {
      const res = await fetch("/api/coach/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, purpose }),
      });

      if (!res.ok) {
        let message = `Error ${res.status}`;
        try {
          const data = (await res.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          // cuerpo no-JSON: se mantiene el status
        }
        // Quitar la burbuja de asistente vacía y mostrar el error honesto.
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsg.id));
        setError(message);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        setMessages((prev) => [...prev, { ...assistantMsg, content: "(respuesta sin cuerpo)" }]);
        return;
      }
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        const snapshot = acc;
        setMessages((prev) => prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: snapshot } : m)));
      }
      acc += decoder.decode();
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: acc || "(respuesta vacía)" } : m)),
      );
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsg.id));
      setError("Error de red al contactar con el servidor.");
    } finally {
      setPending(false);
    }
  }, [input, pending, purpose]);

  return (
    <div className="flex flex-col gap-3">
      {/* Selector de propósito */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Propósito del asistente">
        {PURPOSES.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setPurpose(p.value)}
            disabled={pending}
            className={`rounded-full border px-3 py-1 text-[11px] font-medium tracking-wide uppercase transition-colors ${
              purpose === p.value
                ? "border-accent-dim/60 bg-accent/10 text-bone"
                : "border-edge bg-carbon text-ash hover:text-bone"
            }`}
            aria-pressed={purpose === p.value}
          >
            {p.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
          {error}
        </p>
      )}

      {/* Mensajes */}
      <div
        ref={scrollRef}
        className="flex max-h-[60vh] min-h-[240px] flex-col gap-2 overflow-y-auto rounded-xl border border-edge bg-carbon/40 p-3"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <p className="m-auto max-w-sm text-center text-xs text-dim">
            Pregunta lo que quieras: tu coach responde con base en tus datos reales
            (peso, nutrición, series, sueño, recuperación). Lo que no está en tus
            registros, lo dirá honestamente.
          </p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[85%] whitespace-pre-wrap rounded-2xl border px-3 py-2 text-xs leading-relaxed ${
              m.role === "user"
                ? "self-end border-accent-dim/30 bg-accent/10 text-bone"
                : "self-start border-edge bg-carbon text-ash"
            }`}
          >
            {m.content || (pending && m.id === messages[messages.length - 1]?.id ? "escribiendo…" : "")}
          </div>
        ))}
      </div>

      {/* Entrada */}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={pending ? "Respondiendo…" : "Escribe tu pregunta (Enter para enviar, Shift+Enter salto de línea)"}
          rows={2}
          maxLength={4000}
          disabled={pending}
          className="min-h-[52px] flex-1 resize-y rounded-lg border border-edge bg-carbon px-3 py-2 text-sm text-bone placeholder:text-dim focus:border-accent-dim focus:outline-none disabled:opacity-60"
        />
        <Button type="submit" loading={pending} disabled={pending || input.trim().length === 0}>
          <Send className="size-4" aria-hidden /> Enviar
        </Button>
      </form>
    </div>
  );
}