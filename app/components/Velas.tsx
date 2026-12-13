// Gráfico de velas em SVG próprio: faixa atual em verde, etiquetas de preço à direita e dica ao passar o mouse.
import { useEffect, useRef, useState } from "react";
import { data, preco } from "~/lib/formato";

export type Vela = { t: number; o: number; c: number; h: number; l: number };
type Marca = { v: number; txt: string; cor: string; tc?: string };

export function Velas({ velas, faixa, marcas, altura = 320 }: { velas: Vela[]; faixa?: { min: number; max: number }; marcas: Marca[]; altura?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [foco, setFoco] = useState<{ i: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const H = altura, pr = 112, pt = 10, pb = 26, N = velas.length;
  // a escala segue os corpos das velas (abertura/fecho): um pavio absurdo (dado ruim da pool) é cortado
  // na borda em vez de achatar o gráfico, e o preço nunca vai abaixo de zero
  const corpos = velas.flatMap((k) => [k.o, k.c]).concat(faixa ? [faixa.min, faixa.max] : []).concat(marcas.map((m) => m.v));
  const cLo = Math.min(...corpos), cHi = Math.max(...corpos), folga = (cHi - cLo) * 0.25;
  let lo = Math.max(0, cLo - folga, Math.min(cLo, ...velas.map((k) => k.l))), hi = Math.min(cHi + folga, Math.max(cHi, ...velas.map((k) => k.h)));
  const pd = (hi - lo) * 0.08 || hi * 0.01;
  lo = Math.max(0, lo - pd);
  hi += pd;
  const larg = Math.max(1, W - pr);
  const x = (i: number) => (i / N) * larg;
  const y = (v: number) => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  const cw = Math.max(1.5, (larg / N) * 0.62);
  const grade = Array.from({ length: 6 }, (_, k) => lo + ((hi - lo) * k) / 5);
  // etiquetas não podem se sobrepor: afasta 20 px
  const ms = marcas.map((m) => ({ m, ty: y(m.v) })).sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < ms.length; i++) if (ms[i].ty - ms[i - 1].ty < 20) ms[i].ty = ms[i - 1].ty + 20;
  // cada data ocupa uns 60 px: em tela estreita (celular) mostramos menos datas
  const datas = (larg < 300 ? [0.12, 0.85] : [0.08, 0.36, 0.64, 0.9]).map((f) => Math.floor(f * (N - 1)));
  const k = foco ? velas[foco.i] : null;

  return (
    <div ref={box} style={{ position: "relative" }}>
      {W > 0 && N > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: H, overflow: "visible" }} role="img" aria-label="Gráfico de preço com velas de 1 hora">
          {grade.map((v, i) => (
            <g key={i}>
              <line x1={0} x2={larg} y1={y(v)} y2={y(v)} stroke="#161E25" />
              {!ms.some((m) => Math.abs(m.ty - y(v)) < 14) && (
                <text x={larg + 8} y={y(v) + 4} fill="#5B6A75" fontSize={11} fontFamily="Geist Mono">
                  {preco(v)}
                </text>
              )}
            </g>
          ))}
          {faixa && <rect x={0} y={y(faixa.max)} width={larg} height={Math.max(1, y(faixa.min) - y(faixa.max))} fill="rgba(61,214,140,.08)" stroke="rgba(61,214,140,.3)" strokeDasharray="3 3" />}
          {velas.map((k, i) => {
            const up = k.c >= k.o, cor = up ? "#3DD68C" : "#F0605D", xc = x(i) + larg / N / 2;
            return (
              <g key={i}>
                <line x1={xc} x2={xc} y1={y(Math.min(k.h, hi))} y2={y(Math.max(k.l, lo))} stroke={cor} />
                <rect x={xc - cw / 2} y={y(Math.max(k.o, k.c))} width={cw} height={Math.max(1, Math.abs(y(k.o) - y(k.c)))} fill={cor} />
              </g>
            );
          })}
          {ms.map(({ m, ty }, i) => (
            <g key={i}>
              <line x1={0} x2={larg} y1={y(m.v)} y2={y(m.v)} stroke={m.cor} strokeDasharray="2 4" opacity={0.8} />
              <rect x={larg + 2} y={ty - 9} width={pr - 4} height={18} rx={3} fill={m.cor} />
              <text x={larg + 8} y={ty + 4} fill={m.tc ?? "#06120C"} fontSize={11} fontWeight={600} fontFamily="Geist Mono">
                {m.txt} {preco(m.v)}
              </text>
            </g>
          ))}
          {datas.map((i) => (
            <text key={i} x={x(i)} y={H - 6} fill="#5B6A75" fontSize={11} textAnchor="middle">
              {new Date(velas[i].t * 1000).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
            </text>
          ))}
          {foco && <line x1={x(foco.i) + larg / N / 2} x2={x(foco.i) + larg / N / 2} y1={pt} y2={H - pb} stroke="rgba(232,238,242,.3)" />}
          <rect
            x={0}
            y={0}
            width={larg}
            height={H}
            fill="transparent"
            onPointerMove={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              const i = Math.max(0, Math.min(N - 1, Math.floor(((e.clientX - b.left) / b.width) * N)));
              setFoco({ i, x: e.clientX, y: e.clientY });
            }}
            onPointerLeave={() => setFoco(null)}
          />
        </svg>
      )}
      {k && foco && (
        <div className="tip on" style={{ left: Math.min(foco.x + 14, (typeof window !== "undefined" ? window.innerWidth : 9999) - 190), top: foco.y - 120 }}>
          <div className="r"><span>{data(k.t)}</span></div>
          <div className="r"><span>Abertura</span><b>{preco(k.o)}</b></div>
          <div className="r"><span>Máxima</span><b>{preco(k.h)}</b></div>
          <div className="r"><span>Mínima</span><b>{preco(k.l)}</b></div>
          <div className="r"><span>Fechamento</span><b>{preco(k.c)}</b></div>
        </div>
      )}
    </div>
  );
}
