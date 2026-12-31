import { ROW_LABELS, ROW_NAMES } from '../data/profiles';

interface KeyboardRowSelectorProps {
  focusRow: number;
  showSpacebar: boolean;
  onFocusRowChange: (row: number) => void;
}

interface MiniKeyDef {
  label?: string;
  units: number;
}

const KEYBOARD_ROWS: { rowIdx: number; keys: MiniKeyDef[] }[] = [
  {
    rowIdx: 0,
    keys: [
      { label: 'Esc', units: 1.2 },
      { units: 0.4 },
      { label: 'F1', units: 1 },
      { label: 'F2', units: 1 },
      { label: 'F3', units: 1 },
      { label: 'F4', units: 1 },
      { units: 0.35 },
      { label: 'F5', units: 1 },
      { label: 'F6', units: 1 },
      { label: 'F7', units: 1 },
      { label: 'F8', units: 1 },
      { units: 0.35 },
      { label: 'F9', units: 1 },
      { label: 'F10', units: 1 },
      { label: 'F11', units: 1 },
      { label: 'F12', units: 1 },
    ],
  },
  {
    rowIdx: 1,
    keys: [
      { label: '`', units: 1 },
      { label: '1', units: 1 },
      { label: '2', units: 1 },
      { label: '3', units: 1 },
      { label: '4', units: 1 },
      { label: '5', units: 1 },
      { label: '6', units: 1 },
      { label: '7', units: 1 },
      { label: '8', units: 1 },
      { label: '9', units: 1 },
      { label: '0', units: 1 },
      { label: '-', units: 1 },
      { label: '=', units: 1 },
      { label: '⌫', units: 2 },
    ],
  },
  {
    rowIdx: 2,
    keys: [
      { label: 'Tab', units: 1.5 },
      { label: 'Q', units: 1 },
      { label: 'W', units: 1 },
      { label: 'E', units: 1 },
      { label: 'R', units: 1 },
      { label: 'T', units: 1 },
      { label: 'Y', units: 1 },
      { label: 'U', units: 1 },
      { label: 'I', units: 1 },
      { label: 'O', units: 1 },
      { label: 'P', units: 1 },
      { label: '[', units: 1 },
      { label: ']', units: 1 },
      { label: '\\', units: 1.5 },
    ],
  },
  {
    rowIdx: 3,
    keys: [
      { label: 'Caps', units: 1.75 },
      { label: 'A', units: 1 },
      { label: 'S', units: 1 },
      { label: 'D', units: 1 },
      { label: 'F', units: 1 },
      { label: 'G', units: 1 },
      { label: 'H', units: 1 },
      { label: 'J', units: 1 },
      { label: 'K', units: 1 },
      { label: 'L', units: 1 },
      { label: ';', units: 1 },
      { label: "'", units: 1 },
      { label: '↵', units: 2.25 },
    ],
  },
  {
    rowIdx: 4,
    keys: [
      { label: 'Shift', units: 2.25 },
      { label: 'Z', units: 1 },
      { label: 'X', units: 1 },
      { label: 'C', units: 1 },
      { label: 'V', units: 1 },
      { label: 'B', units: 1 },
      { label: 'N', units: 1 },
      { label: 'M', units: 1 },
      { label: ',', units: 1 },
      { label: '.', units: 1 },
      { label: '/', units: 1 },
      { label: 'Shift', units: 2.75 },
    ],
  },
  {
    rowIdx: 5,
    keys: [
      { label: 'Ctrl', units: 1.25 },
      { label: 'Win', units: 1.25 },
      { label: 'Alt', units: 1.25 },
      { label: 'Space', units: 6.25 },
      { label: 'Alt', units: 1.25 },
      { label: 'Fn', units: 1.25 },
      { label: 'Ctrl', units: 2.5 },
    ],
  },
];

export function KeyboardRowSelector({
  focusRow,
  showSpacebar,
  onFocusRowChange,
}: KeyboardRowSelectorProps) {
  const rows = showSpacebar ? KEYBOARD_ROWS : KEYBOARD_ROWS.slice(0, 5);

  return (
    <div className="px-3.5 py-2 border-b border-white/[0.08] bg-[#0c0f16] space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-medium text-[#758098]">Spec Row</span>
        <span className="text-[10px] font-mono tabular-nums text-[#8bbef8] truncate">
          {ROW_NAMES[focusRow]}
        </span>
      </div>

      <div
        className="p-1.5 rounded-lg bg-[#080a0f] border border-white/[0.08] space-y-[3px]"
        role="radiogroup"
        aria-label="Select keyboard row to inspect specs"
      >
        {rows.map(({ rowIdx, keys }) => {
          const active = focusRow === rowIdx;
          return (
            <button
              key={rowIdx}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onFocusRowChange(rowIdx)}
              title={`Inspect ${ROW_NAMES[rowIdx]}`}
              className={`group w-full flex items-center gap-1 rounded-[5px] px-1 py-[2px] transition-colors cursor-pointer ${
                active
                  ? 'bg-[#5da9ff]/16 ring-1 ring-[#5da9ff]/50'
                  : 'hover:bg-white/[0.05]'
              }`}
            >
              <span
                className={`w-6 text-left text-[9px] font-mono font-semibold shrink-0 transition-colors ${
                  active ? 'text-[#8ac4ff]' : 'text-[#66718a] group-hover:text-[#b4bfd6]'
                }`}
              >
                {ROW_LABELS[rowIdx]}
              </span>

              <div className="flex-1 flex items-center gap-[2px]">
                {keys.map((k, kIdx) => {
                  if (!k.label) {
                    return <span key={kIdx} style={{ flex: k.units }} />;
                  }
                  return (
                    <span
                      key={kIdx}
                      style={{ flex: k.units }}
                      className={`h-[13px] rounded-[2.5px] flex items-center justify-center text-[7px] font-mono leading-none overflow-hidden transition-colors border ${
                        active
                          ? 'bg-[#2a4973] border-[#6cb5ff]/55 text-[#eef6ff] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                          : 'bg-[#171c28] border-white/[0.08] text-[#78839c] group-hover:bg-[#1e2536] group-hover:text-[#b6c0d6]'
                      }`}
                    >
                      {k.label}
                    </span>
                  );
                })}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
