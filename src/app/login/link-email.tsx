"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

/** Links antigos do Supabase chegam com a sessão no fragmento (#access_token=...).
 *  O servidor não enxerga o fragmento, então a sessão é aberta aqui no navegador. */
export function LinkDoEmail() {
  const [status, setStatus] = useState<"nada" | "entrando" | "erro">("nada");
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (hash.get("error")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reação única ao fragmento da URL
      setStatus("erro");
      return;
    }
    if (!access_token || !refresh_token) return;
    setStatus("entrando");
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) setStatus("erro");
      else window.location.replace("/conta");
    });
  }, []);
  if (status === "entrando") return <p role="status" className="mt-6 text-sm text-apagado">Abrindo sua sessão…</p>;
  if (status === "erro") return <p role="alert" className="mt-6 text-sm text-alerta">Esse link expirou ou já foi usado. Peça outro abaixo.</p>;
  return null;
}
