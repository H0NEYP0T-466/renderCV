import type { TemplateConfig } from '../../types';

// PDF points: A4, roughly 10 mm margins and 11 pt serif body type.
export const modernConfig: TemplateConfig = {
  name: 'Classic',
  description: 'Compact single-column résumé with serif type and black section rules',
  accentColor: '#2563eb',
  fontFamily: 'Liberation Serif',
  fontSize: { base: 11, header: 22, section: 11, body: 11 },
  layout: 'single-column',
  sidebarWidth: '0%',
};
