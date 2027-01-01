import { Download, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { type DragEvent, type ReactNode, useRef, useState } from 'react';
import { toast } from 'sonner';
import { cx, Spinner } from './ui';

export const SHEET_ACCEPT = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';

/** Saves a Blob through the browser's download prompt. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TemplateButton({
  fetch,
  filename,
  label = 'Download template',
}: {
  fetch: () => Promise<Blob>;
  filename: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          saveBlob(await fetch(), filename);
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'Could not download the template');
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner /> : <Download className="size-4" />} {label}
    </button>
  );
}

/** Drop zone for one .xlsx or .csv file. */
export function SheetDrop({
  onFile,
  busy,
  file,
  compact,
  note = '.xlsx or .csv, up to 2,000 rows',
}: {
  onFile: (f: File) => void;
  busy?: boolean;
  file?: File | null;
  compact?: boolean;
  note?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) {
      toast.error(
        /\.xls$/i.test(f.name)
          ? 'Save the sheet as .xlsx (Excel Workbook) or .csv first'
          : 'Choose an .xlsx or .csv file',
      );
      return;
    }
    onFile(f);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  };
  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cx(
        'flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition',
        compact ? 'gap-1 px-4 py-5' : 'gap-2 px-6 py-10',
        dragging ? 'border-gold-400 bg-gold-50' : 'border-ink-200 bg-white hover:border-gold-300 hover:bg-gold-50/40',
      )}
    >
      <input
        ref={input}
        type="file"
        accept={SHEET_ACCEPT}
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <span className="flex size-11 items-center justify-center rounded-2xl bg-gold-50 text-gold-600">
        {busy ? (
          <Spinner className="size-5" />
        ) : file ? (
          <FileSpreadsheet className="size-5" />
        ) : (
          <UploadCloud className="size-5" />
        )}
      </span>
      <span className="text-sm font-medium text-ink-900">
        {busy ? 'Checking every row…' : file ? file.name : 'Drop your Excel or CSV file here'}
      </span>
      <span className="text-xs text-ink-500">{file && !busy ? 'Click to choose another file' : note}</span>
    </button>
  );
}

const SHOW_ROWS = 200;
/** Product sheets have no row limit; the server works through them in batches. */
export const PRODUCT_SHEET_NOTE = '.xlsx or .csv, any number of products, up to 50 MB';

/**
 * The first rows of a long list, and a button for more: thousands at once make the page slow.
 * Starts again from the top when `of` changes.
 */
export function useLongList<T>(rows: T[], of: unknown): [T[], ReactNode] {
  const [state, setState] = useState({ of, count: SHOW_ROWS });
  const count = state.of === of ? state.count : SHOW_ROWS;
  const n = (v: number) => v.toLocaleString('en-IN');
  return [
    rows.slice(0, count),
    rows.length > count && (
      <div className="flex items-center justify-center gap-3 py-4 text-sm text-ink-500">
        Showing {n(count)} of {n(rows.length)}
        <button type="button" className="btn-secondary" onClick={() => setState({ of, count: count + SHOW_ROWS })}>
          Show more
        </button>
      </div>
    ),
  ];
}

/** Errors and warnings for one row. */
export function RowIssues({ errors, warnings }: { errors: string[]; warnings: string[] }) {
  if (!errors.length && !warnings.length) return <span className="text-xs text-emerald-600">Ready</span>;
  return (
    <ul className="space-y-0.5 text-xs">
      {errors.map((e) => (
        <li key={e} className="text-red-600">
          {e}
        </li>
      ))}
      {warnings.map((w) => (
        <li key={w} className="text-amber-600">
          {w}
        </li>
      ))}
    </ul>
  );
}
