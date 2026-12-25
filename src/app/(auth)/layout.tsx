import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Acceso",
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm animate-rise">{children}</div>
    </main>
  );
}