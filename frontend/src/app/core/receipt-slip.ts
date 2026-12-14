/** What one fee pay slip shows. The principal and the parent get the same slip for the same receipt. */
export interface Slip {
  schoolName?: string; receiptNo: string; date: string; amount: number; mode: string; note?: string; recordedBy?: string;
  studentName: string; classCode: string; admissionNo?: string; parentName?: string; feeNet: number; feePaid: number; feeDue: number;
}

/** Opens a printable pay slip in a new tab (the print dialog also saves it as a PDF). Returns false when the browser blocked the pop-up. */
export function openSlip(p: Slip): boolean {
  const e = (v: any) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  const row = (k: string, v: any) => `<tr><td class="k">${e(k)}</td><td>${e(v)}</td></tr>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Fee receipt ${e(p.receiptNo)}</title>
    <style>body{font:15px/1.5 system-ui,sans-serif;max-width:520px;margin:24px auto;padding:0 16px;color:#111}h1{font-size:20px;margin:0}h2{font-size:15px;margin:2px 0 14px;color:#555;font-weight:500}
    table{width:100%;border-collapse:collapse}td{padding:7px 4px;border-bottom:1px solid #ddd}.k{color:#555;width:42%}.amt td{font-size:18px;font-weight:700;border-bottom:2px solid #111}
    .f{margin-top:16px;color:#555;font-size:13px}button{margin-top:16px;padding:8px 16px}@media print{button{display:none}}</style></head><body>
    <h1>${e(p.schoolName || 'School')}</h1><h2>Fee payment slip</h2><table>
    ${row('Receipt no.', p.receiptNo)}${row('Date', p.date)}${row('Student', p.studentName)}${row('Class', p.classCode)}${p.admissionNo ? row('Admission no.', p.admissionNo) : ''}${p.parentName ? row('Parent', p.parentName) : ''}
    ${row('Paid by', (p.recordedBy ? 'At school office · ' : 'Online · ') + p.mode)}${p.note ? row('Note', p.note) : ''}
    <tr class="amt"><td class="k">Amount received</td><td>Rs ${e(p.amount)}</td></tr>
    ${row('Total fee after discount', 'Rs ' + p.feeNet)}${row('Total paid so far', 'Rs ' + p.feePaid)}${row('Pending now', 'Rs ' + p.feeDue)}</table>
    <p class="f">This is a computer-generated slip for the payment recorded by the school.${p.recordedBy ? ' Recorded by ' + e(p.recordedBy) + '.' : ''}</p>
    <button onclick="window.print()">Print or save as PDF</button></body></html>`;
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open(); w.document.write(html); w.document.close();
  return true;
}
