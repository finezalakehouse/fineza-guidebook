// Fineza Lakehouse binder pages builder. Usage: node build.js <version> <out.docx>
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Header, Footer, AlignmentType,
  LevelFormat, PageBreak, BorderStyle, ShadingType, PageNumber, TabStopType
} = require('docx');

const VERSION = process.argv[2] || 'v1';
const OUT = process.argv[3] || 'out.docx';
const PRINTED = 'December 2026';
const NAVY = '1F4E6B', BLUE = '2B6F94', MIST = 'E3F0F5', GREY = '5A6B75';
const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));
const qr = fs.readFileSync('qr_guide.png');

// Print-friendly link text: "Label: https://host/path/" -> "Label: host/path"
const tidy = s => s.replace(/https?:\/\/(www\.)?([^\s]+?)\/?(?=\s|$)/g, '$2');

const body = (text, opts = {}) => new Paragraph({
  spacing: { after: 100, line: 276 }, ...opts,
  children: [new TextRun({ text, font: 'Calibri', size: 22, color: '22313A' })]
});

function textBlock(text) {
  const out = [];
  tidy(text).split('\n\n').forEach(par => {
    par.split('\n').forEach(line => {
      if (line.startsWith('- ')) {
        out.push(new Paragraph({ numbering: { reference: 'dots', level: 0 }, spacing: { after: 60, line: 276 },
          children: [new TextRun({ text: line.slice(2), font: 'Calibri', size: 22, color: '22313A' })] }));
      } else if (line.trim()) {
        out.push(body(line));
      }
    });
  });
  return out;
}

const h1 = t => new Paragraph({ heading: 'Heading1', pageBreakBefore: true, children: [new TextRun(t)] });
const h2 = t => new Paragraph({ heading: 'Heading2', children: [new TextRun(t)] });
const h3 = t => new Paragraph({ heading: 'Heading3', children: [new TextRun(t)] });

const children = [];

// ---- Cover ----
children.push(new Paragraph({ spacing: { before: 600, after: 0 }, alignment: AlignmentType.CENTER,
  children: [new TextRun({ text: 'LAKE CORONADO  ·  HOT SPRINGS VILLAGE', font: 'Calibri', size: 20, bold: true, color: BLUE, characterSpacing: 40 })] }));
children.push(new Paragraph({ spacing: { before: 120, after: 60 }, alignment: AlignmentType.CENTER,
  children: [new TextRun({ text: 'Fineza Lakehouse', font: 'Georgia', size: 72, color: NAVY })] }));
children.push(new Paragraph({ spacing: { after: 360 }, alignment: AlignmentType.CENTER,
  children: [new TextRun({ text: 'Guest Guide  ·  29 Fineza Way', font: 'Calibri', size: 26, color: GREY })] }));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
  children: [new ImageRun({ type: 'png', data: qr, transformation: { width: 200, height: 200 } })] }));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 },
  children: [new TextRun({ text: 'Scan for the live guide', font: 'Georgia', size: 30, color: NAVY })] }));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 },
  children: [new TextRun({ text: "What's open for dinner tonight, this week's events, weather, Wi-Fi and entry details.", font: 'Calibri', size: 22, color: GREY })] }));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 480 },
  children: [new TextRun({ text: 'finezalakehouse.com  ·  nothing to download or sign up for', font: 'Calibri', size: 20, color: GREY })] }));

const box = { top: { style: BorderStyle.SINGLE, size: 6, color: NAVY, space: 6 }, bottom: { style: BorderStyle.SINGLE, size: 6, color: NAVY, space: 6 },
  left: { style: BorderStyle.SINGLE, size: 6, color: NAVY, space: 8 }, right: { style: BorderStyle.SINGLE, size: 6, color: NAVY, space: 8 } };
const boxLine = (runs, after = 40) => new Paragraph({ border: box, shading: { type: ShadingType.CLEAR, fill: MIST, color: 'auto' },
  alignment: AlignmentType.CENTER, spacing: { after }, indent: { left: 900, right: 900 }, children: runs });
children.push(boxLine([new TextRun({ text: 'Emergency: call 911', font: 'Georgia', size: 28, bold: true, color: NAVY })]));
children.push(boxLine([new TextRun({ text: 'Say "Hot Springs Village, 29 Fineza Way."', font: 'Calibri', size: 22 })]));
children.push(boxLine([new TextRun({ text: 'Anything else: message us in the Airbnb app. Our property manager lives upstairs.', font: 'Calibri', size: 22 })], 0));

