const fs = require('fs');
const AdmZip = require('adm-zip');

const zip = new AdmZip('plantillas/recibo_apartado.docx');
const docXml = zip.readAsText('word/document.xml');
fs.writeFileSync('docXml_apartado.txt', docXml, 'utf8');
console.log('Saved word/document.xml length:', docXml.length);

