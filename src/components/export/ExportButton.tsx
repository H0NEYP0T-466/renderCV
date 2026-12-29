import { Download } from 'lucide-react';
import { useResume } from '../../context/ResumeContext';
import { useResumePdf } from '../../context/ResumePdfContext';
import './ExportButton.css';

export function ExportButton() {
  const { state } = useResume();
  const { blob, pending, error } = useResumePdf();
  const handleExport = () => {
    if (!blob || pending || error) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const name = state.data.header.name.trim() || 'resume';
    link.href = url;
    link.download = name.replace(/[^a-zA-Z0-9_-]+/g, '_') + '_Resume.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  return (
    <button onClick={handleExport} disabled={!blob || pending || !!error} className="export-btn" aria-label="Export resume as PDF">
      <Download size={16} />
      <span className="export-btn__label">{pending ? 'Preparing PDF…' : 'Export PDF'}</span>
    </button>
  );
}