// ---- Contents ----
children.push(h1('Contents'));
data.sections.forEach((s, i) => {
  children.push(new Paragraph({ spacing: { after: 120 }, tabStops: [{ type: TabStopType.LEFT, position: 600 }],
    children: [new TextRun({ text: String(i + 1), font: 'Georgia', size: 26, color: BLUE }),
               new TextRun({ text: '\t' + s.title, font: 'Georgia', size: 26, color: NAVY }),
               new TextRun({ text: '   ' + s.intro, font: 'Calibri', size: 20, color: GREY })] }));
});
children.push(body(''));
children.push(body('Hours, events and other details that change often are kept online only, so they are never out of date. Scan the QR code on the cover.', { spacing: { before: 240 } }));

// ---- Sections ----
data.sections.forEach(s => {
  children.push(h1(s.title));
  children.push(new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: s.intro, italics: true, font: 'Calibri', size: 22, color: GREY })] }));
  data.content.filter(c => c[0] === s.id).forEach(c => { children.push(h2(c[1])); textBlock(c[2]).forEach(p => children.push(p)); });
  let group = null;
  data.picks.filter(p => p[0] === s.id).forEach(p => {
    if (p[1] !== group) { group = p[1]; children.push(h3(group)); }
    const parts = tidy(p[3]).split('\n\n');
    children.push(new Paragraph({ spacing: { after: 40, line: 276 }, keepNext: true,
      children: [new TextRun({ text: p[2], bold: true, font: 'Calibri', size: 22, color: NAVY })] }));
    parts.forEach((t, i) => children.push(body(t, { spacing: { after: i === parts.length - 1 ? 140 : 40, line: 276 }, indent: { left: 240 } })));
  });
  if (s.id === 'departure') {
    children.push(h2('Before you go'));
    data.checklist.forEach(item => children.push(new Paragraph({ numbering: { reference: 'boxes', level: 0 }, spacing: { after: 80, line: 276 },
      children: [new TextRun({ text: item, font: 'Calibri', size: 22, color: '22313A' })] })));
    children.push(body('Thank you for staying with us. Safe travels!', { spacing: { before: 240 } }));
  }
});

const hstyle = (size, color, before, after, font = 'Georgia') => ({ run: { font, size, color }, paragraph: { spacing: { before, after }, keepNext: true, keepLines: true } });

const doc = new Document({
  creator: 'Fineza Lakehouse', title: 'Fineza Lakehouse Guest Guide - binder pages ' + VERSION,
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        ...hstyle(44, NAVY, 0, 80), paragraph: { spacing: { before: 0, after: 80 }, keepNext: true, keepLines: true,
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: BLUE, space: 4 } } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...hstyle(28, NAVY, 240, 80) },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Calibri', size: 22, bold: true, color: BLUE, allCaps: true, characterSpacing: 20 }, paragraph: { spacing: { before: 280, after: 100 }, keepNext: true } }
    ]
  },
  numbering: { config: [
    { reference: 'dots', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
    { reference: 'boxes', levels: [{ level: 0, format: LevelFormat.BULLET, text: '☐', alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 540, hanging: 360 } }, run: { font: 'Segoe UI Symbol', size: 26 } } }] }
  ] },
  sections: [{
    properties: { titlePage: true, page: { size: { width: 12240, height: 15840 },
      margin: { top: 1080, bottom: 1080, left: 1800, right: 1260, header: 540, footer: 540 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: 'Fineza Lakehouse  ·  Guest Guide', font: 'Calibri', size: 18, color: GREY })] })] }),
      first: new Header({ children: [new Paragraph('')] }) },
    footers: { default: new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: 9180 }],
      children: [new TextRun({ text: 'Always current at finezalakehouse.com  ·  Printed ' + PRINTED + ' (' + VERSION + ')', font: 'Calibri', size: 16, color: GREY }),
                 new TextRun({ children: ['\t', PageNumber.CURRENT], font: 'Calibri', size: 18, color: GREY })] })] }),
      first: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: 'Printed ' + PRINTED + ' (' + VERSION + ')', font: 'Calibri', size: 16, color: GREY })] })] }) },
    children
  }]
});

Packer.toBuffer(doc).then(b => { fs.writeFileSync(OUT, b); console.log('wrote', OUT, b.length); });
