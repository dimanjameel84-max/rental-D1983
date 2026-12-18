import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AppLanguage, Currency, InsuranceRecord, OfficeSettings } from '../types/rental';
import {
  formatDayDate,
  formatMoney,
  getInsuranceCountdownLabel,
  getTodayISO,
} from '../lib/dateUtils';
import { deliverInsuranceDeposit, formatFirestoreActionError } from '../lib/firestoreService';
import { pickText } from '../lib/i18nViews';
import { AmountCurrencyComboInput, ComboSelectInput } from './ComboSelectInput';

const INSURANCE_NOTE_PRESETS_I18N: Record<AppLanguage, string[]> = {
  ar: [
    'تسليم كامل مبلغ التأمين دون استقطاع',
    'تم خصم قيمة مخالفة مرورية',
    'خصم تكاليف تنظيف / أضرار',
  ],
  ku: [
    'رادەستکرنا تەماما پارێ تەئمینێ بێ بڕین',
    'بهایێ غەراما هاتوچۆ هاتە بڕین',
    'بڕینا تێچوویێن شویشتن / زیانان',
  ],
  en: [
    'Full deposit refunded without deduction',
    'Traffic fine amount deducted',
    'Cleaning / damage charges deducted',
  ],
};

const INSURANCE_TEXT: Record<
  AppLanguage,
  {
    pendingKpi: string;
    dueKpi: string;
    returnedKpi: string;
    transferredKpi: string;
    tabPending: string;
    tabReturned: string;
    tabTransferred: string;
    tabAll: string;
    searchPh: string;
    thContract: string;
    thVehicle: string;
    thLessee: string;
    thReturnDate: string;
    thReviewDate: string;
    thStatus: string;
    thDeposit: string;
    thAction: string;
    empty: string;
    deliveredPrefix: string;
    transferredTo: string;
    deliveredAmount: string;
    deliverBtn: string;
    ended: string;
    modalTitlePrefix: string;
    depositedLabel: string;
    receiverLabel: string;
    amountCurrencyLabel: string;
    deliveryDateLabel: string;
    notesLabel: string;
    managerApprovalPh: string;
    cancel: string;
    saving: string;
    confirmDeliver: string;
    errReceiver: string;
    errAmount: string;
    currencyNotePrefix: string;
    deliveredToastPrefix: string;
    deliverErr: string;
  }
