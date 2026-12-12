import { useEffect, useRef, useState } from "react";
import { sinal } from "~/lib/formato";

export type BarraDia = { dia: string; taxas: number; moedas: number; gas: number; total: number };

const COR_TAXAS = "#3AA8E8";
const COR_MOEDAS = "#F08A3C";
const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/**
 * Duas barras por dia, a partir do zero: taxas (sempre para cima) e moedas (sobe ou desce).
 * Um eixo só, em dólar. Passar o mouse (ou tocar) mostra o dia inteiro.
 */
export function BarrasDia({ dias, altura = 220 }: { dias: BarraDia[]; altura?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [foco, setFoco] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const H = altura, pl = 64, pt = 10, pb = 24, N = dias.length;
  const vals = dias.flatMap((d) => [d.taxas, d.moedas, 0]);
  let hi = Math.max(...vals), lo = Math.min(...vals);
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.1;
  hi += pad;
  lo -= lo < 0 ? pad : 0;
  const larg = Math.max(1, W - pl);
  const y = (v: number) => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  const passo = larg / Math.max(N, 1);
  const bw = Math.max(2, Math.min(14, (passo - 6) / 2));
  const grade = Array.from({ length: 5 }, (_, k) => lo + ((hi - lo) * k) / 4);
  const cadaData = Math.max(1, Math.ceil(N / Math.max(2, Math.floor(larg / 56))));
  const barra = (x: number, v: number, cor: string) => {
    const y0 = y(0), y1 = y(v);
    const h = Math.max(1, Math.abs(y1 - y0));
    // ponta arredondada só no lado de fora; a base fica reta, presa no zero
    const r = Math.min(4, h, bw / 2);
    const topo = v >= 0 ? y1 : y0;
    const d =
      v >= 0
        ? `M${x},${y0} V${topo + r} Q${x},${topo} ${x + r},${topo} H${x + bw - r} Q${x + bw},${topo} ${x + bw},${topo + r} V${y0} Z`
        : `M${x},${y0} V${y1 - r} Q${x},${y1} ${x + r},${y1} H${x + bw - r} Q${x + bw},${y1} ${x + bw},${y1 - r} V${y0} Z`;
    return <path d={d} fill={cor} />;
  };
  const f = foco !== null ? dias[foco] : null;

  return (
    <div ref={box} style={{ position: "relative" }}>
      <div className="leg" aria-hidden="true">
        <span><i style={{ background: COR_TAXAS }} />Taxas</span>
        <span><i style={{ background: COR_MOEDAS }} />Subida e descida das moedas</span>
      </div>
      {W > 0 && N > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: H }} role="img" aria-label="Ganhos por dia: taxas e variação das moedas">
          {grade.map((g, i) => (
            <g key={i}>
              <line x1={pl} x2={W} y1={y(g)} y2={y(g)} stroke="rgba(255,255,255,.05)" />
              <text x={pl - 8} y={y(g) + 4} fill="#5B6A75" fontSize={11} textAnchor="end" fontFamily="Geist Mono">{sinal(g, Math.abs(hi - lo) < 5 ? 2 : 0).replace("US$ ", "")}</text>
            </g>
          ))}
          <line x1={pl} x2={W} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,.22)" />
          {dias.map((d, i) => {
            const x0 = pl + i * passo + (passo - (bw * 2 + 2)) / 2;
            return (
              <g key={d.dia} opacity={foco === null || foco === i ? 1 : 0.45}>
                {barra(x0, d.taxas, COR_TAXAS)}
                {barra(x0 + bw + 2, d.moedas, COR_MOEDAS)}
                {i % cadaData === 0 && <text x={pl + i * passo + passo / 2} y={H - 6} fill="#5B6A75" fontSize={11} textAnchor="middle">{dm(d.dia)}</text>}
                <rect
                  x={pl + i * passo}
                  y={0}
                  width={passo}
                  height={H}
                  fill="transparent"
                  onMouseEnter={() => setFoco(i)}
                  onMouseLeave={() => setFoco(null)}
                  onClick={() => setFoco(foco === i ? null : i)}
                />
              </g>
            );
          })}
        </svg>
      )}
      {f && foco !== null && (
        <div className="dica-dia" style={{ left: Math.min(Math.max(pl + foco * passo + passo / 2, 110), W - 110) }} role="status">
          <b>{dm(f.dia)}</b>
          <div><span><i style={{ background: COR_TAXAS }} />Taxas</span><b className="up">{sinal(f.taxas)}</b></div>
          <div><span><i style={{ background: COR_MOEDAS }} />Moedas</span><b className={f.moedas >= 0 ? "up" : "down"}>{sinal(f.moedas)}</b></div>
          <div><span>Gás</span><b>{sinal(-f.gas)}</b></div>
          <div className="t"><span>Total do dia</span><b className={f.total >= 0 ? "up" : "down"}>{sinal(f.total)}</b></div>
        </div>
      )}
    </div>
  );
}
