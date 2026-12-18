import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  Map as MapIcon,
  Printer,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  AuditLogCategory,
  Booking,
  Contract,
  OfficeSettings,
  SessionActor,
  Vehicle,
} from '../types/rental';
import {
  findVehicleConflicts,
  formatDateTimeDisplay,
  formatMoney,
  getContractDueStatus,
  getVehicleDisplayTitle,
  nowTimeHms,
  todayIsoDate,
} from '../lib/rentalUtils';
import {
  formatFirestoreActionError,
  replaceContractVehicle,
  updateBooking,
} from '../lib/firestoreService';
import {
  getLocalizedOfficeName,
  getLocalizedVehicleCategory,
  getLocalizedVehicleStatus,
  pickText,
} from '../lib/i18nViews';
import { formatDayDate } from '../lib/dateUtils';
import { printElementA4 } from '../lib/pngExport';
import { getLangDir } from '../lib/uiI18n';
import { ComboSelectInput } from './ComboSelectInput';

const SWAP_REASON_BY_LANG: Record<AppLanguage, string[]> = {
  ar: [
    'عطل ميكانيكي / صيانة طارئة',
    'طلب الزبون ترقية / تغيير الفئة',
    'موعد صيانة دورية',
    'حادث / خدش يتطلب فحص',
    'سبب تشغيلي آخر',
  ],
  ku: [
    'تێكچوونا ميكانيكى / صيانا ب له ز',
    'داخوازا كڕيارى بۆ گوهۆڕينا جۆرى',
    'ژڤانێ صيانا دەورى',
    'ڕويدان / شوينەوار پێدڤى پشكنينێ يە',
    'ئەگەرەكێ دى يێ كارى',
  ],
  en: [
    'Mechanical issue / emergency service',
    'Customer requested upgrade / change',
    'Scheduled maintenance',
    'Incident / inspection required',
    'Other operational reason',
  ],
};

const SWAP_NOTE_BY_LANG: Record<AppLanguage, string[]> = {
  ar: [
    'ضعف التبريد أو طلب سيارة دفع رباعي أوسع',
    'إضاءة تنبيه فحص المحرك',
    'طلب العميل ترقية الفئة وتجديد المدة',
  ],
  ku: [
    'لاوازيا تەبريدێ يان داخوازا تورمبێلەكا مەزنتر',
    'هەلبوونا گڵۆپا پشكنينا مەكينێ',
    'داخوازا كڕيارى بۆ بلندكرنا ئاستێ تورمبێلێ',
  ],
  en: [
    'Weak A/C or customer requested a larger SUV',
    'Check-engine warning light',
    'Customer requested upgrade and extension',
  ],
};

const OP_TEXT: Record<
  AppLanguage,
  {
    swapTitle: string;
    noActiveContracts: string;
    noReplacementVehicles: string;
    contractWord: string;
    activeContractLabel: string;
    replacementVehicleLabel: string;
    oldStatusLabel: string;
    optMaint: string;
    optCleaning: string;
    optAvailable: string;
    reasonLabel: string;
    reasonPh: string;
    swapDateTimeLabel: string;
    odoInLabel: string;
    odoOutLabel: string;
    problemNoteLabel: string;
    problemNotePh: string;
    cancel: string;
    swapping: string;
    confirmSwap: string;
    swapOk: (no: number, reg: string) => string;
    swapErr: string;
    transferTitle: string;
    noActiveBookings: string;
    noOtherVehicles: string;
    bookingWord: string;
    targetBookingLabel: string;
    altVehicleLabel: string;
    conflictHeading: string;
    conflictErr: string;
    transferring: string;
    confirmTransfer: string;
    transferOk: (no: number, reg: string) => string;
    transferErr: string;
    mapTitle: string;
    mapSubtitle: (n: number) => string;
    printMap: string;
    close: string;
    availableLbl: string;
    rentedLbl: string;
    bookedLbl: string;
    cleaningLbl: string;
    maintLbl: string;
    overdueLbl: string;
    dueTodayLbl: string;
    bookedPrefix: string;
  }
