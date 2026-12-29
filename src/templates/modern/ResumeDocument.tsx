import { Document, Page, Text, View, Link, StyleSheet, Font } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import type { ResumeData, SectionConfig } from '../../types';
import { modernConfig } from './config';
import regular from '../../assets/fonts/LiberationSerif-Regular.ttf?url';
import bold from '../../assets/fonts/LiberationSerif-Bold.ttf?url';

Font.register({
  family: modernConfig.fontFamily,
  fonts: [
    { src: regular, fontWeight: 400 },
    { src: bold, fontWeight: 700 },
  ],
});
// Never introduce extra hyphens in names, technical identifiers or URLs.
Font.registerHyphenationCallback(word => [word]);

interface ResumeDocumentProps {
  data: ResumeData;
  sections: SectionConfig[];
}

const styles = StyleSheet.create({
  page: {
    fontFamily: modernConfig.fontFamily,
    fontSize: 11,
    color: '#000000',
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 28,
    lineHeight: 1.13,
  },
  header: { marginBottom: 0, textAlign: 'center' },
  name: { fontSize: 22, fontWeight: 700, lineHeight: 1.12, marginBottom: 5 },
  subtitle: { fontSize: 11, marginBottom: 5 },
  contacts: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
    alignItems: 'center', rowGap: 2, marginBottom: 1,
  },
  contact: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  diamond: {
    width: 5, height: 5, borderWidth: 0.65, borderColor: '#000',
    transform: 'rotate(45deg)', marginHorizontal: 7,
  },
  link: { color: modernConfig.accentColor, textDecoration: 'none' },
  availability: { marginTop: 3, fontSize: 10.5, textAlign: 'center' },
  sectionTitle: {
    fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
    borderBottomWidth: 0.85, borderBottomColor: '#000',
    paddingBottom: 1.1, marginTop: 5.5, marginBottom: 4.5,
  },
  item: { marginBottom: 2.5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  rowLeft: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  rowRight: { flexShrink: 0, textAlign: 'right', maxWidth: '40%' },
  bold: { fontWeight: 700 },
  experienceBullet: { marginBottom: 0 },
  projectBullet: { flexDirection: 'row', paddingLeft: 10, marginTop: 0.4 },
  bulletMark: { width: 12, flexShrink: 0 },
  bulletContent: { width: 515, flexShrink: 1, minWidth: 0 },
  tech: { paddingLeft: 22 },
  skillRow: { marginBottom: 0 },
});

// A restricted emphasis syntax allows the same highlighting as the reference
// while preserving searchable text and avoiding HTML injection.
function RichText({ value }: { value: string }) {
  return <>{value.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**')
      ? <Text key={i} style={styles.bold}>{part.slice(2, -2)}</Text>
      : part
  )}</>;
}

function webLink(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed);
    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname.includes('.')) return undefined;
    return url.href;
  } catch { return undefined; }
}

function dateRange(start: string, end: string) {
  return [start.trim(), end.trim()].filter(Boolean).join(' — ');
}

function Header({ header }: { header: ResumeData['header'] }) {
  const contacts = [
    { value: header.phone, label: header.phone, url: header.phone ? 'tel:' + header.phone.replace(/[^+\d]/g, '') : undefined },
    { value: header.email, label: header.email, url: header.email ? 'mailto:' + header.email.trim() : undefined },
    { value: header.location, label: header.location, url: undefined },
    { value: header.github, label: 'GitHub', url: webLink(header.github ?? '') },
    { value: header.linkedin, label: 'LinkedIn', url: webLink(header.linkedin ?? '') },
    { value: header.website, label: 'Website', url: webLink(header.website ?? '') },
  ].filter(item => item.value?.trim());

  return <View style={styles.header} wrap={false}>
    <Text style={styles.name}>{header.name.trim() || 'Your Name'}</Text>
    {header.title.trim() ? <Text style={styles.subtitle}>{header.title}</Text> : null}
    {contacts.length ? <View style={styles.contacts}>
      {contacts.map((item, i) => <View style={styles.contact} key={i}>
        {i > 0 ? <View style={styles.diamond} /> : null}
        {item.url
          ? <Link src={item.url} style={styles.link}>{item.label}</Link>
          : <Text>{item.value}</Text>}
      </View>)}
    </View> : null}
    {header.availability.filter(s => s.trim()).length ? <Text style={styles.availability}>{header.availability.filter(s => s.trim()).join(' · ')}</Text> : null}
  </View>;
}

function Heading({ children }: { children: string }) {
  // Keep a title with the first entry instead of estimating whole sections.
  return <Text style={styles.sectionTitle} minPresenceAhead={24}>{children}</Text>;
}

function Row({ left, right }: { left: ReactNode; right?: string }) {
  return <View style={styles.row} wrap={false}>
    <Text style={styles.rowLeft}>{left}</Text>
    {right ? <Text style={styles.rowRight}>{right}</Text> : null}
  </View>;
}

