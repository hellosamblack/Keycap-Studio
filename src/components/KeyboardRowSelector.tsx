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
    <div className="shrink-0 px-4 py-3 border-b border-ix-line">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <span className="ix-label">Row</span>
        <span className="text-sm truncate">{ROW_NAMES[focusRow]}</span>
      </div>

      <div role="radiogroup" aria-label="Keyboard row to measure">
        {rows.map(({ rowIdx, keys }) => {
          const active = focusRow === rowIdx;
          return (
            <button
              key={rowIdx}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={ROW_NAMES[rowIdx]}
              onClick={() => onFocusRowChange(rowIdx)}
              title={ROW_NAMES[rowIdx]}
              className="group w-full h-5 flex items-center gap-1 cursor-pointer"
            >
              <span
                className={`w-8 text-left text-sm font-mono shrink-0 ${
                  active ? 'text-ix-accent-text' : 'text-ix-ink-muted group-hover:text-ix-ink'
                }`}
              >
                {ROW_LABELS[rowIdx]}
              </span>
              <span className="flex-1 flex items-center gap-[2px]" aria-hidden="true">
                {keys.map((k, kIdx) => (
                  <span
                    key={kIdx}
                    style={{ flex: k.units }}
                    className={`h-4 rounded-[2px] ${
                      !k.label
                        ? ''
                        : active
                        ? 'bg-ix-accent'
                        : 'bg-ix-surface-2 group-hover:bg-ix-line-strong'
                    }`}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
