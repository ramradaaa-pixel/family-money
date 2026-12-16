// ส่งออก PDF / Excel / JSON backup
// PDF: วาดรายงานเป็น HTML (รองรับภาษาไทยด้วยฟอนต์ของเบราว์เซอร์) → html2canvas → jsPDF
import type { Snapshot } from '../data/repository';
import { formatDateTH, formatDateTimeTH, formatMonthTH } from './dates';
import { METHOD_LABEL, ROLE_LABEL, SCOPE_LABEL } from './defaults';
import { formatBaht } from './money';
import { totalsByCategory } from './reports';
import { STATUS_LABEL, type SettlementResult } from './settlement';

function download(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const nick = (d: Snapshot, r: 'husband' | 'wife') => d.members.find((m) => m.role === r)?.nickname ?? ROLE_LABEL[r];

function monthTx(d: Snapshot, month: string) {
  return d.transactions.filter((t) => !t.deletedAt && t.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
}

export async function exportSettlementPdf(d: Snapshot, s: SettlementResult, isDemo: boolean) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const txs = monthTx(d, s.month);
  const cats = totalsByCategory(d.transactions, d.categories, (t) => t.date.startsWith(s.month) && t.scope === 'shared');
  const pays = d.payments.filter((p) => p.month === s.month);
  const cat = (id: string) => d.categories.find((c) => c.id === id);
  const result =
    s.status === 'none' ? 'ไม่มียอดค้างชำระ' : `${nick(d, s.debtor!)} (${ROLE_LABEL[s.debtor!]}) ต้องโอนคืน ${nick(d, s.creditor!)} (${ROLE_LABEL[s.creditor!]}) ${formatBaht(s.amountDue)} บาท`;
  const row = (k: string, v: string, bold = false) => `<tr><td style="padding:6px 0;color:#6B716D">${k}</td><td style="padding:6px 0;text-align:right;${bold ? 'font-weight:700' : ''}">${v}</td></tr>`;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;padding:40px;background:#fff;color:#3A3F3C;font-family:"Noto Sans Thai",Sarabun,Tahoma,sans-serif;font-size:14px;line-height:1.5';
  el.innerHTML = `
    ${isDemo ? '<div style="background:#FEF3C7;color:#78350F;padding:8px 12px;border-radius:8px;margin-bottom:16px;font-weight:600">โหมดสาธิต — ข้อมูลในรายงานนี้เป็นข้อมูลจำลอง</div>' : ''}
    <div style="color:#5E8670;font-weight:700">Family Money | บัญชีครอบครัว</div>
    <h1 style="margin:4px 0 2px;font-size:24px">สรุปยอดประจำเดือน${formatMonthTH(s.month)}</h1>
    <div style="color:#6B716D;margin-bottom:16px">${esc(d.settings.familyName)} · สัดส่วน สามี ${s.husbandRatio} : ภรรยา ${100 - s.husbandRatio} · พิมพ์เมื่อ ${formatDateTimeTH(new Date().toISOString())}</div>
    <div style="background:#F2F7F4;border-radius:12px;padding:16px;margin-bottom:20px">
      <table style="width:100%;border-collapse:collapse">
        ${row('ค่าใช้จ่ายส่วนกลางทั้งหมด', formatBaht(s.sharedTotal) + ' บาท', true)}
        ${row(`สามี (${esc(nick(d, 'husband'))}) สำรองจ่าย`, formatBaht(s.paid.husband) + ' บาท')}
        ${row(`ภรรยา (${esc(nick(d, 'wife'))}) สำรองจ่าย`, formatBaht(s.paid.wife) + ' บาท')}
        ${row('สามีควรรับผิดชอบ', formatBaht(s.responsible.husband) + ' บาท')}
        ${row('ภรรยาควรรับผิดชอบ', formatBaht(s.responsible.wife) + ' บาท')}
        ${row('ยอดที่ต้องโอนคืน', formatBaht(s.amountDue) + ' บาท', true)}
        ${row('โอนคืนแล้ว', formatBaht(Math.max(0, s.amountPaid)) + ' บาท')}
        ${row('คงค้าง', formatBaht(s.remaining) + ' บาท', true)}
        ${row('สถานะ', STATUS_LABEL[s.status], true)}
      </table>
      <div style="margin-top:10px;font-size:16px;font-weight:700;color:#4A6B59">✓ ${esc(result)}</div>
    </div>
    <h2 style="font-size:16px;margin:0 0 6px">ค่าใช้จ่ายส่วนกลางตามหมวดหมู่</h2>
    <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
      ${cats.map((c) => `<tr style="border-bottom:1px solid #EEF2EF"><td style="padding:5px 0">${c.category.icon} ${esc(c.category.name)}</td><td style="text-align:right">${c.percent.toFixed(1)}%</td><td style="text-align:right;width:140px">${formatBaht(c.total)}</td></tr>`).join('') || '<tr><td style="color:#9AA09C">ไม่มีรายการ</td></tr>'}
    </table>
    ${pays.length ? `<h2 style="font-size:16px;margin:0 0 6px">การโอนคืน</h2><table style="width:100%;border-collapse:collapse;margin-bottom:20px">${pays.map((p) => `<tr style="border-bottom:1px solid #EEF2EF"><td style="padding:5px 0">${formatDateTH(p.date)}</td><td>${ROLE_LABEL[p.from]} → ${ROLE_LABEL[p.to]}</td><td style="text-align:right">${formatBaht(p.amount)}</td></tr>`).join('')}</table>` : ''}
    <h2 style="font-size:16px;margin:0 0 6px">รายการทั้งหมดของเดือน</h2>
    <table style="width:100%;border-collapse:collapse;font-size:12px">
      <tr style="background:#F2F7F4"><th style="text-align:left;padding:5px">วันที่</th><th style="text-align:left">รายการ</th><th style="text-align:left">หมวด</th><th>ประเภท</th><th>ผู้จ่าย</th><th style="text-align:right;padding-right:5px">จำนวนเงิน</th></tr>
      ${txs.map((t) => `<tr style="border-bottom:1px solid #EEF2EF"><td style="padding:4px 5px">${formatDateTH(t.date)}</td><td>${esc(t.description)}</td><td>${esc(cat(t.categoryId)?.name ?? '-')}</td><td style="text-align:center">${t.type === 'income' ? 'รายรับ' : SCOPE_LABEL[t.scope]}</td><td style="text-align:center">${ROLE_LABEL[t.paidBy]}</td><td style="text-align:right;padding-right:5px">${formatBaht(t.amount)}</td></tr>`).join('')}
    </table>`;
  document.body.appendChild(el);
  try {
    await document.fonts?.ready;
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    const pageHeightPx = Math.floor((canvas.width * ph) / pw);
    for (let y = 0, page = 0; y < canvas.height; y += pageHeightPx, page++) {
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = Math.min(pageHeightPx, canvas.height - y);
      slice.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
      if (page) pdf.addPage();
      pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, (slice.height * pw) / canvas.width);
    }
    pdf.save(`family-money-${s.month}.pdf`);
  } finally {
    el.remove();
  }
}

