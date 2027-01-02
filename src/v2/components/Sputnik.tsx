import { Icon } from "./bits";

/** The assistant. The mood is in the eyes and the antennas, and `label` says it in words. */
const UP = ["M80 66 L26 30 M66 88 L10 72 M64 120 L10 134 M84 152 L44 188", [[26, 30], [10, 72], [10, 134], [44, 188]]] as const;
const DOWN = ["M80 66 Q46 46 24 70 M66 88 Q34 82 13 110 M64 120 Q38 126 20 160 M84 152 Q70 174 50 188", [[24, 70], [13, 110], [20, 160], [50, 188]]] as const;
const GOLD = "#F4C430";
const MOODS = {
  news: { label: "Спутник: есть новость", eyes: "M108 91 L108 101 M134 91 L134 101", w: 9, mouth: "M114 111 Q121 117 128 111", light: GOLD },
  think: { label: "Спутник думает", eyes: "M112 88 L112 96 M138 88 L138 96", w: 9, mouth: "M116 112 L126 112", light: "#A9A9B4" },
  doubt: { label: "Спутник сомневается", eyes: "M108 95 L108 102 M134 95 L134 102", w: 9, mouth: "M100 84 L114 87 M128 82 L141 78 M114 114 Q121 109 128 114", light: "#E86854" },
  calm: { label: "Спутник спокоен", eyes: "M108 94 L108 100 M134 94 L134 100", w: 9, mouth: "M113 111 Q121 115 129 111", light: GOLD },
  done: { label: "Спутник доволен", eyes: "M101 100 Q108 90 115 100 M127 100 Q134 90 141 100", w: 5, mouth: "M112 109 Q121 119 130 109", light: "#4CAF50" },
  rest: { label: "Спутник отдыхает", eyes: "M101 96 Q108 103 115 96 M127 96 Q134 103 141 96", w: 5, mouth: "M117 111 Q121 113 125 111", light: "#7C87AD" },
};
export type Mood = keyof typeof MOODS;

export function Sputnik({ mood, className = "" }: { mood: Mood; className?: string }) {
  const m = MOODS[mood], [wires, tips] = mood === "rest" ? DOWN : UP;
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={m.label} className={`shrink-0 overflow-visible ${className}`} fill="none" strokeLinecap="round">
      <path d={wires} stroke="var(--wire)" strokeWidth={5} />
      <g fill={m.light} className={mood === "news" || mood === "think" ? "blink" : ""}>{tips.map(([x, y]) => <circle key={y} cx={x} cy={y} r={6.5} />)}</g>
      <circle cx={116} cy={108} r={54} fill="#F9E3BA" />
      <path d="M157.4 142.7 A54 54 0 0 1 62.8 98.6 A70 70 0 0 0 157.4 142.7 Z" fill="#C9A987" />
      <path d="M65.8 128 Q116 146 166.2 128 A54 54 0 0 1 158 142 Q116 160 74 142 A54 54 0 0 1 65.8 128 Z" fill="#D72C2C" />
      <ellipse cx={121} cy={98} rx={39} ry={28} fill="#121828" stroke="#A9A9B4" strokeWidth={4} />
      <path d="M92 88 Q99 76 113 74" stroke="#3A4466" strokeWidth={4} />
      <path d={m.eyes} stroke={GOLD} strokeWidth={m.w} />
      <path d={m.mouth} stroke={GOLD} strokeWidth={3.5} />
    </svg>
  );
}

/** The character on the moon: the big picture of screens where nothing is asked. */
export const OnMoon = ({ mood }: { mood: Mood }) => (
  <div className="relative mx-auto flex h-52 w-full max-w-sm items-end justify-center overflow-hidden">
    <svg viewBox="0 0 380 208" aria-hidden className="absolute inset-0 h-full w-full">
      <circle cx={190} cy={216} r={96} fill="var(--moon)" />
      <path d="M112 176 C136 138 196 130 224 144 C214 168 240 174 222 196 C200 220 160 206 138 226 C108 224 100 198 112 176 Z" fill="var(--moon-2)" />
      <circle cx={250} cy={188} r={11} fill="var(--border)" />
      <g fill={GOLD}><Star x={48} y={44} s={15} /><Star x={330} y={96} s={12} /></g>
      <g fill="var(--wire)"><Star x={92} y={112} s={9} /><Star x={296} y={30} s={9} /></g>
    </svg>
    <Sputnik mood={mood} className="relative mb-4 h-44 w-44" />
  </div>
);

const Star = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s / 100})`} d="M50 0 61 35 98 35 68 57 79 91 50 70 21 91 32 57 2 35 39 35Z" />
);

/** What the assistant says; a touch tells more. */
export const Say = ({ mood, more, onClick, children }: { mood: Mood; more: string; onClick: () => void; children: React.ReactNode }) => (
  <div className="flex items-center gap-3">
    <Sputnik mood={mood} className="h-[92px] w-[92px]" />
    <button type="button" onClick={onClick} className="min-w-0 flex-1 rounded-2xl rounded-bl-[4px] border border-border bg-card px-3.5 py-3 text-left text-base leading-snug hover:border-coral">
      {children}
      <span className="mt-1.5 flex items-center gap-1 text-sm font-bold text-coral">{more}<Icon name="chevron_right" className="!text-lg" /></span>
    </button>
  </div>
);
