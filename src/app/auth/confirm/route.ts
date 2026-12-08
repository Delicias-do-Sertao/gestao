import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Destino dos links de e-mail do Supabase (redefinir senha, convite, confirmação).
// Aceita os dois formatos: ?code= (PKCE) e ?token_hash=&type=.
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supabase = await createClient();

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;

  const destino = url.clone();
  destino.search = "";
  if (!ok) {
    destino.pathname = "/login";
    destino.searchParams.set("erro", "link");
  } else {
    destino.pathname = "/conta";
  }
  return NextResponse.redirect(destino);
}