function ProjectBullet({ value }: { value: string }) {
  return <View style={styles.projectBullet}>
    <Text style={styles.bulletMark}>•</Text>
    <Text style={styles.bulletContent}><RichText value={value} /></Text>
  </View>;
}

function renderSection(id: SectionConfig['id'], data: ResumeData) {
  switch (id) {
    case 'summary':
      return data.summary?.trim() ? <View key={id}><Heading>Summary</Heading><Text><RichText value={data.summary} /></Text></View> : null;
    case 'experience': {
      const list = data.experience.filter(e => e.role.trim() || e.company.trim() || e.description?.trim() || e.bullets.some(b => b.trim()));
      return list.length ? <View key={id}>
        <Heading>Experience</Heading>
        {list.map(e => <View key={e.id} style={styles.item}>
          <View wrap={false} minPresenceAhead={12}>
            <Row left={<Text style={styles.bold}>{e.role}</Text>} right={dateRange(e.startDate, e.endDate)} />
            {e.company || e.location ? <Row left={e.company} right={e.location} /> : null}
          </View>
          {e.description?.trim() ? <Text><RichText value={e.description} /></Text> : null}
          {e.bullets.filter(b => b.trim()).map((b, i) => <Text key={i} style={styles.experienceBullet}>- <RichText value={b.replace(/^[-•]\s+/, '')} /></Text>)}
        </View>)}
      </View> : null;
    }
    case 'education': {
      const list = data.education.filter(e => e.degree.trim() || e.school.trim());
      return list.length ? <View key={id}>
        <Heading>Education</Heading>
        {list.map(e => <View key={e.id} style={styles.item} wrap={false}>
          <Row left={<><Text style={styles.bold}>{e.degree}</Text>{e.degree && e.school ? ', ' : ''}{e.school}{e.gpa ? ' (GPA: ' + e.gpa + ')' : ''}</>} right={e.location}/>
          {dateRange(e.startDate, e.endDate) ? <Row left="" right={dateRange(e.startDate, e.endDate)} /> : null}
        </View>)}
      </View> : null;
    }
    case 'awards': {
      const list = data.awards.filter(a => a.title.trim() || a.issuer.trim() || a.description?.trim());
      return list.length ? <View key={id}>
        <Heading>Awards</Heading>
        {list.map(a => <View style={styles.item} key={a.id}>
          <View wrap={false} minPresenceAhead={a.description ? 12 : 0}>
            <Text style={styles.bold}>{a.title}</Text>
            {a.issuer || a.date ? <Row left={a.issuer} right={a.date} /> : null}
          </View>
          {a.description ? <Text><RichText value={a.description} /></Text> : null}
        </View>)}
      </View> : null;
    }
    case 'projects': {
      const list = data.projects.filter(p => p.name.trim() || p.description.trim() || p.techStack?.some(s => s.trim()));
      return list.length ? <View key={id}>
        <Heading>Projects</Heading>
        {list.map(p => {
          const url = webLink(p.link ?? '');
          return <View key={p.id} style={styles.item}>
            <View wrap={false} minPresenceAhead={p.description || p.techStack?.length ? 12 : 0}>
              <Row left={<><Text style={styles.bold}>{p.name}</Text>{url ? <Text> <Link src={url} style={styles.link}>Link</Link></Text> : p.link ? <Text> ({p.link})</Text> : null}</>} right={dateRange(p.startDate, p.endDate)} />
            </View>
            {p.description.split(/\r?\n/).filter(s => s.trim()).map((s, i) => <ProjectBullet key={i} value={s.replace(/^[-•]\s+/, '')} />)}
            {p.techStack?.filter(s => s.trim()).length ? <Text style={styles.tech}><Text style={styles.bold}>Technologies: </Text>{p.techStack.filter(s => s.trim()).join(', ')}</Text> : null}
          </View>;
        })}
      </View> : null;
    }
    case 'skills': {
      const list = data.skills.filter(g => g.category.trim() && g.items.some(s => s.trim()));
      return list.length ? <View key={id}><Heading>Skills</Heading>
        {list.map((g, i) => <Text key={i} style={styles.skillRow}><Text style={styles.bold}>{g.category}:  </Text>{g.items.filter(s => s.trim()).join(', ')}</Text>)}
      </View> : null;
    }
    default: return null;
  }
}

export function ResumeDocument({ data, sections }: ResumeDocumentProps) {
  const ordered = [...sections].filter(s => s.enabled).sort((a, b) => a.order - b.order);
  // React PDF performs real line-based page wrapping. Long entries can flow
  // over the next page, unlike the former section-height estimate.
  return <Document title={data.header.name.trim() ? data.header.name + ' — Résumé' : 'Résumé'} creator="renderCV" language="en">
    <Page size="A4" orientation="portrait" style={styles.page} wrap>
      <Header header={data.header}/>
      {ordered.map(s => renderSection(s.id, data))}
    </Page>
  </Document>;
}
