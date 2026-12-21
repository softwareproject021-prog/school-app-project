/** What one fee receipt shows. The principal and the parent get the same receipt for the same payment. */
export interface Slip {
  schoolName?: string; place?: string; academicYear?: string; receiptNo: string; date: string; amount: number; mode: string; feeType?: string; note?: string; recordedBy?: string;
  studentName: string; classCode: string; admissionNo?: string; parentName?: string;
  feeTotal?: number; feeDiscount?: number; feeNet: number; feePaid: number; feeDue: number; balanceFor?: string; typeBalance?: number;
}

/** Opens the printable fee receipt in a new tab (Print also saves it as a PDF). Returns false when the browser blocked the pop-up. */
export function openSlip(p: Slip): boolean {
  const e = (v: any) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  const inr = (n: number) => '₹ ' + Number(n || 0).toLocaleString('en-IN');
  const d = new Date(p.date); const date = isNaN(+d) ? e(p.date) : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  const paid = p.feeDue <= 0;
  const total = p.feeTotal ?? p.feeNet + (p.feeDiscount ?? 0);
  const school = e(p.schoolName || 'School');
  const seal = school.toUpperCase();
  const info = (k: string, v: any) => v ? `<div class="ir"><span>${k}</span><b>: ${e(v)}</b></div>` : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fee receipt ${e(p.receiptNo)}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#e8eef9;font:16px/1.4 system-ui,'Segoe UI',Roboto,sans-serif;color:#0b1f5c}
.rc{max-width:560px;margin:18px auto;background:linear-gradient(180deg,#eef4ff,#fff 30%,#fff 75%,#e3edff);border-radius:18px;padding:22px 22px 18px;box-shadow:0 6px 24px rgba(11,31,92,.18);position:relative;overflow:hidden}
.rc:before{content:"";position:absolute;right:-60px;top:-60px;width:220px;height:140px;background:radial-gradient(closest-side,#2f6fe0,#0b3c9c);border-radius:50%;opacity:.9;transform:rotate(-20deg)}
.hd{position:relative;display:flex;align-items:center;gap:14px;color:#0b2a80}.logo{width:84px;text-align:center;font-weight:700;font-size:12px;color:#0b2a80}.logo svg{width:60px;height:40px;display:block;margin:0 auto 2px}
.hd .vr{width:2px;align-self:stretch;background:#0b2a80}.sn{flex:1;min-width:0}.sn h1{margin:0;font-size:26px;line-height:1.1;color:#0b2a80}.sn .pl{font:italic 17px Georgia,serif;margin:2px 0}.sn .tg{font-size:12px;color:#1c58c8;border-top:1px solid #9db8ea;margin-top:4px;padding-top:3px;letter-spacing:.5px}
.ban{position:relative;margin:16px 0;background:linear-gradient(180deg,#1b4fb8,#0b2f86);color:#fff;border-radius:14px;text-align:center;font-size:30px;font-weight:800;padding:8px}
.two{display:grid;grid-template-columns:1.2fr 1fr;gap:14px}
.box{border:1.5px solid #2f66cf;border-radius:12px;overflow:hidden;background:#fff}.box h3{margin:0;background:#0b3c9c;color:#fff;padding:7px 14px;font-size:17px;display:inline-block;border-radius:0 0 12px 0}
.ib{padding:8px 12px 10px}.ir{display:flex;gap:6px;font-size:14px;padding:2px 0}.ir span{width:122px;flex:none;white-space:nowrap;color:#1d2e63}.ir b{color:#0b1f5c}
.rn{border:1.5px solid #2f66cf;border-radius:12px;padding:6px}.rn .t{background:#0b3c9c;color:#fff;text-align:center;border-radius:8px;padding:6px;font-weight:700;font-size:16px}.rn .v{text-align:center;font-weight:800;font-size:17px;padding:8px 0 4px;word-break:break-all}
.dt{margin-top:8px;text-align:center;font-size:15px}.dt i{display:inline-block;background:#0b3c9c;color:#fff;border-radius:6px;padding:1px 14px;font-style:normal;font-weight:700;margin-bottom:2px}.dt b{display:block;font-size:17px}
.fd{margin-top:16px;border:1.5px solid #2f66cf;border-radius:12px;overflow:hidden}.fd h3{margin:0;background:#0b3c9c;color:#fff;padding:9px 14px;font-size:21px;font-weight:800}
table{width:100%;border-collapse:collapse}th{background:#cfe3ff;padding:8px;font-size:16px}td{padding:9px 12px;border-top:1px solid #9db8ea;font-size:16px}td+td,th+th{border-left:1px solid #9db8ea}td.n{text-align:right;font-weight:600}
tr.tot td{background:#d6e7ff;font-weight:700;font-size:18px}tr.tot td.n{font-size:24px;font-weight:800;color:#0b1f5c}tr.sub td{font-size:14px;color:#33477f;background:#f4f8ff}
.st{margin-top:16px;border:1.5px solid #5cbb6a;background:#e4f8e5;border-radius:12px;padding:10px;text-align:center;font-size:24px;font-weight:700;color:#0b6b2a;display:flex;align-items:center;justify-content:center;gap:12px}.st.part{border-color:#e0a030;background:#fff4dc;color:#8a5200}.st .tk{width:38px;height:38px;border-radius:50%;background:#1c9a3a;color:#fff;font-size:24px;line-height:38px}.st.part .tk{background:#e08a00}.st b{font-size:32px}
.ty{margin-top:14px;text-align:center;font:italic 28px Georgia,serif;color:#0b2a80}.ty small{display:block;font-size:16px;margin-top:2px}
.ft{display:flex;align-items:center;gap:14px;margin-top:12px}.seal{width:120px;height:120px;border-radius:50%;border:3px double #0b3c9c;color:#0b3c9c;display:flex;align-items:center;justify-content:center;text-align:center;font-size:11px;font-weight:700;padding:14px;flex:none;line-height:1.2}
.bt{flex:1;display:flex;gap:10px}.bt button{flex:1;background:#0b3c9c;color:#fff;border:0;border-radius:12px;padding:14px 8px;font-size:17px;font-weight:700;cursor:pointer}
.nt{margin-top:8px;text-align:center;font-size:12px;color:#51608f}
@media print{body{background:#fff}.rc{box-shadow:none;margin:0;max-width:none}.bt{display:none}.seal{margin:0 auto}@page{margin:10mm}}
@media(max-width:480px){.sn h1{font-size:20px}.ban{font-size:24px}.two{grid-template-columns:1fr}}
</style></head><body><div class="rc">
<div class="hd"><div class="logo"><svg viewBox="0 0 64 42"><path d="M16 38a12 12 0 0 1-1-24 16 16 0 0 1 31-2 13 13 0 0 1 2 26z" fill="none" stroke="#1c58c8" stroke-width="3"/><path d="M32 14 18 20l14 6 14-6z" fill="#0b2a80"/><path d="M24 24v6c5 3 11 3 16 0v-6l-8 3z" fill="#0b2a80"/></svg>Campus1Cloud</div><div class="vr"></div>
<div class="sn"><h1>${school}</h1>${p.place ? `<div class="pl">${e(p.place)}</div>` : ''}<div class="tg">Learn &nbsp;•&nbsp; Manage &nbsp;•&nbsp; Grow</div></div></div>
<div class="ban">Fee Receipt</div>
<div class="two"><div class="box"><h3>Student Information</h3><div class="ib">${info('Student Name', p.studentName)}${info('Class', p.classCode)}${info('Admission No.', p.admissionNo)}${info('Parent/Guardian', p.parentName)}${info('Academic Year', (p.academicYear || '').replace('-', ' – '))}</div></div>
<div><div class="rn"><div class="t">Receipt No.</div><div class="v">${e(p.receiptNo)}</div></div><div class="dt"><i>Date</i><b>${date}</b></div></div></div>
<div class="fd"><h3>₹ Fee Details</h3><table><thead><tr><th>Fee Type</th><th>Amount (₹)</th></tr></thead><tbody>
<tr><td>School Fee</td><td class="n">${inr(total)}</td></tr><tr><td>Discount</td><td class="n">${inr(p.feeDiscount ?? 0)}</td></tr>
<tr><td>Received for</td><td class="n">${e(p.feeType || 'School fee')}</td></tr>
<tr class="tot"><td>Total Amount Received</td><td class="n">${inr(p.amount)}</td></tr>
<tr class="sub"><td>Paid so far (after discount ${inr(p.feeNet)})</td><td class="n">${inr(p.feePaid)}</td></tr>${p.typeBalance != null ? `<tr class="sub"><td>Balance for ${e(p.balanceFor || 'School fee')}</td><td class="n">${inr(p.typeBalance)}</td></tr>` : ''}<tr class="sub"><td>Total balance (all fee types)</td><td class="n">${inr(p.feeDue)}</td></tr></tbody></table></div>
<div class="st ${paid ? '' : 'part'}"><span class="tk">${paid ? '✓' : '!'}</span><span>Payment Status : <b>${paid ? 'PAID' : 'PART PAID'}</b></span></div>
<div class="ty">Thank you for your payment!<small>Education Builds a Better Tomorrow</small></div>
<div class="ft"><div class="seal">${seal}${p.place ? '<br>' + e(p.place.toUpperCase()) : ''}</div><div class="bt"><button type="button" onclick="window.print()">⬇ Download PDF</button><button type="button" onclick="window.print()">🖨 Print</button></div></div>
<div class="nt">Paid by ${p.recordedBy ? 'at school office' : 'online'} · ${e(p.mode)}${p.note ? ' · ' + e(p.note) : ''}. Computer-generated receipt.</div>
</div></body></html>`;
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open(); w.document.write(html); w.document.close();
  return true;
}