> = {
  ar: {
    swapTitle: 'استبدال مركبة العقد',
    noActiveContracts: 'لا توجد عقود نشطة',
    noReplacementVehicles: 'لا توجد مركبات بديلة متاحة',
    contractWord: 'عقد',
    activeContractLabel: 'العقد النشط',
    replacementVehicleLabel: 'المركبة البديلة',
    oldStatusLabel: 'حالة المركبة السابقة',
    optMaint: 'صيانة',
    optCleaning: 'تجهيز وغسيل',
    optAvailable: 'متاحة',
    reasonLabel: 'سبب الاستبدال',
    reasonPh: 'سبب الاستبدال...',
    swapDateTimeLabel: 'تاريخ ووقت الاستبدال',
    odoInLabel: 'عداد المسترجعة',
    odoOutLabel: 'عداد البديلة',
    problemNoteLabel: 'ملاحظة',
    problemNotePh: 'تفاصيل أو ملاحظة...',
    cancel: 'إلغاء',
    swapping: 'جاري...',
    confirmSwap: 'تثبيت الاستبدال',
    swapOk: (no, reg) => `تم استبدال العقد #${no} إلى ${reg}`,
    swapErr: 'تعذر الاستبدال',
    transferTitle: 'نقل حجز لمركبة أخرى',
    noActiveBookings: 'لا توجد حجوزات نشطة',
    noOtherVehicles: 'لا توجد مركبات أخرى',
    bookingWord: 'حجز',
    targetBookingLabel: 'الحجز',
    altVehicleLabel: 'المركبة البديلة',
    conflictHeading: 'تعارض تواريخ:',
    conflictErr: 'تعارض في التواريخ',
    transferring: 'جاري...',
    confirmTransfer: 'نقل الحجز',
    transferOk: (no, reg) => `تم نقل الحجز #${no} إلى ${reg}`,
    transferErr: 'تعذر النقل',
    mapTitle: 'خريطة الأسطول (A4)',
    mapSubtitle: (n) => `حالة الأسطول (${n})`,
    printMap: 'طباعة A4',
    close: 'إغلاق',
    availableLbl: 'متاحة',
    rentedLbl: 'مؤجرة',
    bookedLbl: 'محجوزة',
    cleaningLbl: 'تجهيز',
    maintLbl: 'صيانة',
    overdueLbl: 'متأخر!',
    dueTodayLbl: 'إرجاع اليوم',
    bookedPrefix: 'محجوزة:',
  },
  ku: {
    swapTitle: 'گوهۆڕينا تورمبێلا گرێبەستێ',
    noActiveContracts: 'چ گرێبەستێن چالاك نينن',
    noReplacementVehicles: 'چ تورمبێلێن جێگر نينن',
    contractWord: 'گرێبەست',
    activeContractLabel: 'گرێبەستا چالاك',
    replacementVehicleLabel: 'تورمبێلا جێگر',
    oldStatusLabel: 'رەوشا تورمبێلا بەرێ',
    optMaint: 'صيانە',
    optCleaning: 'شويشتن',
    optAvailable: 'بەردەست',
    reasonLabel: 'ئەگەر',
    reasonPh: 'ئەگەرێ گوهۆڕينێ...',
    swapDateTimeLabel: 'بەروار و دەم',
    odoInLabel: 'كيلۆمەترێ زڤڕاندى',
    odoOutLabel: 'كيلۆمەترێ جێگر',
    problemNoteLabel: 'تێبينى',
    problemNotePh: 'تێبينييا كێشێ يان كڕيارى...',
    cancel: 'پاشگەزبوون',
    swapping: 'پاشكەفتكرن...',
    confirmSwap: 'پەسەندكرن',
    swapOk: (no, reg) => `گرێبەست #${no} هاتە گوهۆڕين بۆ ${reg}`,
    swapErr: 'گوهۆڕين سەرنەكەفت',
    transferTitle: 'ڤەگوهاستنا حەجزى',
    noActiveBookings: 'چ حەجزێن چالاك نينن',
    noOtherVehicles: 'چ تورمبێلێن دى نينن',
    bookingWord: 'حەجز',
    targetBookingLabel: 'حەجز',
    altVehicleLabel: 'تورمبێلا جێگر',
    conflictHeading: 'تێكچوونا بەرواران:',
    conflictErr: 'تێكچوونا بەرواران هەيە',
    transferring: 'ڤەگوهاستن...',
    confirmTransfer: 'پەسەندكرن',
    transferOk: (no, reg) => `حەجز #${no} بۆ ${reg} هاتە ڤەگوهاستن`,
    transferErr: 'ڤەگوهاستن سەرنەكەفت',
    mapTitle: 'نەخشێ تورمبێلان (A4)',
    mapSubtitle: (n) => `رەوشا تورمبێلان (${n})`,
    printMap: 'چاپكرنا A4',
    close: 'گرتن',
    availableLbl: 'بەردەست',
    rentedLbl: 'ب كرێداى',
    bookedLbl: 'حەجزكرى',
    cleaningLbl: 'ئامادەكرن',
    maintLbl: 'صيانە',
    overdueLbl: 'گيروبووى!',
    dueTodayLbl: 'زڤڕاندن ئەڤرۆ',
    bookedPrefix: 'حەجزكرى:',
  },
  en: {
    swapTitle: 'Swap Contract Vehicle',
    noActiveContracts: 'No active contracts',
    noReplacementVehicles: 'No replacement vehicles available',
    contractWord: 'Contract',
    activeContractLabel: 'Active Contract',
    replacementVehicleLabel: 'Replacement Vehicle',
    oldStatusLabel: 'Previous Vehicle Status',
    optMaint: 'Maintenance',
    optCleaning: 'Cleaning',
    optAvailable: 'Available',
    reasonLabel: 'Reason',
    reasonPh: 'Swap reason...',
    swapDateTimeLabel: 'Swap Date & Time',
    odoInLabel: 'Returned Odo',
    odoOutLabel: 'Replacement Odo',
    problemNoteLabel: 'Note',
    problemNotePh: 'Issue or note...',
    cancel: 'Cancel',
    swapping: 'Saving...',
    confirmSwap: 'Confirm Swap',
    swapOk: (no, reg) => `Contract #${no} swapped to ${reg}`,
    swapErr: 'Swap failed',
    transferTitle: 'Transfer Booking',
    noActiveBookings: 'No active bookings',
    noOtherVehicles: 'No other vehicles',
    bookingWord: 'Booking',
    targetBookingLabel: 'Booking',
    altVehicleLabel: 'Target Vehicle',
    conflictHeading: 'Date conflict:',
    conflictErr: 'Date conflict detected',
    transferring: 'Saving...',
    confirmTransfer: 'Confirm Transfer',
    transferOk: (no, reg) => `Booking #${no} moved to ${reg}`,
    transferErr: 'Transfer failed',
    mapTitle: 'Fleet Status Map (A4)',
    mapSubtitle: (n) => `Fleet (${n})`,
    printMap: 'Print A4',
    close: 'Close',
    availableLbl: 'Available',
    rentedLbl: 'Rented',
    bookedLbl: 'Booked',
    cleaningLbl: 'Cleaning',
    maintLbl: 'Maint.',
    overdueLbl: 'Overdue!',
    dueTodayLbl: 'Due Today',
    bookedPrefix: 'Booked:',
  },
};

