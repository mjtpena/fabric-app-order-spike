import { useMemo } from 'react';

import { useThemeColors } from '@x10/shared/ui';

import { computeDayLoad, dayKey, effectiveStatus, formatDayShort, workContent } from '../domain/rules';
import type { DayCapacity, MenuItem, Preorder, PreorderLine } from '../model';

export type SpikeLens = 'oven' | 'decor' | 'pack' | 'status' | 'value';
export type SpikeRole = 'baker' | 'customer';

interface OrderSpikeSvgProps {
  capacities: DayCapacity[];
  orders: Preorder[];
  linesByOrder: Map<string, PreorderLine[]>;
  menuById: Map<string, MenuItem>;
  now: Date;
  lens: SpikeLens;
  role: SpikeRole;
  focusedId: string | null;
  onSelect: (id: string | null) => void;
}

const VB_W = 1040;
const VB_H = 620;
const COUNTER_Y = 518;
const SPIKE_TOP_Y = 148;

export function OrderSpikeSvg({
  capacities,
  orders,
  linesByOrder,
  menuById,
  now,
  lens,
  role,
  focusedId,
  onSelect,
}: OrderSpikeSvgProps) {
  const { dark } = useThemeColors();

  const sortedCaps = useMemo(
    () => [...capacities].sort((a, b) => new Date(a.day).getTime() - new Date(b.day).getTime()).slice(0, 10),
    [capacities],
  );

  // Palette: warm heat-lamp brass, brushed steel counter, parchment chits, magenta accent stamp
  const bg = dark ? '#161114' : '#f7f2ed';
  const shelfBg = dark ? '#221a1e' : '#eadfd4';
  const counterTop = dark ? '#342c30' : '#d6cbc1';
  const counterEdge = dark ? '#4a3f45' : '#b8aba0';
  const brass = dark ? '#eab308' : '#b45309';
  const brassHi = dark ? '#fde047' : '#d97706';
  const paper = dark ? '#f4ede4' : '#fffdf9';
  const paperStub = dark ? 'rgba(244,237,228,0.22)' : 'rgba(180,165,150,0.28)';
  const ink = '#241c1a';
  const labelFg = dark ? '#f3ece6' : '#261d1b';
  const mutedFg = dark ? '#a69690' : '#6e5f59';
  const accent = dark ? '#e879f9' : '#c026d3';

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className="h-full w-full select-none"
      role="img"
      aria-label="Bakery heat-lamp pass-through counter with ten brass order spikes"
      data-testid="order-spike-svg"
      onClick={() => onSelect(null)}
    >
      <defs>
        <linearGradient id="os-heatlamp" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={dark ? '#f59e0b' : '#f59e0b'} stopOpacity={dark ? 0.24 : 0.14} />
          <stop offset="60%" stopColor={dark ? '#e879f9' : '#c026d3'} stopOpacity={dark ? 0.06 : 0.04} />
          <stop offset="100%" stopColor={bg} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="os-steel" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={counterTop} />
          <stop offset="100%" stopColor={counterEdge} />
        </linearGradient>
      </defs>

      {/* Backdrop + heat-lamp glow */}
      <rect x={0} y={0} width={VB_W} height={VB_H} fill={bg} />
      <rect x={0} y={0} width={VB_W} height={360} fill="url(#os-heatlamp)" />

      {/* Overhead brushed-steel pass-through heat-lamp hood */}
      <rect x={28} y={24} width={VB_W - 56} height={24} rx={6} fill={shelfBg} stroke={counterEdge} strokeWidth={1.2} />
      {[160, 380, 620, 860].map((lx) => (
        <g key={lx}>
          <rect x={lx - 36} y={44} width={72} height={6} rx={3} fill={brassHi} opacity={dark ? 0.85 : 0.7} />
        </g>
      ))}

      {/* Stainless counter shelf */}
      <rect x={16} y={COUNTER_Y} width={VB_W - 32} height={74} rx={8} fill="url(#os-steel)" stroke={counterEdge} />
      <line x1={24} y1={COUNTER_Y + 2} x2={VB_W - 24} y2={COUNTER_Y + 2} stroke={paper} opacity={0.35} />

      {/* Ten brass ticket spikes */}
      {sortedCaps.map((cap, idx) => {
        const dk = dayKey(cap.day);
        const cx = 74 + idx * 98;
        const load = computeDayLoad(dk, orders, linesByOrder, menuById, now);

        const capMin =
          lens === 'decor' ? cap.decorMin : lens === 'pack' ? cap.packMin : cap.ovenMin;
        const usedMin =
          lens === 'decor' ? load.decorUsed : lens === 'pack' ? load.packUsed : load.ovenUsed;
        const pct = capMin > 0 ? Math.round((usedMin / capMin) * 100) : 0;

        // Scale spike ruler so 100% capacity = 260px height
        const rulerH = 260;
        const pxPerMin = capMin > 0 ? rulerH / capMin : 1;

        let cursorY = COUNTER_Y - 12;

        return (
          <g key={cap.id} data-testid={`spike-day-${dk}`} data-used-min={usedMin} data-cap-min={capMin}>
            {/* Brass base + vertical spike */}
            <ellipse cx={cx} cy={COUNTER_Y} rx={22} ry={6} fill={brass} />
            <line x1={cx} y1={COUNTER_Y - 2} x2={cx} y2={SPIKE_TOP_Y} stroke={brassHi} strokeWidth={3} strokeLinecap="round" />
            <circle cx={cx} cy={SPIKE_TOP_Y} r={3} fill={brassHi} />

            {/* Capacity ruler tick at 100% */}
            <line
              x1={cx - 34}
              y1={COUNTER_Y - 12 - rulerH}
              x2={cx + 34}
              y2={COUNTER_Y - 12 - rulerH}
              stroke={pct >= 90 ? accent : mutedFg}
              strokeWidth={1.2}
              strokeDasharray="3 3"
            />

            {role === 'customer' ? (
              /* Customer view: show only free space where a slot is available */
              <g>
                <rect
                  x={cx - 32}
                  y={COUNTER_Y - 12 - rulerH}
                  width={64}
                  height={Math.max(8, rulerH - Math.min(rulerH, usedMin * pxPerMin))}
                  rx={4}
                  fill={accent}
                  fillOpacity={0.18}
                  stroke={accent}
                  strokeWidth={1.4}
                  strokeDasharray="4 3"
                />
                <text
                  x={cx}
                  y={COUNTER_Y - 12 - rulerH + 18}
                  textAnchor="middle"
                  fill={labelFg}
                  fontSize={10}
                  fontWeight={600}
                  fontFamily="monospace"
                >
                  {Math.max(0, capMin - usedMin)}m free
                </text>
              </g>
            ) : (
              /* Baker view: impaled paper order chits stacked in due-time order */
              <g>
                {load.activeOrders.map((o) => {
                  const wc = workContent(linesByOrder.get(o.id) ?? [], menuById);
                  const mins =
                    lens === 'decor' ? wc.decorMin : lens === 'pack' ? wc.packMin : wc.ovenMin;
                  const h = Math.max(18, Math.round(mins * pxPerMin));
                  const yTop = cursorY - h;
                  cursorY = yTop - 3;

                  const st = effectiveStatus(o, now);
                  const isFocused = focusedId === o.id;
                  const unpaid = o.status === 'confirmed' && !o.depositPaid;
                  const stampColor = unpaid ? '#d97706' : o.status === 'ready' ? '#16a34a' : accent;

                  return (
                    <g
                      key={o.id}
                      className="cursor-pointer"
                      data-testid={`ticket-${o.id}`}
                      data-ticket-min={mins}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(o.id);
                      }}
                    >
                      <rect
                        x={cx - 35}
                        y={yTop}
                        width={70}
                        height={h}
                        rx={2}
                        fill={paper}
                        stroke={isFocused ? accent : '#c7bbb0'}
                        strokeWidth={isFocused ? 2.2 : 1}
                      />
                      {/* Spike pinhole */}
                      <circle cx={cx} cy={yTop + 5} r={2} fill={brass} />
                      {/* Customer & metric */}
                      <text
                        x={cx - 30}
                        y={yTop + Math.min(h - 4, 15)}
                        fill={ink}
                        fontSize={8.5}
                        fontWeight={600}
                      >
                        {o.customerName.split(' ')[0]}
                      </text>
                      <text
                        x={cx + 30}
                        y={yTop + Math.min(h - 4, 15)}
                        textAnchor="end"
                        fill={stampColor}
                        fontSize={8.5}
                        fontWeight={700}
                        fontFamily="monospace"
                      >
                        {lens === 'value' ? `$${Math.round(o.total)}` : `${mins}m`}
                      </text>
                      {h >= 28 && (
                        <text
                          x={cx}
                          y={yTop + h - 5}
                          textAnchor="middle"
                          fill={stampColor}
                          fontSize={7.5}
                          fontWeight={700}
                          letterSpacing="0.06em"
                        >
                          {unpaid ? 'DEPOSIT DUE' : st.toUpperCase()}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Pale ticket stubs for released capacity (unpaid > 24h) */}
                {load.releasedOrders.map((o) => {
                  const yTop = cursorY - 16;
                  cursorY = yTop - 3;
                  return (
                    <g key={o.id} data-testid={`stub-${o.id}`}>
                      <rect
                        x={cx - 32}
                        y={yTop}
                        width={64}
                        height={15}
                        rx={2}
                        fill={paperStub}
                        stroke={mutedFg}
                        strokeDasharray="3 2"
                      />
                      <text x={cx} y={yTop + 10.5} textAnchor="middle" fill={mutedFg} fontSize={7.5} fontFamily="monospace">
                        RELEASED
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Day label + capacity meter on stainless counter front */}
            <text x={cx} y={COUNTER_Y + 24} textAnchor="middle" fill={labelFg} fontSize={10.5} fontWeight={600}>
              {formatDayShort(cap.day).split(',')[0]}
            </text>
            <text x={cx} y={COUNTER_Y + 38} textAnchor="middle" fill={mutedFg} fontSize={9.5}>
              {formatDayShort(cap.day).split(',')[1]?.trim()}
            </text>
            <text
              x={cx}
              y={COUNTER_Y + 55}
              textAnchor="middle"
              fill={pct >= 90 ? accent : labelFg}
              fontSize={10}
              fontWeight={700}
              fontFamily="monospace"
            >
              {usedMin}/{capMin}m ({pct}%)
            </text>
          </g>
        );
      })}
    </svg>
  );
}
