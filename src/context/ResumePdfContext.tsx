import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { pdf } from '@react-pdf/renderer';
import { useResume } from './ResumeContext';
import { ResumeDocument } from '../templates/modern/ResumeDocument';
import type { ResumeData, SectionConfig } from '../types';

type PdfResult = { data: ResumeData; sections: SectionConfig[]; blob: Blob | null; error: string | null };
const ResumePdfContext = createContext<{ blob: Blob | null; pending: boolean; error: string | null } | null>(null);

export function ResumePdfProvider({ children }: { children: ReactNode }) {
  const { state: { data, sections } } = useResume();
  const [result, setResult] = useState<PdfResult | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let obsolete = false;
    const timer = window.setTimeout(() => {
      queue.current = queue.current.catch(() => {}).then(async () => {
        if (obsolete) return;
        try {
          const blob = await pdf(<ResumeDocument data={data} sections={sections} />).toBlob();
          if (!obsolete) setResult({ data, sections, blob, error: null });
        } catch (error) {
          if (!obsolete) setResult({ data, sections, blob: null, error: error instanceof Error ? error.message : 'Could not render the résumé.' });
        }
      });
    }, 220);
    return () => { obsolete = true; window.clearTimeout(timer); };
  }, [data, sections]);

  const pending = !result || result.data !== data || result.sections !== sections;
  return <ResumePdfContext.Provider value={{
    blob: result?.blob ?? null,
    error: pending ? null : result?.error ?? null,
    pending,
  }}>{children}</ResumePdfContext.Provider>;
}

// The provider and its consumer hook intentionally share one context module.
// eslint-disable-next-line react-refresh/only-export-components
export function useResumePdf() {
  const value = useContext(ResumePdfContext);
  if (!value) throw new Error('useResumePdf must be used within ResumePdfProvider');
  return value;
}