function txRows(d: Snapshot, list = d.transactions.filter((t) => !t.deletedAt)) {
  const cat = (id: string) => d.categories.find((c) => c.id === id)?.name ?? '';
  return list
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => ({
      'วันที่ (ค.ศ.)': t.date,
      'วันที่ (พ.ศ.)': formatDateTH(t.date),
      ประเภท: t.type === 'income' ? 'รายรับ' : 'รายจ่าย',
      หมวดหมู่: cat(t.categoryId),
      รายละเอียด: t.description,
      'จำนวนเงิน (บาท)': t.amount / 100,
      ผู้จ่ายเงินจริง: ROLE_LABEL[t.paidBy],
      ผู้บันทึก: ROLE_LABEL[t.recordedBy],
      ลักษณะ: t.type === 'income' ? '-' : SCOPE_LABEL[t.scope],
      ผู้รับผิดชอบ: t.scope === 'shared' && t.type === 'expense' ? (t.allocation === 'ratio' ? 'ตามสัดส่วน' : `${ROLE_LABEL[t.allocation]} 100%`) : '-',
      วิธีชำระ: METHOD_LABEL[t.paymentMethod],
      หมายเหตุ: t.note ?? '',
    }));
}

export async function exportExcel(d: Snapshot, opts: { month?: string; settlement?: SettlementResult; isDemo: boolean }) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  if (opts.isDemo) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['โหมดสาธิต — ข้อมูลทั้งหมดในไฟล์นี้เป็นข้อมูลจำลอง']]), 'คำเตือน');
  const s = opts.settlement;
  if (s) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        [`สรุปยอดประจำเดือน${formatMonthTH(s.month)}`],
        ['สัดส่วน (สามี:ภรรยา)', `${s.husbandRatio}:${100 - s.husbandRatio}`],
        ['ค่าใช้จ่ายส่วนกลางทั้งหมด', s.sharedTotal / 100],
        ['สามีสำรองจ่าย', s.paid.husband / 100],
        ['ภรรยาสำรองจ่าย', s.paid.wife / 100],
        ['สามีควรรับผิดชอบ', s.responsible.husband / 100],
        ['ภรรยาควรรับผิดชอบ', s.responsible.wife / 100],
        ['ผู้ต้องโอนคืน', s.debtor ? ROLE_LABEL[s.debtor] : '-'],
        ['ยอดที่ต้องโอนคืน', s.amountDue / 100],
        ['โอนคืนแล้ว', Math.max(0, s.amountPaid) / 100],
        ['คงค้าง', s.remaining / 100],
        ['สถานะ', STATUS_LABEL[s.status]],
      ]),
      'สรุปยอด',
    );
  }
  const list = d.transactions.filter((t) => !t.deletedAt && (!opts.month || t.date.startsWith(opts.month)));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txRows(d, list)), 'รายการ');
  const pays = d.payments.filter((p) => !opts.month || p.month === opts.month);
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(pays.map((p) => ({ 'สำหรับเดือน': p.month, 'วันที่โอน': p.date, จาก: ROLE_LABEL[p.from], ถึง: ROLE_LABEL[p.to], 'จำนวนเงิน (บาท)': p.amount / 100, หมายเหตุ: p.note ?? '' }))),
    'การโอนคืน',
  );
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  download(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `family-money-${opts.month ?? 'all'}.xlsx`);
}

export function exportBackupJson(d: Snapshot, isDemo: boolean) {
  const payload = { app: 'family-money', version: 1, exportedAt: new Date().toISOString(), demo: isDemo, ...d };
  download(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `family-money-backup-${new Date().toISOString().slice(0, 10)}.json`);
}
