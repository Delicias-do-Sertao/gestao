"use client";

import { useRouter } from "next/navigation";

/** Escolha do ano no estilo da marca (creme, borda grossa): troca ?ano= na URL. */
export function SeletorAnoSelect({ anos, ano, base }: { anos: number[]; ano: number; base: string }) {
  const router = useRouter();
  return (
    <div>
      <label htmlFor="ano" className="sr-only">
        Ano
      </label>
      <select
        id="ano"
        value={ano}
        onChange={(e) => router.push(`${base}?ano=${e.target.value}`)}
        className="num min-h-11 rounded-[4px] border-[3px] border-[#2A1601] bg-[#FFF7EC] px-4 text-base font-extrabold text-[#2A1601]"
      >
        {[...anos].reverse().map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
    </div>
  );
}
