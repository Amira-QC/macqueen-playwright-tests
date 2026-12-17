// Prints reports/regression-report.html to reports/regression-report.pdf (A4 landscape).
// Usage: npm run report:pdf   (also runs automatically at the end of every test run)
const path = require('node:path');
const { chromium } = require('@playwright/test');

async function writeReportPdf(root = path.join(__dirname, '..'), htmlRel = 'reports/regression-report.html', pdfRel = 'reports/regression-report.pdf') {
  const html = path.join(root, htmlRel);
  const pdf = path.join(root, pdfRel);
  const browser = await chromium.launch({ channel: 'chromium' });
  try {
    const page = await browser.newPage();
    await page.goto('file://' + html);
    await page.pdf({
      path: pdf, format: 'A4', landscape: true, printBackground: true,
      margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' },
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#57606a">Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    });
  } finally {
    await browser.close();
  }
  return pdf;
}

module.exports = { writeReportPdf };

if (require.main === module) {
  writeReportPdf().then(p => console.log(`PDF: ${path.relative(process.cwd(), p)}`), e => { console.error(e); process.exit(1); });
}