interface SwapContractVehicleModalProps {
  uid: string;
  vehicles: Vehicle[];
  contracts: Contract[];
  actor: SessionActor;
  lang?: AppLanguage;
  initialContract?: Contract | null;
  onRefresh: () => Promise<void>;
  onRecordAudit?: (category: AuditLogCategory, action: string, target: string, details: string) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onClose: () => void;
}

export function SwapContractVehicleModal({
  uid,
  vehicles,
  contracts,
  lang = 'ar',
  initialContract,
  onRefresh,
  onRecordAudit,
  onNotify,
  onClose,
}: SwapContractVehicleModalProps) {
  const tx = pickText(lang, OP_TEXT);
  const reasonOptions = pickText(lang, SWAP_REASON_BY_LANG);
  const notePresets = pickText(lang, SWAP_NOTE_BY_LANG);

  const activeContracts = useMemo(
    () => contracts.filter((c) => c.status === 'active'),
    [contracts]
  );

  const [contractId, setContractId] = useState(
    initialContract?.id || activeContracts[0]?.id || ''
  );
  const selectedContract = useMemo(
    () => activeContracts.find((c) => c.id === contractId) || activeContracts[0] || null,
    [activeContracts, contractId]
  );

  const candidateVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          v.id !== selectedContract?.vehicleId &&
          (v.status === 'available' || v.status === 'cleaning')
      ),
    [vehicles, selectedContract?.vehicleId]
  );

  const [targetVehicleId, setTargetVehicleId] = useState(candidateVehicles[0]?.id || '');
  const [oldStatus, setOldStatus] = useState<'available' | 'cleaning' | 'maintenance'>('maintenance');
  const [swapReason, setSwapReason] = useState(reasonOptions[0]);
  const [problemNote, setProblemNote] = useState('');
  const [swappedAtDate, setSwappedAtDate] = useState(todayIsoDate());
  const [swappedAtTime, setSwappedAtTime] = useState(nowTimeHms());
  const [odometerIn, setOdometerIn] = useState(0);
  const [odometerOut, setOdometerOut] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const targetVehicle = useMemo(
    () => candidateVehicles.find((v) => v.id === targetVehicleId) || candidateVehicles[0] || null,
    [candidateVehicles, targetVehicleId]
  );

  async function handleSwap(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedContract || !targetVehicle) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await replaceContractVehicle(uid, selectedContract, targetVehicle, {
        oldVehicleNextStatus: oldStatus,
        reason: swapReason,
        problemNote,
        swappedAtDate,
        swappedAtTime,
        odometerIn: odometerIn || undefined,
        odometerOut: odometerOut || undefined,
      });

      if (onRecordAudit) {
        await onRecordAudit(
          'contract',
          `${tx.swapTitle} #${selectedContract.contractNo}`,
          `${selectedContract.regNo} -> ${targetVehicle.regNo}`,
          `${selectedContract.lesseeName} · ${swapReason}`
        );
      }

      await onRefresh();
      onNotify(tx.swapOk(selectedContract.contractNo, targetVehicle.regNo));
      onClose();
    } catch (err) {
      const msg = formatFirestoreActionError(err, tx.swapErr);
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="card-custom max-w-2xl w-full max-h-[94dvh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 rounded-t-[16px] border-b border-[var(--theme-border-soft)] bg-[var(--theme-surface-light)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm sm:text-base font-extrabold min-w-0">
            <ArrowLeftRight className="w-5 h-5 text-[var(--theme-accent-primary)] shrink-0" />
            <span className="truncate">{tx.swapTitle}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg opacity-70 hover:opacity-100 shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeContracts.length === 0 ? (
          <div className="p-8 text-center text-sm opacity-75">{tx.noActiveContracts}</div>
        ) : candidateVehicles.length === 0 ? (
          <div className="p-8 text-center text-sm opacity-75">{tx.noReplacementVehicles}</div>
        ) : (
          <form onSubmit={handleSwap} className="p-4 sm:p-5 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-bold text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">{tx.activeContractLabel}</label>
              <select
                value={selectedContract?.id || ''}
                onChange={(e) => setContractId(e.target.value)}
                className="hotel-select w-full px-3 py-2 text-xs font-bold"
              >
                {activeContracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {tx.contractWord} #{c.contractNo} — {c.lesseeName} ({c.vehicleCode || c.regNo} · {c.regNo})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>div]:min-w-0">
              <div>
                <label className="block text-xs font-bold mb-1">{tx.replacementVehicleLabel}</label>
                <select
                  value={targetVehicle?.id || ''}
                  onChange={(e) => setTargetVehicleId(e.target.value)}
                  className="hotel-select w-full px-3 py-2 text-xs font-bold"
                >
                  {candidateVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.code || v.regNo} — {getVehicleDisplayTitle(v)} ({v.regNo})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{tx.oldStatusLabel}</label>
                <select
                  value={oldStatus}
                  onChange={(e) =>
                    setOldStatus(e.target.value as 'available' | 'cleaning' | 'maintenance')
                  }
                  className="hotel-select w-full px-3 py-2 text-xs font-bold"
                >
                  <option value="maintenance">{tx.optMaint}</option>
                  <option value="cleaning">{tx.optCleaning}</option>
                  <option value="available">{tx.optAvailable}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>div]:min-w-0">
              <div>
                <label className="block text-xs font-bold mb-1">{tx.reasonLabel}</label>
                <ComboSelectInput
                  value={swapReason}
                  onChange={setSwapReason}
                  options={reasonOptions}
                  placeholder={tx.reasonPh}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{tx.swapDateTimeLabel}</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="date"
                    value={swappedAtDate}
                    onChange={(e) => setSwappedAtDate(e.target.value)}
                    className="hotel-input w-full px-2 py-2 text-xs font-mono-num"
                  />
                  <input
                    type="time"
                    step="1"
                    value={swappedAtTime}
                    onChange={(e) => setSwappedAtTime(e.target.value)}
                    className="hotel-input w-full px-2 py-2 text-xs font-mono-num"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>div]:min-w-0">
              <div>
                <label className="block text-xs font-bold mb-1">{tx.odoInLabel}</label>
                <input
                  type="number"
                  min={0}
                  value={odometerIn}
                  onChange={(e) => setOdometerIn(Math.max(0, Number(e.target.value) || 0))}
                  className="hotel-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{tx.odoOutLabel}</label>
                <input
                  type="number"
                  min={0}
                  value={odometerOut}
                  onChange={(e) => setOdometerOut(Math.max(0, Number(e.target.value) || 0))}
                  className="hotel-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">{tx.problemNoteLabel}</label>
              <ComboSelectInput
                value={problemNote}
                onChange={setProblemNote}
                options={notePresets}
                placeholder={tx.problemNotePh}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-grad-cancel px-4 py-2 text-xs">
                {tx.cancel}
              </button>
              <button type="submit" disabled={busy} className="btn-grad-primary px-5 py-2 text-xs">
                {busy ? tx.swapping : tx.confirmSwap}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface TransferBookingVehicleModalProps {
  uid: string;
  vehicles: Vehicle[];
  contracts: Contract[];
  bookings: Booking[];
  lang?: AppLanguage;
  initialBooking?: Booking | null;
  onRefresh: () => Promise<void>;
  onRecordAudit?: (category: AuditLogCategory, action: string, target: string, details: string) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onClose: () => void;
}

export function TransferBookingVehicleModal({
  uid,
  vehicles,
  contracts,
  bookings,
  lang = 'ar',
  initialBooking,
  onRefresh,
  onRecordAudit,
  onNotify,
  onClose,
}: TransferBookingVehicleModalProps) {
  const tx = pickText(lang, OP_TEXT);
  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'active' || b.status === 'pending' || b.status === 'confirmed'
      ),
    [bookings]
  );

  const [bookingId, setBookingId] = useState(
    initialBooking?.id || activeBookings[0]?.id || ''
  );
  const selectedBooking = useMemo(
    () => activeBookings.find((b) => b.id === bookingId) || activeBookings[0] || null,
    [activeBookings, bookingId]
  );

  const otherVehicles = useMemo(
    () => vehicles.filter((v) => v.id !== selectedBooking?.vehicleId),
    [vehicles, selectedBooking?.vehicleId]
  );
  const [targetVehicleId, setTargetVehicleId] = useState(otherVehicles[0]?.id || '');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const targetVehicle = useMemo(
    () => otherVehicles.find((v) => v.id === targetVehicleId) || otherVehicles[0] || null,
    [otherVehicles, targetVehicleId]
  );

  const conflicts = useMemo(() => {
    if (!selectedBooking || !targetVehicle) return [];
    return findVehicleConflicts(
      targetVehicle.id,
      selectedBooking.startDate,
      selectedBooking.endDate,
      contracts,
      bookings,
      undefined,
      selectedBooking.id
    );
  }, [selectedBooking, targetVehicle, contracts, bookings]);

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBooking || !targetVehicle) return;
    if (conflicts.length > 0) {
      setErrorMsg(tx.conflictErr);
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await updateBooking(uid, selectedBooking.id, {
        vehicleId: targetVehicle.id,
        regNo: targetVehicle.regNo,
        brand: targetVehicle.brand,
        group: targetVehicle.group,
        color: targetVehicle.color,
        modelYear: targetVehicle.modelYear,
      });

      if (onRecordAudit) {
        await onRecordAudit(
          'booking',
          `${tx.bookingWord} #${selectedBooking.bookingNo}`,
          `${selectedBooking.regNo} -> ${targetVehicle.regNo}`,
          selectedBooking.lesseeName
        );
      }

      await onRefresh();
      onNotify(tx.transferOk(selectedBooking.bookingNo, targetVehicle.regNo));
      onClose();
    } catch (err) {
      const msg = formatFirestoreActionError(err, tx.transferErr);
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="card-custom max-w-lg w-full max-h-[94dvh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--theme-border-soft)] bg-[var(--theme-surface-light)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm sm:text-base font-extrabold min-w-0">
            <CalendarClock className="w-5 h-5 text-[var(--theme-accent-primary)] shrink-0" />
            <span className="truncate">{tx.transferTitle}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg opacity-70 hover:opacity-100 shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeBookings.length === 0 ? (
          <div className="p-8 text-center text-sm opacity-75">{tx.noActiveBookings}</div>
        ) : otherVehicles.length === 0 ? (
          <div className="p-8 text-center text-sm opacity-75">{tx.noOtherVehicles}</div>
        ) : (
          <form onSubmit={handleTransfer} className="p-4 sm:p-5 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-bold text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">{tx.targetBookingLabel}</label>
              <select
                value={selectedBooking?.id || ''}
                onChange={(e) => setBookingId(e.target.value)}
                className="hotel-select w-full px-3 py-2 text-xs font-bold"
              >
                {activeBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {tx.bookingWord} #{b.bookingNo} — {b.lesseeName} ({b.regNo} · {formatDayDate(b.startDate, lang)} → {formatDayDate(b.endDate, lang)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">{tx.altVehicleLabel}</label>
              <select
                value={targetVehicle?.id || ''}
                onChange={(e) => setTargetVehicleId(e.target.value)}
                className="hotel-select w-full px-3 py-2 text-xs font-bold"
              >
                {otherVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.code || v.regNo} — {getVehicleDisplayTitle(v)} ({v.regNo})
                  </option>
                ))}
              </select>
            </div>

            {conflicts.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                <div className="font-extrabold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{tx.conflictHeading}</span>
                </div>
                {conflicts.map((m, idx) => (
                  <div key={idx} className="font-mono-num">
                    {m.type === 'contract' ? tx.contractWord : tx.bookingWord} #{m.refNo} ({m.customerName}):{' '}
                    {formatDayDate(m.startDate, lang)} → {formatDayDate(m.endDate, lang)}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-grad-cancel px-4 py-2 text-xs">
                {tx.cancel}
              </button>
              <button
                type="submit"
                disabled={busy || conflicts.length > 0}
                className="btn-grad-primary px-5 py-2 text-xs disabled:opacity-50"
              >
                {busy ? tx.transferring : tx.confirmTransfer}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface FleetMapModalProps {
  office: OfficeSettings;
  vehicles: Vehicle[];
  contracts: Contract[];
  bookings: Booking[];
  lang: AppLanguage;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onClose: () => void;
}

export function FleetMapModal({
  office,
  vehicles,
  contracts,
  bookings,
  lang,
  onSelectVehicle,
  onClose,
}: FleetMapModalProps) {
  const mapPrintRef = useRef<HTMLDivElement | null>(null);
  const currency = office.currency || '$';
  const tx = pickText(lang, OP_TEXT);
  const officeName = getLocalizedOfficeName(office, lang);

  const activeContractByVehicle = useMemo(() => {
    const map = new Map<string, Contract>();
    for (const c of contracts) {
      if (c.status === 'active') map.set(c.vehicleId, c);
    }
    return map;
  }, [contracts]);

  const activeBookingByVehicle = useMemo(() => {
    const map = new Map<string, Booking>();
    for (const b of bookings) {
      if (b.status === 'active' || b.status === 'pending' || b.status === 'confirmed') {
        if (!map.has(b.vehicleId)) map.set(b.vehicleId, b);
      }
    }
    return map;
  }, [bookings]);

  const counts = useMemo(() => {
    let available = 0;
    let rented = 0;
    let booked = 0;
    let cleaning = 0;
    let maintenance = 0;
    for (const v of vehicles) {
      if (v.status === 'rented') rented++;
      else if (v.status === 'cleaning') cleaning++;
      else if (v.status === 'maintenance') maintenance++;
      else if (v.status === 'booked' || activeBookingByVehicle.has(v.id)) booked++;
      else available++;
    }
    return { available, rented, booked, cleaning, maintenance };
  }, [vehicles, activeBookingByVehicle]);

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="card-custom max-w-6xl w-full max-h-[94dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print px-4 sm:px-5 py-3.5 border-b border-[var(--theme-border-soft)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 font-display text-sm sm:text-base font-extrabold min-w-0">
            <MapIcon className="w-5 h-5 text-[var(--theme-accent-primary)] shrink-0" />
            <span className="truncate">{tx.mapTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void printElementA4(mapPrintRef.current, {
                  title: `${officeName} - ${tx.mapTitle}`,
                  lang,
                  dir: getLangDir(lang),
                })
              }
              className="btn-grad-info px-3.5 py-2 text-xs"
            >
              <Printer className="w-4 h-4" />
              <span>{tx.printMap}</span>
            </button>
            <button type="button" onClick={onClose} className="btn-grad-cancel px-3 py-2 text-xs">
              <X className="w-4 h-4" />
              <span>{tx.close}</span>
            </button>
          </div>
        </div>

        <div ref={mapPrintRef} className="p-3 sm:p-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border-soft)]">
            <div>
              <div className="font-display text-base sm:text-lg font-extrabold">{officeName}</div>
              <div className="text-xs opacity-75">{tx.mapSubtitle(vehicles.length)}</div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold font-mono-num">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900">
                {tx.availableLbl}: {counts.available}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900">
                {tx.rentedLbl}: {counts.rented}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900">
                {tx.bookedLbl}: {counts.booked}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900">
                {tx.cleaningLbl}: {counts.cleaning}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800">
                {tx.maintLbl}: {counts.maintenance}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {vehicles.map((v) => {
              const activeCon = activeContractByVehicle.get(v.id);
              const bk = activeBookingByVehicle.get(v.id);
              const dueStatus = activeCon ? getContractDueStatus(activeCon) : null;
              const cat = v.category || 'sedan';

              const tileClass =
                v.status === 'rented'
                  ? 'tile-occupied'
                  : v.status === 'cleaning'
                    ? 'tile-cleaning'
                    : v.status === 'maintenance'
                      ? 'tile-maintenance'
                      : v.status === 'booked' || bk
                        ? 'tile-reserved'
                        : 'tile-available';

              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectVehicle(v);
                  }}
                  className={`map-tile ${tileClass} hover:scale-[1.02] transition-transform text-start flex flex-col justify-between gap-1.5`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-xs font-extrabold">{v.code || v.regNo}</span>
                    <span className="font-mono-num text-[10px] opacity-80">{v.regNo}</span>
                  </div>
                  <div className="font-display text-xs font-extrabold truncate">
                    {getVehicleDisplayTitle(v)}
                  </div>
                  <div className="text-[11px] opacity-75">
                    {getLocalizedVehicleCategory(cat, lang)} ·{' '}
                    {formatMoney(Number(v.defaultDailyRate || 0), v.defaultCurrency || currency)}
                  </div>
                  {activeCon ? (
                    <div className="text-[11px] font-bold border-t border-black/10 pt-1 mt-1 truncate">
                      <div>{activeCon.lesseeName}</div>
                      <div className="font-mono-num text-[10px] opacity-80">
                        {formatDateTimeDisplay(activeCon.endDateTime, activeCon.endTime, lang)}
                      </div>
                      {dueStatus && (
                        <div className="text-[10px] text-red-700 font-extrabold">
                          {dueStatus === 'overdue' ? tx.overdueLbl : tx.dueTodayLbl}
                        </div>
                      )}
                    </div>
                  ) : bk ? (
                    <div className="text-[11px] font-bold border-t border-black/10 pt-1 mt-1 truncate">
                      {tx.bookedPrefix} {bk.lesseeName}
                    </div>
                  ) : (
                    <div className="text-[11px] font-bold opacity-80 pt-1">
                      {getLocalizedVehicleStatus(v.status, lang)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
