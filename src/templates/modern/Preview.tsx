import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useResumePdf } from '../../context/ResumePdfContext';
import './Preview.css';

GlobalWorkerOptions.workerSrc = workerUrl;

function PdfPage({ document, number }: { document: PDFDocumentProxy; number: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let canceled = false;
    let cancelRender: (() => void) | undefined;
    const canvas = canvasRef.current;
    void document.getPage(number).then(page => {
      if (canceled || !canvas) return;
      const viewport = page.getViewport({ scale: 1.8 });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const task = page.render({ canvas, viewport });
      cancelRender = () => task.cancel();
      return task.promise;
    }).catch(error => {
      if (!canceled && error?.name !== 'RenderingCancelledException') console.error('PDF preview page:', error);
    });
    return () => { canceled = true; cancelRender?.(); };
  }, [document, number]);
  return <div className="preview-page"><canvas ref={canvasRef} role="img" aria-label={'Résumé, page ' + number} /></div>;
}

export function ModernPreview() {
  const { blob, pending, error } = useResumePdf();
  const [loaded, setLoaded] = useState<{ source: Blob; document: PDFDocumentProxy } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    let canceled = false;
    let destroy: (() => void) | undefined;
    void blob.arrayBuffer().then(buffer => {
      if (canceled) return;
      const loading = getDocument({ data: new Uint8Array(buffer) });
      destroy = () => { void loading.destroy().catch(() => {}); };
      return loading.promise.then(document => {
        if (!canceled) {
          setFailure(null);
          setLoaded({ source: blob, document });
        }
      });
    }).catch(err => {
      if (!canceled) setFailure(err instanceof Error ? err.message : 'Unable to display the PDF.');
    });
    return () => { canceled = true; destroy?.(); };
  }, [blob]);
  const current = loaded?.source === blob ? loaded.document : null;
  return <div className="preview-pages">
    <div className="preview-status" role="status">
      <span className="preview-label">CLASSIC · A4</span>
      <span>{error || failure ? 'Preview error' : pending || !current ? 'Updating preview…' : `${current.numPages} page${current.numPages === 1 ? '' : 's'} · PDF preview`}</span>
    </div>
    {error || failure ? <div className="preview-error" role="alert">{error || failure}</div> : null}
    {current && Array.from({ length: current.numPages }, (_, i) => <PdfPage key={i} document={current} number={i + 1} />)}
    {!current && !error && !failure ? <div className="preview-page preview-placeholder">Preparing your résumé…</div> : null}
  </div>;
}
