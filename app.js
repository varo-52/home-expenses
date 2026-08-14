const defaultBills = ['الإيجار', 'الماء', 'الكهرباء', 'الواي فاي', 'النفايات'];
const storageKey = 'qismat-albait-v1';
const $ = (selector) => document.querySelector(selector);
const billId = () => `bill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
let state = JSON.parse(localStorage.getItem(storageKey) || 'null') || {
  month: new Date().toISOString().slice(0, 7), count: 4,
  bills: defaultBills.map(name => ({ id: billId(), name, amount: 0 })), residents: []
};

state.bills = state.bills.map(bill => ({ ...bill, id: bill.id || billId() }));
function money(value) { return `${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} FRw`; }
function total() { return state.bills.reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0); }
function share() { return state.count ? total() / state.count : 0; }
function billShare(bill) { return state.count ? (Number(bill.amount) || 0) / state.count : 0; }
function syncResidents() {
  state.residents = Array.from({ length: state.count }, (_, i) => {
    const resident = state.residents[i] || { name: `الشخص ${i + 1}`, payments: {}, note: '' };
    if (!resident.payments) resident.payments = {};
    if (!resident.note) resident.note = '';
    return resident;
  });
}
function paidAmount() { return state.residents.reduce((sum, resident) => sum + state.bills.reduce((sub, bill) => sub + (resident.payments[bill.id] ? billShare(bill) : 0), 0), 0); }
function fullyPaid(resident) { return state.bills.length > 0 && state.bills.every(bill => resident.payments[bill.id]); }
function escapeHTML(value) { return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'); }
function save() { localStorage.setItem(storageKey, JSON.stringify(state)); $('#saveNote').textContent = 'تم حفظ التغييرات تلقائياً على هذا الجهاز.'; }
function render() {
  syncResidents(); $('#month').value = state.month; $('#residentCount').value = state.count;
  $('#currentMonth').textContent = new Date(`${state.month}-01`).toLocaleDateString('ar-SA', { month: 'long', year: 'numeric' });
  $('#totalAmount').textContent = money(total()); $('#shareAmount').textContent = money(share());
  const complete = state.residents.filter(fullyPaid).length;
  $('#paidStatus').textContent = `${complete} من ${state.count} أكملوا الدفع`;
  $('#remainingAmount').textContent = money(Math.max(0, total() - paidAmount()));
  const bills = $('#bills'); bills.innerHTML = '';
  state.bills.forEach((bill, i) => {
    const node = $('#billTemplate').content.cloneNode(true); const row = node.querySelector('.bill-row');
    row.querySelector('.bill-name').value = bill.name; row.querySelector('.bill-amount').value = bill.amount || '';
    row.querySelector('.bill-name').oninput = e => { state.bills[i].name = e.target.value; save(); };
    row.querySelector('.bill-amount').onchange = e => { state.bills[i].amount = Number(e.target.value) || 0; save(); render(); };
    row.querySelector('.remove-bill').onclick = () => { state.bills.splice(i, 1); save(); render(); }; bills.append(node);
  });
  const residents = $('#residents'); residents.innerHTML = '';
  state.residents.forEach((resident, i) => {
    const row = document.createElement('div'); row.className = 'resident';
    const checks = state.bills.map(bill => `<label class="check"><input type="checkbox" data-bill-id="${bill.id}" ${resident.payments[bill.id] ? 'checked' : ''}><span>${escapeHTML(bill.name)}</span><span class="bill-share">${money(billShare(bill))}</span></label>`).join('');
    row.innerHTML = `<div class="resident-head"><input type="text" value="${escapeHTML(resident.name)}" aria-label="اسم الساكن"><span class="share">الإجمالي: ${money(share())}</span></div><div class="payment-items">${checks || '<span class="hint">أضف فاتورة أولاً.</span>'}</div><textarea class="resident-note" rows="2" placeholder="ملاحظة خاصة بهذا الشخص...">${escapeHTML(resident.note)}</textarea>`;
    row.querySelector('input[type=text]').oninput = e => { state.residents[i].name = e.target.value; save(); };
    row.querySelectorAll('input[type=checkbox]').forEach(check => check.onchange = e => { state.residents[i].payments[e.target.dataset.billId] = e.target.checked; save(); render(); });
    row.querySelector('.resident-note').oninput = e => { state.residents[i].note = e.target.value; save(); };
    residents.append(row);
  });
}
$('#month').onchange = e => { state.month = e.target.value; save(); render(); };
$('#residentCount').onchange = e => { state.count = Math.max(1, Number(e.target.value) || 1); save(); render(); };
$('#addBill').onclick = () => { state.bills.push({ id: billId(), name: 'فاتورة جديدة', amount: 0 }); save(); render(); };
$('#resetMonth').onclick = () => { state.month = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString().slice(0, 7); state.bills.forEach(b => b.amount = 0); state.residents.forEach(r => { r.payments = {}; r.note = ''; }); save(); render(); };
$('#copyMessage').onclick = async () => {
  const lines = state.bills.map(b => `- ${b.name}: ${money(b.amount)}`).join('\n');
  const names = state.residents.map(r => { const note = r.note.trim() ? ` — ملاحظة: ${r.note.trim()}` : ''; return `${fullyPaid(r) ? '✅' : '⬜'} ${r.name} (${state.bills.filter(b => r.payments[b.id]).length}/${state.bills.length} فواتير)${note}`; }).join('\n');
  const message = `حساب البيت لشهر ${$('#currentMonth').textContent}\n\n${lines}\n\nالإجمالي: ${money(total())}\nنصيب الشخص: ${money(share())}\n\nحالة الدفع:\n${names}`;
  try { await navigator.clipboard.writeText(message); $('#copyMessage').textContent = 'تم النسخ ✓'; setTimeout(() => $('#copyMessage').textContent = 'نسخ رسالة واتساب', 1800); } catch { alert(message); }
};
render();
