"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseUrl, supabaseAnonKey } from "@/lib/config";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

/** Cliente Supabase para componentes de cliente (singleton). */
export function getBrowserClient() {
  if (!browserClient) {
    browserClient = createBrowserClient(supabaseUrl, supabaseAnonKey);
  }
  return browserClient;
}