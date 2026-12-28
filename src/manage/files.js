// Makes PDF and spreadsheet files on this device, in the restaurant's own look.
import { link, now } from './link.js';
import { clock, dayFull, lon } from './util.js';
const loaded = {}, script = src => loaded[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('vendor/' + src, import.meta.url); s.onload = ok; s.onerror = () => { delete loaded[src]; no(new Error('The file maker did not load. Check the connection.')); }; document.head.append(s); });
const pounds = p => (p < 0 ? '-£' : '£') + (Math.abs(p) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const show = (v, c) => typeof v === 'number' ? c.k === 'money' ? pounds(v) : v.toLocaleString('en-GB') : String(v ?? '');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function pdf(tabs) {
  await Promise.all([script('jspdf.umd.min.js'), script('fonts.js')]); await script('jspdf.plugin.autotable.min.js');
  const wide = tabs.some(t => t.cols.length > 6), doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: wide ? 'landscape' : 'portrait' }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (const [k, name, style] of [['Cormorant', 'Cormorant', 'normal'], ['Manrope', 'Manrope', 'normal'], ['ManropeBold', 'Manrope', 'bold']]) { doc.addFileToVFS(k + '.ttf', COTTAGE_FONTS[k]); doc.addFont(k + '.ttf', name, style); }
  const S = link.D.settings;
  tabs.forEach((t, n) => {
    if (n) doc.addPage();
    doc.setFillColor(125, 31, 42); doc.rect(0, 0, W, 3, 'F');
    doc.setFont('Cormorant', 'normal'); doc.setTextColor(125, 31, 42); doc.setFontSize(13); doc.text(S.name, 15, 15);
    doc.setTextColor(36, 24, 18); doc.setFontSize(27); doc.text(t.title, 15, 27);
    doc.setFont('Manrope', 'normal'); doc.setFontSize(10); doc.setTextColor(95, 78, 62); doc.text(t.sub, 15, 34);
    if (t.total) { const i = t.cols.map(c => c.k).lastIndexOf('money'), j = i < 0 ? t.cols.map(c => c.k).lastIndexOf('num') : i; doc.setFont('Cormorant', 'normal'); doc.setFontSize(27); doc.setTextColor(36, 24, 18); doc.text(show(t.total[j], t.cols[j]), W - 15, 27, { align: 'right' }); doc.setFont('Manrope', 'normal'); doc.setFontSize(10); doc.setTextColor(95, 78, 62); doc.text(t.cols[j].h.toLowerCase() + ' in all', W - 15, 34, { align: 'right' }); }
    const style = Object.fromEntries(t.cols.map((c, i) => [i, c.k ? { halign: 'right' } : {}]));
    doc.autoTable({
      startY: 41, margin: { left: 15, right: 15, top: 16, bottom: 18 }, head: [t.cols.map((c, i) => ({ content: c.h, styles: style[i] }))], body: t.rows.length ? t.rows.map(r => r.map((v, i) => show(v, t.cols[i]))) : [[{ content: 'Nothing to show for this period.', colSpan: t.cols.length }]], foot: t.total ? [t.total.map((v, i) => ({ content: show(v, t.cols[i]), styles: style[i] }))] : undefined, showFoot: 'lastPage', theme: 'plain', rowPageBreak: 'avoid',
      styles: { font: 'Manrope', fontSize: 8.6, cellPadding: { top: 2, bottom: 2, left: 1.2, right: 2.4 }, textColor: [36, 24, 18], lineColor: [215, 201, 178], lineWidth: { bottom: .2 }, overflow: 'linebreak' }, headStyles: { fontStyle: 'bold', textColor: [125, 31, 42], lineColor: [125, 31, 42], lineWidth: { bottom: .5 } }, footStyles: { fontStyle: 'bold', lineColor: [36, 24, 18], lineWidth: { top: .5 } }, columnStyles: style,
    });
  });
  const pages = doc.getNumberOfPages(), t = now();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFont('Manrope', 'normal'); doc.setFontSize(8); doc.setTextColor(120, 102, 84); doc.text(`${S.address}. Made ${dayFull(lon(t).day)}, ${clock(t, 1)}${link.practice ? '. Practice figures, not real.' : ''}`, 15, H - 8); doc.text(`${i} of ${pages}`, W - 15, H - 8, { align: 'right' }); }
  return doc.output('blob');
}
async function xlsx(tabs) {
  await script('write-excel-file.min.js');
  const B = { fontWeight: 'bold' }, cell = (v, c, more) => v === '' || v == null ? null : typeof v === 'number' ? { type: Number, value: c.k === 'money' ? v / 100 : v, format: c.k === 'money' ? '£#,##0.00' : v % 1 ? '#,##0.00' : '#,##0', ...more } : { type: String, value: String(v), wrap: true, alignVertical: 'top', ...more };
  return writeXlsxFile(tabs.map(t => ({
    sheet: t.title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), stickyRowsCount: 4, orientation: t.cols.length > 6 ? 'landscape' : undefined,
    columns: t.cols.map((c, i) => ({ width: Math.min(60, Math.max(11, c.h.length + 3, ...t.rows.map(r => show(r[i], c).length + 2))) })),
    data: [[{ type: String, value: t.title, fontWeight: 'bold', fontSize: 16, textColor: '#7d1f2a' }], [{ type: String, value: `${link.D.settings.name}. ${t.sub}${link.practice ? '. Practice figures, not real.' : ''}` }], [], t.cols.map(c => ({ type: String, value: c.h, ...B, backgroundColor: '#7d1f2a', textColor: '#ffffff', align: c.k ? 'right' : 'left' })),
      ...t.rows.map(r => r.map((v, i) => cell(v, t.cols[i]))), ...(t.total ? [t.total.map((v, i) => cell(v, t.cols[i], { ...B, topBorderStyle: 'thin' }))] : [])],
  }))).toBlob();
}
export async function makeFile(tabs, format, title) {
  const names = [...new Set(tabs.map(t => t.title))]; tabs.forEach((t, i) => { if (tabs.findIndex(x => x.title === t.title) !== i) t.title += ' ' + (i + 1); });
  const isPdf = format === 'pdf', blob = await (isPdf ? pdf : xlsx)(tabs), name = `${slug(title || names.slice(0, 3).join(' '))}-${tabs[0].from && tabs[0].from !== tabs[0].to ? tabs[0].from + '-to-' + tabs[0].to : lon(now()).day}.${isPdf ? 'pdf' : 'xlsx'}`;
  const file = new File([blob], name, { type: isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  return { file, name, url: URL.createObjectURL(file), rows: tabs.reduce((n, t) => n + t.rows.length, 0), kind: isPdf ? 'PDF' : 'Spreadsheet' };
}
export const save = async f => {
  // The practice preview runs inside a frame that blocks ordinary downloads and offers its own instead
  const d = document.documentElement.dataset.practice && window.claude ? await window.claude.use('downloads') : null;
  if (d) return d.save({ filename: f.name, data: f.file }).catch(() => {});
  const a = document.createElement('a'); a.href = f.url; a.download = f.name; document.body.append(a); a.click(); a.remove();
};
export const canSend = f => { try { return !!navigator.canShare?.({ files: [f.file] }); } catch { return false; } };
export const send = f => navigator.share({ files: [f.file], title: f.name }).catch(() => {});
