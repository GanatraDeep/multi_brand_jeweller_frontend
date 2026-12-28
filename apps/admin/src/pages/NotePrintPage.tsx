import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { useParams } from 'react-router';
import { NoteDocument } from '../components/accounting/NoteDocument';
import { ErrorText, Skeleton } from '../components/ui';
import { api } from '../lib/api';

/** A credit or debit note on its own page, ready to print. */
export function NotePrintPage() {
  const { id } = useParams();
  const note = useQuery({ queryKey: ['books', 'note', id], queryFn: () => api.accounting.note(id!) });
  return (
    <div className="min-h-screen bg-ink-100 py-8 print:bg-white print:py-0">
      <style>{'@page { size: A4; margin: 12mm; }'}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end px-4 print:hidden">
        <button type="button" className="btn-gold" onClick={() => window.print()} disabled={!note.data}>
          <Printer className="size-4" /> Print or save as PDF
        </button>
      </div>
      <div className="mx-auto max-w-[210mm]">
        <ErrorText error={note.error} />
        {note.isPending && <Skeleton className="h-[200mm] w-full" />}
        {note.data && (
          <div className="shadow-pop print:shadow-none">
            <NoteDocument note={note.data} />
          </div>
        )}
      </div>
    </div>
  );
}
