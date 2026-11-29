import PizZip from 'pizzip';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const plantillasDir = resolve(__dirname, '../../../plantillas');

const files = [
  'declaracion_jurada_base',
  'mutuo_base',
  'dacion_base',
  'ticket_base'
];

files.forEach(f => {
  const buf = readFileSync(`${plantillasDir}/${f}.docx`);
  const zip = new PizZip(buf);
  const xml = zip.files['word/document.xml'].asText();
  // Find ${...} patterns - need to handle XML splitting of tags
  const stripped = xml.replace(/<[^>]+>/g, '');
  const matches = [...stripped.matchAll(/\$\{([^}]+)\}/g)].map(m => m[1]);
  const unique = [...new Set(matches)];
  console.log(`\n=== ${f} ===`);
  unique.forEach(v => console.log('  ${' + v + '}'));
});
