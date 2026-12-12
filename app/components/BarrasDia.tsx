import { useEffect, useRef, useState } from "react";
import { sinal } from "~/lib/formato";

export type Ponto = { dia: string; v: number | null; estimado?: boolean };

const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/**
 * Uma série por dia, em barras a partir do zero (um eixo só, em dólar).
 * Dia sem medição fica vazio; dia estimado fica com a barra mais clara.
 * Passar o mouse (ou tocar) mostra o valor do dia.
 */
export function BarrasDia({ pontos, cor, rotulo, altura = 150 }: { pontos: Ponto[]; cor: (v: number) => string; rotulo: string; altura?: number }) {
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

  const H = altura, pl = 52, pt = 8, pb = 20, N = pontos.length;
  const vals = pontos.map((p) => p.v ?? 0).concat(0);
  let hi = Math.max(...vals), lo = Math.min(...vals);
  if (hi - lo < 0.01) hi = lo + 1;
  const pad = (hi - lo) * 0.12;
  if (hi > 0) hi += pad;
  if (lo < 0) lo -= pad;
  const larg = Math.max(1, W - pl);
  const y = (v: number) => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  const passo = larg / Math.max(N, 1);
  const bw = Math.max(2, Math.min(16, passo - 3));
  const cadaData = Math.max(1, Math.ceil(N / Math.max(2, Math.floor(larg / 44))));
  const casas = hi - lo < 5 ? 2 : 0;
  const marcas = lo < 0 && hi > 0 ? [lo, 0, hi] : [lo, (lo + hi) / 2, hi];
  const f = foco !== null ? pontos[foco] : null;

  const barra = (x: number, v: number, fill: string, opac: number) => {
    const y0 = y(0), y1 = y(v);
    const h = Math.abs(y1 - y0);
    if (h < 0.5) return <rect x={x} y={y0 - 0.5} width={bw} height={1} fill={fill} opacity={opac} />;
    const r = Math.min(3, h, bw / 2);
    const d =
      v >= 0
        ? `M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + bw - r} Q${x + bw},${y1} ${x + bw},${y1 + r} V${y0} Z`
        : `M${x},${y0} V${y1 - r} Q${x},${y1} ${x + r},${y1} H${x + bw - r} Q${x + bw},${y1} ${x + bw},${y1 - r} V${y0} Z`;
    return <path d={d} fill={fill} opacity={opac} />;
  };

  return (
    <div ref={box} style={{ position: "relative" }}>
      {W > 0 && N > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: H }} role="img" aria-label={`${rotulo} por dia`}>
          {marcas.map((g, i) => (
            <g key={i}>
              <line x1={pl} x2={W} y1={y(g)} y2={y(g)} stroke={g === 0 ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.05)"} />
              <text x={pl - 6} y={y(g) + 4} fill="#5B6A75" fontSize={10.5} textAnchor="end" fontFamily="Geist Mono">{sinal(g, casas).replace("US$ ", "")}</text>
            </g>
          ))}
          {pontos.map((p, i) => {
            const x = pl + i * passo + (passo - bw) / 2;
            return (
              <g key={p.dia}>
                {p.v !== null && barra(x, p.v, cor(p.v), (p.estimado ? 0.55 : 1) * (foco === null || foco === i ? 1 : 0.5))}
                {i % cadaData === 0 && <text x={pl + i * passo + passo / 2} y={H - 5} fill="#5B6A75" fontSize={10.5} textAnchor="middle">{p.dia.slice(8, 10)}</text>}
                <rect x={pl + i * passo} y={0} width={passo} height={H} fill="transparent" onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)} onClick={() => setFoco(foco === i ? null : i)} />
              </g>
            );
          })}
        </svg>
      )}
      {f && foco !== null && (
        <div className="dica-dia" style={{ left: Math.min(Math.max(pl + foco * passo + passo / 2, 80), W - 80) }} role="status">
          <b>{dm(f.dia)}{f.estimado ? " · estimado" : ""}</b>
          <div><span>{rotulo}</span><b className={f.v === null ? "" : f.v >= 0 ? "up" : "down"}>{f.v === null ? "sem pools" : sinal(f.v)}</b></div>
        </div>
      )}
    </div>
  );
}