> = {
  ar: {
    pendingKpi: 'تأمينات معلقة',
    dueKpi: 'مستحقة التسليم',
    returnedKpi: 'تم تسليمها',
    transferredKpi: 'مرحّلة',
    tabPending: 'معلقة',
    tabReturned: 'مسلّمة',
    tabTransferred: 'مرحّلة',
    tabAll: 'الكل',
    searchPh: 'بحث...',
    thContract: 'العقد',
    thVehicle: 'المركبة',
    thLessee: 'المستأجر',
    thReturnDate: 'العودة',
    thReviewDate: 'المراجعة (20ي)',
    thStatus: 'الحالة',
    thDeposit: 'التأمين',
    thAction: 'إجراء',
    empty: 'لا توجد سجلات.',
    deliveredPrefix: 'سُلّم',
    transferredTo: 'رُحّل للعقد',
    deliveredAmount: 'المسلّم:',
    deliverBtn: 'تسليم',
    ended: 'منتهي',
    modalTitlePrefix: 'تسليم التأمين — عقد',
    depositedLabel: 'المودع:',
    receiverLabel: 'المستلم *',
    amountCurrencyLabel: 'المبلغ والعملة',
    deliveryDateLabel: 'التاريخ',
    notesLabel: 'ملاحظات (اختياري)',
    managerApprovalPh: 'بموافقة المدير:',
    cancel: 'إلغاء',
    saving: 'حفظ...',
    confirmDeliver: 'تأكيد التسليم',
    errReceiver: 'أدخل اسم المستلم',
    errAmount: 'أدخل مبلغاً صحيحاً',
    currencyNotePrefix: 'العملة:',
    deliveredToastPrefix: 'تم التسليم — عقد',
    deliverErr: 'تعذر التسليم',
  },
  ku: {
    pendingKpi: 'تەئمينێن هەلاویستی',
    dueKpi: 'بۆ رادەستکرنێ',
    returnedKpi: 'هاتینە دان',
    transferredKpi: 'ڤەگوهاستی',
    tabPending: 'هەلاویستی',
    tabReturned: 'هاتە دان',
    tabTransferred: 'ڤەگوهاستی',
    tabAll: 'هەمی',
    searchPh: 'لێگەڕیان...',
    thContract: 'گرێبەست',
    thVehicle: 'تورمبێل',
    thLessee: 'کرێگر',
    thReturnDate: 'زڤڕاندن',
    thReviewDate: 'پێداچوون (20ڕ)',
    thStatus: 'رەوش',
    thDeposit: 'تەئمین',
    thAction: 'كار',
    empty: 'چ تۆمار نینن.',
    deliveredPrefix: 'هاتە دان',
    transferredTo: 'بۆ گرێبەستا',
    deliveredAmount: 'رادەستکری:',
    deliverBtn: 'رادەستکرن',
    ended: 'تەمام',
    modalTitlePrefix: 'رادەستکرنا تەئمینێ —',
    depositedLabel: 'پارێ دانای:',
    receiverLabel: 'وەرگر *',
    amountCurrencyLabel: 'بڕ و دراڤ',
    deliveryDateLabel: 'رێکەوت',
    notesLabel: 'تێبینی (ئیختیاری)',
    managerApprovalPh: 'ب ڕەزامەندیا رێڤەبەرى:',
    cancel: 'پاشگەزبوون',
    saving: 'پاراستن...',
    confirmDeliver: 'پشتڕاستکرن',
    errReceiver: 'ناڤێ وەرگری بنڤیسە',
    errAmount: 'بڕەکێ دروست بنڤیسە',
    currencyNotePrefix: 'دراڤ:',
    deliveredToastPrefix: 'تەئمین هاتە دان —',
    deliverErr: 'نەهاتە تۆمارکرن',
  },
  en: {
    pendingKpi: 'Pending',
    dueKpi: 'Due Now',
    returnedKpi: 'Refunded',
    transferredKpi: 'Carried',
    tabPending: 'Pending',
    tabReturned: 'Refunded',
    tabTransferred: 'Carried',
    tabAll: 'All',
    searchPh: 'Search...',
    thContract: '#',
    thVehicle: 'Vehicle',
    thLessee: 'Lessee',
    thReturnDate: 'Returned',
    thReviewDate: 'Review (20d)',
    thStatus: 'Status',
    thDeposit: 'Deposit',
    thAction: 'Action',
    empty: 'No records.',
    deliveredPrefix: 'Refunded',
    transferredTo: 'Carried to #',
    deliveredAmount: 'Paid:',
    deliverBtn: 'Refund',
    ended: 'Done',
    modalTitlePrefix: 'Refund Deposit #',
    depositedLabel: 'Held:',
    receiverLabel: 'Received By *',
    amountCurrencyLabel: 'Amount & Currency',
    deliveryDateLabel: 'Date',
    notesLabel: 'Notes (Optional)',
    managerApprovalPh: 'Approved by:',
    cancel: 'Cancel',
    saving: 'Saving...',
    confirmDeliver: 'Confirm Refund',
    errReceiver: 'Enter receiver name',
    errAmount: 'Enter valid amount',
    currencyNotePrefix: 'Currency:',
    deliveredToastPrefix: 'Refunded deposit #',
    deliverErr: 'Refund failed',
  },
};

