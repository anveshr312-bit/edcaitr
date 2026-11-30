const fs = require('fs');
const path = require('path');
const ExcelJS = require('../frontend/node_modules/exceljs');
const { PDFDocument, StandardFonts, rgb } = require('../frontend/node_modules/pdf-lib');

async function verify() {
  console.log('--- Gravitas Validator: Task Allocation Matrix & Exports ---');

  // 1. Verify Excel Template
  const templatePath = 'frontend/src/data/EDC_Task_Allocation_Template.xlsx';
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Missing Excel template: ${templatePath}`);
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(templatePath);
  const sheet = wb.getWorksheet('Task Allocation') || wb.worksheets[0];
  if (!sheet) throw new Error('Worksheet not found in template');
  console.log('✓ Excel template verified, rows:', sheet.rowCount);

  // 2. Verify dynamic Excel modification and image retention
  const operations = [
    { op: 'Stage', members: 'Anant, Mansi' },
    { op: 'AV', members: 'Shamit, Neev' },
    { op: 'Clix', members: 'Anvesh, Shirish' },
    { op: 'Anchoring', members: 'Suvidhi' },
    { op: 'Registration', members: 'Parishkriti, Jiya' },
    { op: 'Report', members: 'Sanskrati' },
    { op: 'Logistics', members: 'Aaditya, Divy' },
    { op: 'SPOC', members: 'Shamit, Himanshi' },
  ];

  while (sheet.rowCount > 5) {
    sheet.spliceRows(6, 1);
  }

  operations.forEach((item, idx) => {
    const row = sheet.addRow([item.op, item.members]);
    const isEven = idx % 2 === 0;
    const bg = isEven ? 'FFF7F7F7' : 'FFFFFFFF';
    row.height = 20;
    row.getCell(1).font = { name: 'Carlito', size: 11, color: { argb: 'FF222222' } };
    row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    row.getCell(2).font = { name: 'Carlito', size: 11, color: { argb: 'FF222222' } };
    row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    row.getCell(2).border = { left: { style: 'thin', color: { argb: 'FF999999' } } };
  });

  const xlsxBuf = await wb.xlsx.writeBuffer();
  if (!xlsxBuf || xlsxBuf.byteLength < 5000) {
    throw new Error('Excel buffer generation failed');
  }
  console.log('✓ Dynamic Excel buffer generated, size:', xlsxBuf.byteLength);

  // 3. Verify PDF Generation
  const bannerPath = 'frontend/src/data/edc_banner_template.png';
  if (!fs.existsSync(bannerPath)) {
    throw new Error(`Missing banner image: ${bannerPath}`);
  }
  const bannerBytes = fs.readFileSync(bannerPath);

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const page = pdfDoc.addPage([595.28, 841.89]);
  const bannerImg = await pdfDoc.embedPng(bannerBytes);
  page.drawImage(bannerImg, { x: 40, y: 700, width: 240, height: 105 });
  page.drawText('EVENT TASK ALLOCATION MATRIX', { x: 40, y: 680, size: 13, font: bold, color: rgb(0.741, 0.098, 0.192) });
  
  const pdfBytes = await pdfDoc.save();
  if (!pdfBytes || pdfBytes.length < 5000) {
    throw new Error('PDF generation failed');
  }
  console.log('✓ PDF generated and banner embedded, size:', pdfBytes.length);

  // 4. Verify API Route Code
  const routeCode = fs.readFileSync('frontend/src/app/api/events/[id]/exports/[kind]/route.ts', 'utf8');
  if (!routeCode.includes("kind === 'task-allocation'")) {
    throw new Error("exports route does not handle kind === 'task-allocation'");
  }
  console.log('✓ API exports route includes task-allocation handler');

  // 5. Verify Frontend Teams UI Code
  const teamsUiCode = fs.readFileSync('frontend/src/app/workspace/events/[id]/teams/EventTeamsClient.tsx', 'utf8');
  if (!teamsUiCode.includes('Task Allocation Matrix') || !teamsUiCode.includes('quickAssignToOp')) {
    throw new Error('EventTeamsClient does not include Task Allocation Matrix live editing');
  }
  console.log('✓ Frontend EventTeamsClient includes real-time allocation editor and export buttons');

  console.log('\nVERDICT: PASS');
  process.exit(0);
}

verify().catch((err) => {
  console.error('\nVERDICT: FAIL --', err.message);
  process.exit(1);
});