interface InsuranceViewProps {
  uid: string;
  settings: OfficeSettings;
  records: InsuranceRecord[];
  lang?: AppLanguage;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const InsuranceView: React.FC<InsuranceViewProps> = ({
  uid,
  settings,
  records,
  lang = 'ar',
  onRefresh,
  onNotify,
}) => {
  const t = pickText(lang, INSURANCE_TEXT);
  const notePresets = pickText(lang, INSURANCE_NOTE_PRESETS_I18N);
  const [statusFilter, setStatusFilter] = useState<'pending' | 'returned' | 'transferred' | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<InsuranceRecord | null>(null);

  const [receiverName, setReceiverName] = useState('');
  const [returnedAmount, setReturnedAmount] = useState('');
  const [returnedCurrency, setReturnedCurrency] = useState<Currency>(settings.currency || '$');
  const [deductionNotes, setDeductionNotes] = useState('');
  const [deliveredAt, setDeliveredAt] = useState(getTodayISO());
  const [saving, setSaving] = useState(false);

  const counts = useMemo(() => {
    let pending = 0;
    let dueOrOverdue = 0;
    let returned = 0;
    let transferred = 0;
    for (const r of records) {
      if (r.status === 'pending') {
        pending += 1;
        const c = getInsuranceCountdownLabel(r.reviewDate, lang);
        if (c.tone === 'due' || c.tone === 'overdue') {
          dueOrOverdue += 1;
        }
      } else if (r.status === 'returned') {
        returned += 1;
      } else if (r.status === 'transferred') {
        transferred += 1;
      }
    }
    return { pending, dueOrOverdue, returned, transferred };
  }, [records, lang]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(r.contractNo).includes(q) ||
        r.regNo.toLowerCase().includes(q) ||
        r.lesseeName.toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q)
      );
    });
  }, [records, statusFilter, search]);

  const openDeliverModal = (r: InsuranceRecord) => {
    setSelectedRecord(r);
    setReceiverName(r.lesseeName || '');
    setReturnedAmount(String(r.depositAmount));
    setReturnedCurrency(r.depositCurrency || settings.currency || '$');
    setDeductionNotes('');
    setDeliveredAt(getTodayISO());
  };

  const handleDeliverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    if (!receiverName.trim()) {
      onNotify(t.errReceiver, 'error');
      return;
    }
    const amt = Number(returnedAmount || 0);
    if (amt < 0) {
      onNotify(t.errAmount, 'error');
      return;
    }
    const currencyNote =
      returnedCurrency !== selectedRecord.depositCurrency
        ? `[${t.currencyNotePrefix} ${amt} ${returnedCurrency}]`
        : '';
    const finalNotes = [deductionNotes.trim(), currencyNote].filter(Boolean).join(' · ');
    setSaving(true);
    try {
      await deliverInsuranceDeposit(uid, selectedRecord.id, {
        receiverName: receiverName.trim(),
        deductionNotes: finalNotes,
        returnedAmount: amt,
        deliveredAt,
      });
      onNotify(`${t.deliveredToastPrefix} #${selectedRecord.contractNo}`);
      setSelectedRecord(null);
      await onRefresh();
    } catch (err) {
      onNotify(formatFirestoreActionError(err, t.deliverErr), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card-custom p-3.5 sm:p-4">
          <div className="text-xs font-medium text-[var(--theme-text-muted)]">{t.pendingKpi}</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num">{counts.pending}</div>
        </div>
        <div className="card-custom p-3.5 sm:p-4">
          <div className="text-xs font-medium text-[var(--theme-text-muted)]">{t.dueKpi}</div>
          <div className="mt-1.5 text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono-num">{counts.dueOrOverdue}</div>
        </div>
        <div className="card-custom p-3.5 sm:p-4">
          <div className="text-xs font-medium text-[var(--theme-text-muted)]">{t.returnedKpi}</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-num">{counts.returned}</div>
        </div>
        <div className="card-custom p-3.5 sm:p-4">
          <div className="text-xs font-medium text-[var(--theme-text-muted)]">{t.transferredKpi}</div>
          <div className="mt-1.5 text-2xl font-bold text-[var(--theme-text-main)] font-mono-num">{counts.transferred}</div>
        </div>
      </div>

      {/* Records Table */}
      <div className="card-custom overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-[var(--theme-border-soft)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[var(--theme-surface-light)] border border-[var(--theme-border-soft)] rounded-xl max-w-full overflow-x-auto">
            {(
              [
                { id: 'pending', label: `${t.tabPending} (${counts.pending})` },
                { id: 'returned', label: `${t.tabReturned} (${counts.returned})` },
                { id: 'transferred', label: `${t.tabTransferred} (${counts.transferred})` },
                { id: 'all', label: `${t.tabAll} (${records.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-[var(--theme-accent-primary)] text-white shadow-xs'
                    : 'text-[var(--theme-text-muted)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 opacity-50 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPh}
              className="hotel-input w-full ps-9 pe-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="bg-[var(--theme-surface-light)] text-[var(--theme-text-muted)] border-b border-[var(--theme-border-soft)]">
              <tr>
                <th className="px-4 py-3 font-semibold">{t.thContract}</th>
                <th className="px-4 py-3 font-semibold">{t.thVehicle}</th>
                <th className="px-4 py-3 font-semibold">{t.thLessee}</th>
                <th className="px-4 py-3 font-semibold">{t.thReturnDate}</th>
                <th className="px-4 py-3 font-semibold">{t.thReviewDate}</th>
                <th className="px-4 py-3 font-semibold">{t.thStatus}</th>
                <th className="px-4 py-3 font-semibold">{t.thDeposit}</th>
                <th className="px-4 py-3 font-semibold">{t.thAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border-soft)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[var(--theme-text-muted)]">
                    {t.empty}
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const countdown = getInsuranceCountdownLabel(r.reviewDate, lang);
                  return (
                    <tr key={r.id} className="hover:bg-[var(--theme-surface-light)]">
                      <td className="px-4 py-3 font-mono-num font-bold">#{r.contractNo}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{r.regNo}</div>
                        <div className="text-[var(--theme-text-muted)]">
                          {r.brand} {r.group || ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{r.lesseeName}</div>
                        {r.phone && <div className="text-[var(--theme-text-muted)] font-mono-num">{r.phone}</div>}
                      </td>
                      <td className="px-4 py-3 font-mono-num">{formatDayDate(r.returnDate, lang)}</td>
                      <td className="px-4 py-3 font-mono-num">{formatDayDate(r.reviewDate, lang)}</td>
                      <td className="px-4 py-3">
                        {r.status === 'pending' && (
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              countdown.tone === 'overdue'
                                ? 'text-rose-600 dark:text-rose-400'
                                : countdown.tone === 'due'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-teal-600 dark:text-teal-400'
                            }`}
                          >
                            {countdown.tone === 'overdue' ? (
                              <ShieldAlert className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            {countdown.label}
                          </span>
                        )}
                        {r.status === 'returned' && (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t.deliveredPrefix} ({r.receiverName})
                            </span>
                            {r.deductionNotes && (
                              <div className="text-[11px] text-[var(--theme-text-muted)]">{r.deductionNotes}</div>
                            )}
                          </div>
                        )}
                        {r.status === 'transferred' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text-muted)]">
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            {t.transferredTo} #{r.transferredToContractNo}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono-num">
                        <div className="font-bold">
                          {formatMoney(r.depositAmount, r.depositCurrency)}
                        </div>
                        {r.status === 'returned' && r.returnedAmount !== undefined && (
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            {t.deliveredAmount} {formatMoney(r.returnedAmount, r.depositCurrency)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {r.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => openDeliverModal(r)}
                            className="btn-grad-teal px-3 py-1.5 text-[11px] whitespace-nowrap"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {t.deliverBtn}
                          </button>
                        ) : (
                          <span className="text-[var(--theme-text-muted)] font-mono-num">
                            {r.deliveredAt ? formatDayDate(r.deliveredAt, lang) : t.ended}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deliver Insurance Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleDeliverSubmit}
            className="card-custom max-w-md w-full p-4 sm:p-5 space-y-4 shadow-xl max-h-[94dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--theme-border-soft)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--theme-heading)]">
                  {t.modalTitlePrefix} #{selectedRecord.contractNo}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  {selectedRecord.lesseeName} · {selectedRecord.regNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="p-1 opacity-60 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="hotel-subtle-box p-3 flex items-center justify-between text-xs">
              <span className="text-[var(--theme-text-muted)]">{t.depositedLabel}</span>
              <span className="font-bold text-sm font-mono-num">
                {formatMoney(selectedRecord.depositAmount, selectedRecord.depositCurrency)}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">{t.receiverLabel}</label>
                <input
                  required
                  type="text"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  className="hotel-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                    {t.amountCurrencyLabel}
                  </label>
                  <AmountCurrencyComboInput
                    amount={returnedAmount}
                    onAmountChange={setReturnedAmount}
                    currency={returnedCurrency}
                    onCurrencyChange={setReturnedCurrency}
                    ariaLabel={t.amountCurrencyLabel}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">{t.deliveryDateLabel}</label>
                  <input
                    type="date"
                    value={deliveredAt}
                    onChange={(e) => setDeliveredAt(e.target.value)}
                    className="hotel-input w-full px-3 py-2 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                  {t.notesLabel}
                </label>
                <ComboSelectInput
                  value={deductionNotes}
                  onChange={setDeductionNotes}
                  options={notePresets}
                  placeholder={`${t.managerApprovalPh} ${settings.managerName || '—'}`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="px-4 py-2 text-xs font-semibold bg-[var(--theme-surface-light)] border border-[var(--theme-border-soft)] rounded-xl"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-grad-success px-5 py-2 text-xs disabled:opacity-60"
              >
                {saving ? t.saving : t.confirmDeliver}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
