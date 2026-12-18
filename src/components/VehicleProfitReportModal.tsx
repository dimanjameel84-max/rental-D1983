import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CarFront,
  FileText,
  Printer,
  Siren,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  Contract,
  Expense,
  OfficeSettings,
  TrafficFine,
  Vehicle,
} from '../types/rental';
import {
  formatDateTimeDisplay,
  formatMoney,
  getVehicleDisplayTitle,
  todayIsoDate,
} from '../lib/rentalUtils';
import { formatDayDate } from '../lib/dateUtils';
import {
  computeFleetAccountingReport,
  type VehicleAccountingMetrics,
} from '../lib/accountingEngine';
import {
  getLocalizedContractStatus,
  getLocalizedExpenseCategory,
  getLocalizedFineStatus,
  getLocalizedOfficeName,
  getLocalizedVehicleStatus,
  pickText,
} from '../lib/i18nViews';
import { getLangDir } from '../lib/uiI18n';
import {
  SimpleHorizontalRankingChart,
  UnifiedFinancialSummaryChart,
} from './SimpleBarChart';

interface VehicleProfitModalProps {
  open: boolean;
  office: OfficeSettings;
  vehicles: Vehicle[];
  contracts: Contract[];
  expenses: Expense[];
  fines: TrafficFine[];
  lang?: AppLanguage;
  onClose: () => void;
}

const PROFIT_TEXT: Record<
  AppLanguage,
  {
    title: string;
    allVehiclesSub: (n: number) => string;
    print: string;
    selectVehicle: string;
    allVehiclesOption: (n: number) => string;
    periodAll: string;
    periodMonth: string;
    periodYear: string;
    fromLbl: string;
    toLbl: string;
    periodLabel: string;
    printedAtLabel: string;
    noData: string;
    fleetBreakdownTitle: string;
    totalRowLabel: string;
    collected: string;
    contractedVal: string;
    remaining: string;
    expensesAndFines: string;
    netProfit: string;
    rentedDaysLbl: string;
    daysUnit: string;
    contractsUnit: string;
    colVehicle: string;
    colCurrency: string;
    colContracts: string;
    colDays: string;
    colCollected: string;
    colRemaining: string;
    colExpenses: string;
    colOfficeFines: string;
    colNetProfit: string;
    noTableRows: string;
    generalRowLabel: string;
    backToFleet: string;
    vehicleReport: string;
    fleetSummaryChart: string;
    vehicleProfitChart: string;
    vehicleChartTitle: string;
    itemCol: string;
    contractsLedgerTitle: (n: number) => string;
    expensesLedgerTitle: (n: number) => string;
    finesLedgerTitle: (n: number) => string;
    thContractNo: string;
    thLessee: string;
    thPeriod: string;
    thTotal: string;
    thPaid: string;
    thStatus: string;
    thExpenseTitle: string;
    thCategory: string;
    thVendor: string;
    thOdometer: string;
    thFineNo: string;
    thViolationTime: string;
    thReason: string;
    thResponsibility: string;
    officeCustody: string;
    clickRowHint: string;
  }
> = {
  ar: {
    title: 'تقرير أرباح المركبات',
    allVehiclesSub: (n) => `الأسطول (${n} مركبة)`,
    print: 'طباعة',
    selectVehicle: 'المركبة:',
    allVehiclesOption: (n) => `جميع المركبات (${n})`,
    periodAll: 'الكل',
    periodMonth: 'هذا الشهر',
    periodYear: 'هذه السنة',
    fromLbl: 'من',
    toLbl: 'إلى',
    periodLabel: 'الفترة',
    printedAtLabel: 'تاريخ الطباعة',
    noData: 'لا توجد سجلات مالية في هذه الفترة',
    fleetBreakdownTitle: 'تفاصيل أرباح المركبات',
    totalRowLabel: 'الإجمالي',
    collected: 'المقبوض',
    contractedVal: 'قيمة العقود',
    remaining: 'المتبقي (الذمم)',
    expensesAndFines: 'المصاريف والغرامات',
    netProfit: 'صافي الربح',
    rentedDaysLbl: 'أيام التشغيل',
    daysUnit: 'يوم',
    contractsUnit: 'عقد',
    colVehicle: 'المركبة',
    colCurrency: 'العملة',
    colContracts: 'العقود',
    colDays: 'أيام التشغيل',
    colCollected: 'المقبوض',
    colRemaining: 'المتبقي',
    colExpenses: 'المصاريف',
    colOfficeFines: 'غرامات المكتب',
    colNetProfit: 'صافي الربح',
    noTableRows: 'لا توجد سجلات مالية',
    generalRowLabel: 'مصاريف وغرامات مكتب عامة',
    backToFleet: 'العودة لكل الأسطول',
    vehicleReport: 'التقرير المالي للمركبة',
    fleetSummaryChart: 'ملخص الأسطول البياني',
    vehicleProfitChart: 'ترتيب صافي الربح لكل مركبة',
    vehicleChartTitle: 'الملخص البياني للمركبة',
    itemCol: 'البند',
    contractsLedgerTitle: (n) => `سجل عقود المركبة (${n})`,
    expensesLedgerTitle: (n) => `سجل مصاريف المركبة (${n})`,
    finesLedgerTitle: (n) => `سجل الغرامات المرورية (${n})`,
    thContractNo: 'العقد',
    thLessee: 'المستأجر',
    thPeriod: 'الفترة',
    thTotal: 'الإجمالي',
    thPaid: 'المقبوض',
    thStatus: 'الحالة',
    thExpenseTitle: 'البيان',
    thCategory: 'الفئة',
    thVendor: 'الجهة',
    thOdometer: 'العداد',
    thFineNo: 'الغرامة',
    thViolationTime: 'التوقيت',
    thReason: 'المخالفة',
    thResponsibility: 'المسؤولية',
    officeCustody: 'على المكتب',
    clickRowHint: 'اضغط على أي مركبة لعرض تقريرها التفصيلي',
  },
  ku: {
    title: 'ڕاپۆرتا قازانجێ تورمبێلان',
    allVehiclesSub: (n) => `هەمی تورمبێل (${n})`,
    print: 'چاپکرن',
    selectVehicle: 'تورمبێل:',
    allVehiclesOption: (n) => `هەمی تورمبێل (${n})`,
    periodAll: 'هەمی',
    periodMonth: 'ئەڤ هەیڤە',
    periodYear: 'ئەڤ سالە',
    fromLbl: 'ژ',
    toLbl: 'هەتا',
    periodLabel: 'ماوە',
    printedAtLabel: 'بەروارێ چاپێ',
    noData: 'د ڤی ماوەی دا چ تۆمار نینن',
    fleetBreakdownTitle: 'هوورکاتیا قازانجێ تورمبێلان',
    totalRowLabel: 'كۆما گشتى',
    collected: 'وەرگرتی',
    contractedVal: 'بهایێ گرێبەستان',
    remaining: 'مای',
    expensesAndFines: 'خەرجی و غەرامە',
    netProfit: 'قازانجێ صافی',
    rentedDaysLbl: 'ڕۆژێن کرێ',
    daysUnit: 'ڕۆژ',
    contractsUnit: 'گرێبەست',
    colVehicle: 'تورمبێل',
    colCurrency: 'دراڤ',
    colContracts: 'گرێبەست',
    colDays: 'ڕۆژێن کرێ',
    colCollected: 'وەرگرتی',
    colRemaining: 'مای',
    colExpenses: 'خەرجی',
    colOfficeFines: 'غەراما نڤێسینگەهێ',
    colNetProfit: 'قازانجێ صافی',
    noTableRows: 'چ تۆمار نینن',
    generalRowLabel: 'خەرجیا گشتی یا نڤێسینگەهێ',
    backToFleet: 'زڤڕین بۆ هەمی تورمبێلان',
    vehicleReport: 'ڕاپۆرتا دارایی یا تورمبێلێ',
    fleetSummaryChart: 'پوختەیا گرافێ یا تورمبێلان',
    vehicleProfitChart: 'ڕیزبەندا قازانجێ هەر تورمبێلەکێ',
    vehicleChartTitle: 'گرافێ دارایی یێ تورمبێلێ',
    itemCol: 'بڕگە',
    contractsLedgerTitle: (n) => `تۆمارا گرێبەستێن تورمبێلێ (${n})`,
    expensesLedgerTitle: (n) => `تۆمارا خەرجیێن تورمبێلێ (${n})`,
    finesLedgerTitle: (n) => `تۆمارا غەرامێن تورمبێلێ (${n})`,
    thContractNo: 'گرێبەست',
    thLessee: 'کرێگر',
    thPeriod: 'ماوە',
    thTotal: 'گشتى',
    thPaid: 'وەرگرتی',
    thStatus: 'ڕەوش',
    thExpenseTitle: 'وەسف',
    thCategory: 'جۆر',
    thVendor: 'جهـ',
    thOdometer: 'کیلۆمەتر',
    thFineNo: 'غەرامە',
    thViolationTime: 'دەم',
    thReason: 'سەرپێچی',
    thResponsibility: 'بەرپرسیاری',
    officeCustody: 'نڤێسینگەهـ',
    clickRowHint: 'کلیک ل سەر هەر تورمبێلەکێ بکە بۆ دیتنا ڕاپۆرتا هوور',
  },
  en: {
    title: 'Vehicle Profit Report',
    allVehiclesSub: (n) => `Fleet (${n} vehicles)`,
    print: 'Print',
    selectVehicle: 'Vehicle:',
    allVehiclesOption: (n) => `All Vehicles (${n})`,
    periodAll: 'All Time',
    periodMonth: 'This Month',
    periodYear: 'This Year',
    fromLbl: 'From',
    toLbl: 'To',
    periodLabel: 'Period',
    printedAtLabel: 'Printed On',
    noData: 'No financial records in this period',
    fleetBreakdownTitle: 'Profit Breakdown by Vehicle',
    totalRowLabel: 'Total',
    collected: 'Collected',
    contractedVal: 'Contracted',
    remaining: 'Receivables',
    expensesAndFines: 'Expenses & Fines',
    netProfit: 'Net Profit',
    rentedDaysLbl: 'Rented Days',
    daysUnit: 'd',
    contractsUnit: 'contracts',
    colVehicle: 'Vehicle',
    colCurrency: 'Curr.',
    colContracts: 'Contracts',
    colDays: 'Days',
    colCollected: 'Collected',
    colRemaining: 'Due',
    colExpenses: 'Expenses',
    colOfficeFines: 'Office Fines',
    colNetProfit: 'Net Profit',
    noTableRows: 'No financial records',
    generalRowLabel: 'General Office Overhead',
    backToFleet: 'Back to Full Fleet',
    vehicleReport: 'Vehicle Financial Summary',
    fleetSummaryChart: 'Fleet Visual Summary',
    vehicleProfitChart: 'Net Profit by Vehicle',
    vehicleChartTitle: 'Vehicle Visual Summary',
    itemCol: 'Item',
    contractsLedgerTitle: (n) => `Vehicle Contracts (${n})`,
    expensesLedgerTitle: (n) => `Vehicle Expenses (${n})`,
    finesLedgerTitle: (n) => `Vehicle Traffic Fines (${n})`,
    thContractNo: 'Contract',
    thLessee: 'Lessee',
    thPeriod: 'Period',
    thTotal: 'Total',
    thPaid: 'Paid',
    thStatus: 'Status',
    thExpenseTitle: 'Title',
    thCategory: 'Category',
    thVendor: 'Vendor',
    thOdometer: 'Odometer',
    thFineNo: 'Fine #',
    thViolationTime: 'Time',
    thReason: 'Violation',
    thResponsibility: 'Liability',
    officeCustody: 'Office',
    clickRowHint: 'Click any vehicle row to open its detailed report',
  },
};

export function VehicleProfitReportModal({
  open,
  office,
  vehicles,
  contracts,
  expenses,
  fines,
  lang = 'ar',
  onClose,
}: VehicleProfitModalProps) {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const tx = pickText(lang, PROFIT_TEXT);
  const dir = getLangDir(lang);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    document.body.classList.add('printing-portal-active');
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.body.classList.remove('printing-portal-active');
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose]);

  const reportData = useMemo(
    () =>
      computeFleetAccountingReport({
        office,
        vehicles,
        contracts,
        expenses,
        fines,
        selectedVehicleId,
        dateRange:
          fromDate || toDate
            ? { fromDate: fromDate || undefined, toDate: toDate || undefined }
            : undefined,
      }),
    [office, vehicles, contracts, expenses, fines, selectedVehicleId, fromDate, toDate]
  );

  if (!open || typeof document === 'undefined') return null;

  const today = todayIsoDate();
  const monthStart = `${today.slice(0, 7)}-01`;
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const isAllPreset = !fromDate && !toDate;
  const isMonthPreset = fromDate === monthStart && toDate === today;
  const isYearPreset = fromDate === yearStart && toDate === today;

  const periodSummaryText =
    fromDate || toDate
      ? `${fromDate ? formatDayDate(fromDate, lang) : '…'} — ${toDate ? formatDayDate(toDate, lang) : '…'}`
      : tx.periodAll;

  const officeTitle = getLocalizedOfficeName(office, lang, 'rTm');
  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || null;
  const isSingleVehicle = selectedVehicle !== null;
  const totalFleetContracts = reportData.totalsByCurrency.reduce((s, t) => s + t.contractsCount, 0);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const renderSingleVehicleDossier = (veh: Vehicle, metricsList: VehicleAccountingMetrics[]) => {
    const activeMetrics = metricsList.length > 0 ? metricsList : [];
    const totalContracts = activeMetrics.reduce((s, m) => s + m.contractsCount, 0);
    const totalRentedDays = activeMetrics.reduce((s, m) => s + m.rentedDays, 0);

    const uniqueContracts = Array.from(
      new Map(activeMetrics.flatMap((m) => m.contractItems).map((c) => [c.id, c])).values()
    ).sort((a, b) => Number(b.contractNo || 0) - Number(a.contractNo || 0));

    const uniqueExpenses = Array.from(
      new Map(activeMetrics.flatMap((m) => m.expenseItems).map((e) => [e.id, e])).values()
    );

    const uniqueFines = Array.from(
      new Map(activeMetrics.flatMap((m) => m.fineItems).map((f) => [f.id, f])).values()
    );

    return (
      <div className="space-y-4">
        {/* Clean Vehicle Identity Bar */}
        <div className="card-custom p-4 bg-[var(--theme-surface-light)] border border-[var(--theme-accent-primary)]/40 flex flex-wrap items-center justify-between gap-3 print-report-avoid-break">
          <div className="space-y-1">
            <div className="text-[11px] font-extrabold text-[var(--theme-accent-primary)]">
              {tx.vehicleReport}
            </div>
            <div className="font-display text-lg font-extrabold flex flex-wrap items-center gap-2">
              <span>{getVehicleDisplayTitle(veh)}</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 print:bg-slate-900 print:text-white text-xs font-mono-num">
                {veh.regNo}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="hotel-subtle-box px-3 py-1.5 font-bold">
              {getLocalizedVehicleStatus(veh.status, lang)}
            </div>
            <div className="hotel-subtle-box px-3 py-1.5 font-mono-num font-bold">
              {totalContracts} {tx.contractsUnit}
            </div>
            <div className="hotel-subtle-box px-3 py-1.5 font-mono-num font-bold">
              {totalRentedDays} {tx.daysUnit}
            </div>
            <button
              type="button"
              onClick={() => setSelectedVehicleId('all')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-accent)] font-bold hover:bg-[var(--theme-surface-tint)] no-print"
            >
              <BackIcon className="w-3.5 h-3.5" />
              <span>{tx.backToFleet}</span>
            </button>
          </div>
        </div>

        {activeMetrics.length === 0 ? (
          <div className="card-custom p-8 text-center text-sm text-[var(--theme-text-muted)]">
            {tx.noData}
          </div>
        ) : (
          <>
            {/* 4 Clean KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print-report-avoid-break">
              <div className="card-custom p-3.5 sm:p-4 space-y-1">
                <div className="text-xs opacity-70 font-bold">{tx.contractedVal}</div>
                <div className="space-y-0.5">
                  {activeMetrics.map((m) => (
                    <div key={m.currency} className="font-mono-num text-base sm:text-lg font-extrabold text-sky-600 dark:text-sky-400">
                      {formatMoney(m.contractedAmount, m.currency)}
                    </div>
                  ))}
                </div>
                {activeMetrics.some((m) => m.remainingAmount > 0) && (
                  <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    {tx.remaining}:{' '}
                    <span className="font-mono-num">
                      {activeMetrics
                        .filter((m) => m.remainingAmount > 0)
                        .map((m) => formatMoney(m.remainingAmount, m.currency))
                        .join(' · ')}
                    </span>
                  </div>
                )}
              </div>

              <div className="card-custom p-3.5 sm:p-4 space-y-1">
                <div className="text-xs opacity-70 font-bold">{tx.collected}</div>
                <div className="space-y-0.5">
                  {activeMetrics.map((m) => (
                    <div key={m.currency} className="font-mono-num text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatMoney(m.collectedAmount, m.currency)}
                    </div>
                  ))}
                </div>
              </div>

              <div className="card-custom p-3.5 sm:p-4 space-y-1">
                <div className="text-xs opacity-70 font-bold">{tx.expensesAndFines}</div>
                <div className="space-y-0.5">
                  {activeMetrics.map((m) => (
                    <div key={m.currency} className="font-mono-num text-base sm:text-lg font-extrabold text-rose-600 dark:text-rose-400">
                      {formatMoney(m.totalOutflow, m.currency)}
                    </div>
                  ))}
                </div>
                {activeMetrics.some((m) => m.expensesAmount > 0 || m.officeFinesAmount > 0) && (
                  <div className="text-[11px] text-[var(--theme-text-muted)]">
                    {tx.colExpenses}:{' '}
                    <span className="font-mono-num">
                      {activeMetrics.map((m) => formatMoney(m.expensesAmount, m.currency)).join(' · ')}
                    </span>
                  </div>
                )}
              </div>

              <div className="card-custom p-3.5 sm:p-4 space-y-1 border-2 border-[var(--theme-accent-primary)]">
                <div className="text-xs font-extrabold">{tx.netProfit}</div>
                <div className="space-y-0.5">
                  {activeMetrics.map((m) => (
                    <div
                      key={m.currency}
                      className={`font-mono-num text-base sm:text-xl font-extrabold ${
                        m.netProfitCollected >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatMoney(m.netProfitCollected, m.currency)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Multi-currency comparison table only when vehicle operates in >1 currency */}
            {activeMetrics.length > 1 && (
              <div className="card-custom overflow-hidden print-report-avoid-break">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-start">
                    <thead className="bg-[#0f172a] text-white">
                      <tr>
                        <th className="py-2 px-4">{tx.itemCol}</th>
                        {activeMetrics.map((m) => (
                          <th key={m.currency} className="py-2 px-4 text-end font-mono-num font-extrabold">
                            {m.currency}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border-soft)]">
                      <tr>
                        <td className="py-2 px-4 font-semibold">{tx.contractedVal}</td>
                        {activeMetrics.map((m) => (
                          <td key={m.currency} className="py-2 px-4 text-end font-mono-num font-bold text-sky-600">
                            {formatMoney(m.contractedAmount, m.currency)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-4 font-semibold">{tx.collected}</td>
                        {activeMetrics.map((m) => (
                          <td key={m.currency} className="py-2 px-4 text-end font-mono-num font-bold text-emerald-600">
                            {formatMoney(m.collectedAmount, m.currency)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-4">{tx.remaining}</td>
                        {activeMetrics.map((m) => (
                          <td key={m.currency} className="py-2 px-4 text-end font-mono-num font-bold text-amber-600">
                            {formatMoney(m.remainingAmount, m.currency)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-4">{tx.colExpenses}</td>
                        {activeMetrics.map((m) => (
                          <td key={m.currency} className="py-2 px-4 text-end font-mono-num text-rose-600">
                            {formatMoney(m.expensesAmount, m.currency)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-4">{tx.colOfficeFines}</td>
                        {activeMetrics.map((m) => (
                          <td key={m.currency} className="py-2 px-4 text-end font-mono-num text-rose-600">
                            {formatMoney(m.officeFinesAmount, m.currency)}
                          </td>
                        ))}
                      </tr>
                      <tr className="bg-[var(--theme-surface-tint)] font-extrabold">
                        <td className="py-2.5 px-4">{tx.netProfit}</td>
                        {activeMetrics.map((m) => (
                          <td
                            key={m.currency}
                            className={`py-2.5 px-4 text-end font-mono-num ${
                              m.netProfitCollected >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {formatMoney(m.netProfitCollected, m.currency)}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Compact Unified Chart */}
            <div className="print-report-avoid-break">
              <UnifiedFinancialSummaryChart
                title={tx.vehicleChartTitle}
                lang={lang}
                series={activeMetrics.map((m) => ({
                  currency: m.currency,
                  totalContracts: m.contractedAmount,
                  collected: m.collectedAmount,
                  expensesAndFines: m.totalOutflow,
                  netProfit: m.netProfitCollected,
                }))}
              />
            </div>

            {/* 1. Vehicle Contracts Ledger */}
            {uniqueContracts.length > 0 && (
              <div className="card-custom overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--theme-surface-light)] border-b border-[var(--theme-border-soft)] flex items-center gap-2 text-xs font-extrabold">
                  <FileText className="w-4 h-4 text-sky-500" />
                  <span>{tx.contractsLedgerTitle(uniqueContracts.length)}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-start">
                    <thead className="bg-[var(--app-surface-muted)] border-b border-[var(--theme-border-soft)]">
                      <tr>
                        <th className="py-2 px-3">{tx.thContractNo}</th>
                        <th className="py-2 px-3">{tx.thLessee}</th>
                        <th className="py-2 px-3">{tx.thPeriod}</th>
                        <th className="py-2 px-3 text-end">{tx.thTotal}</th>
                        <th className="py-2 px-3 text-end">{tx.thPaid}</th>
                        <th className="py-2 px-3 text-end">{tx.colRemaining}</th>
                        <th className="py-2 px-3 text-center">{tx.thStatus}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border-soft)]">
                      {uniqueContracts.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2 px-3 font-mono-num font-bold">#{c.contractNo}</td>
                          <td className="py-2 px-3 font-semibold">{c.lesseeName}</td>
                          <td className="py-2 px-3 font-mono-num text-[11px]">
                            {formatDayDate(c.startDateTime, lang)} — {formatDayDate(c.endDateTime, lang)}
                          </td>
                          <td className="py-2 px-3 text-end font-mono-num font-bold">
                            {formatMoney(Number(c.totalAmount || 0), c.currency)}
                          </td>
                          <td className="py-2 px-3 text-end font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                            {formatMoney(Number(c.paidAmount || 0), c.currency)}
                          </td>
                          <td className="py-2 px-3 text-end font-mono-num text-amber-600 dark:text-amber-400">
                            {formatMoney(Number(c.remainingAmount || 0), c.currency)}
                          </td>
                          <td className="py-2 px-3 text-center font-bold">
                            {getLocalizedContractStatus(c.status, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 2. Vehicle Expenses Ledger */}
            {uniqueExpenses.length > 0 && (
              <div className="card-custom overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--theme-surface-light)] border-b border-[var(--theme-border-soft)] flex items-center gap-2 text-xs font-extrabold">
                  <Wrench className="w-4 h-4 text-rose-500" />
                  <span>{tx.expensesLedgerTitle(uniqueExpenses.length)}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-start">
                    <thead className="bg-[var(--app-surface-muted)] border-b border-[var(--theme-border-soft)]">
                      <tr>
                        <th className="py-2 px-3">{tx.thPeriod}</th>
                        <th className="py-2 px-3">{tx.thCategory}</th>
                        <th className="py-2 px-3">{tx.thExpenseTitle}</th>
                        <th className="py-2 px-3">{tx.thVendor}</th>
                        <th className="py-2 px-3">{tx.thOdometer}</th>
                        <th className="py-2 px-3 text-end">{tx.colExpenses}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border-soft)]">
                      {uniqueExpenses.map((e) => (
                        <tr key={e.id}>
                          <td className="py-2 px-3 font-mono-num">{formatDayDate(e.expenseDate, lang)}</td>
                          <td className="py-2 px-3">{getLocalizedExpenseCategory(e.category, lang)}</td>
                          <td className="py-2 px-3 font-semibold">{e.title}</td>
                          <td className="py-2 px-3 opacity-80">{e.vendor || '—'}</td>
                          <td className="py-2 px-3 font-mono-num">
                            {e.odometer ? `${e.odometer.toLocaleString()} km` : '—'}
                          </td>
                          <td className="py-2 px-3 text-end font-mono-num font-bold text-rose-600 dark:text-rose-400">
                            {formatMoney(Number(e.amount || 0), e.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 3. Vehicle Traffic Fines Ledger */}
            {uniqueFines.length > 0 && (
              <div className="card-custom overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--theme-surface-light)] border-b border-[var(--theme-border-soft)] flex items-center gap-2 text-xs font-extrabold">
                  <Siren className="w-4 h-4 text-amber-500" />
                  <span>{tx.finesLedgerTitle(uniqueFines.length)}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-start">
                    <thead className="bg-[var(--app-surface-muted)] border-b border-[var(--theme-border-soft)]">
                      <tr>
                        <th className="py-2 px-3">{tx.thFineNo}</th>
                        <th className="py-2 px-3">{tx.thViolationTime}</th>
                        <th className="py-2 px-3">{tx.thReason}</th>
                        <th className="py-2 px-3">{tx.thResponsibility}</th>
                        <th className="py-2 px-3">{tx.thStatus}</th>
                        <th className="py-2 px-3 text-end">{tx.colOfficeFines}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border-soft)]">
                      {uniqueFines.map((f) => {
                        const isOffice =
                          f.responsibility === 'office_custody' || f.status === 'paid_by_office';
                        return (
                          <tr key={f.id}>
                            <td className="py-2 px-3 font-mono-num font-bold">#{f.fineNo}</td>
                            <td className="py-2 px-3 font-mono-num">
                              {formatDateTimeDisplay(f.violationDate, f.violationTime, lang)}
                            </td>
                            <td className="py-2 px-3">{f.reason || '—'}</td>
                            <td className="py-2 px-3 font-bold">
                              {isOffice ? (
                                <span className="text-rose-600 dark:text-rose-400">{tx.officeCustody}</span>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  {f.matchedCustomerName} (#{f.matchedContractNo})
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3">{getLocalizedFineStatus(f.status, lang)}</td>
                            <td className="py-2 px-3 text-end font-mono-num font-bold">
                              {formatMoney(Number(f.amount || 0), f.currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  return createPortal(
    <div
      className="print-portal-root fixed inset-0 z-[85] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      dir={dir}
      onClick={onClose}
    >
      <div
        className="print-report-shell card-custom max-w-6xl w-full max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Screen Modal Top Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--theme-border-soft)] bg-[var(--theme-surface-light)] flex flex-wrap items-center justify-between gap-2.5 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm sm:text-lg font-extrabold truncate">
                {tx.title}
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)] truncate">
                {selectedVehicle
                  ? `${selectedVehicle.regNo} — ${getVehicleDisplayTitle(selectedVehicle)}`
                  : tx.allVehiclesSub(vehicles.length)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-grad-secondary px-3.5 py-2 text-xs"
            >
              <Printer className="w-4 h-4" />
              <span>{tx.print}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-[var(--theme-border-soft)]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Report Scrollable Body (Expands cleanly in print) */}
        <div className="print-report-body p-3 sm:p-6 overflow-y-auto space-y-4">
          {/* Crisp Print-Only A4 Header */}
          <div className="hidden print:flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-3 mb-2">
            <div>
              <div className="text-base font-extrabold text-slate-900">{officeTitle}</div>
              {office.phones && (
                <div className="text-[11px] font-mono-num text-slate-600 mt-0.5" dir="ltr">
                  {office.phones}
                </div>
              )}
            </div>
            <div className="text-center">
              <div className="text-lg font-extrabold text-slate-900">{tx.title}</div>
              <div className="text-xs font-bold text-slate-700 mt-0.5">
                {selectedVehicle
                  ? `${selectedVehicle.regNo} — ${getVehicleDisplayTitle(selectedVehicle)}`
                  : tx.allVehiclesSub(vehicles.length)}
              </div>
            </div>
            <div className="text-end text-[11px] text-slate-700 space-y-0.5">
              <div>
                <span className="font-bold">{tx.periodLabel}: </span>
                <span className="font-mono-num">{periodSummaryText}</span>
              </div>
              <div>
                <span className="font-bold">{tx.printedAtLabel}: </span>
                <span className="font-mono-num">{formatDayDate(today, lang)}</span>
              </div>
            </div>
          </div>

          {/* Vehicle Selector + Quick Period Presets + Custom Dates */}
          <div className="hotel-subtle-box p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <CarFront className="w-4 h-4 text-[var(--theme-accent-primary)] shrink-0" />
              <span className="text-xs font-extrabold text-[var(--theme-heading)] shrink-0">
                {tx.selectVehicle}
              </span>
              <select
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="hotel-select flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm font-bold"
              >
                <option value="all">{tx.allVehiclesOption(vehicles.length)}</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.regNo} — {getVehicleDisplayTitle(v)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--app-surface)] border border-[var(--theme-border-soft)]">
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    isAllPreset
                      ? 'bg-[var(--theme-accent-primary)] text-white'
                      : 'hover:bg-[var(--theme-surface-light)]'
                  }`}
                >
                  {tx.periodAll}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(monthStart);
                    setToDate(today);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    isMonthPreset
                      ? 'bg-[var(--theme-accent-primary)] text-white'
                      : 'hover:bg-[var(--theme-surface-light)]'
                  }`}
                >
                  {tx.periodMonth}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(yearStart);
                    setToDate(today);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    isYearPreset
                      ? 'bg-[var(--theme-accent-primary)] text-white'
                      : 'hover:bg-[var(--theme-surface-light)]'
                  }`}
                >
                  {tx.periodYear}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <CalendarDays className="w-4 h-4 opacity-65 shrink-0" />
                <span className="opacity-70 font-bold">{tx.fromLbl}</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="hotel-input px-2 py-1.5 text-xs font-mono-num"
                />
                <span className="opacity-70 font-bold">{tx.toLbl}</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="hotel-input px-2 py-1.5 text-xs font-mono-num"
                />
              </div>
            </div>
          </div>

          {isSingleVehicle ? (
            renderSingleVehicleDossier(selectedVehicle, reportData.vehicleRows)
          ) : reportData.totalsByCurrency.length === 0 ? (
            <div className="card-custom p-8 text-center text-sm text-[var(--theme-text-muted)]">
              {tx.noData}
            </div>
          ) : (
            <>
              {/* 1. Top 4 Crystal-Clear Fleet KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print-report-avoid-break">
                <div className="card-custom p-3.5 sm:p-4 space-y-1.5">
                  <div className="text-xs opacity-70 font-bold flex items-center justify-between gap-2">
                    <span>{tx.collected}</span>
                    <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      {totalFleetContracts} {tx.contractsUnit}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {reportData.totalsByCurrency.map((sum) => (
                      <div
                        key={sum.currency}
                        className="font-mono-num text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400"
                      >
                        {formatMoney(sum.collectedAmount, sum.currency)}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card-custom p-3.5 sm:p-4 space-y-1.5">
                  <div className="text-xs opacity-70 font-bold">{tx.remaining}</div>
                  <div className="space-y-0.5">
                    {reportData.totalsByCurrency.map((sum) => (
                      <div
                        key={sum.currency}
                        className="font-mono-num text-base sm:text-lg font-extrabold text-amber-600 dark:text-amber-400"
                      >
                        {formatMoney(sum.remainingAmount, sum.currency)}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card-custom p-3.5 sm:p-4 space-y-1.5">
                  <div className="text-xs opacity-70 font-bold">{tx.expensesAndFines}</div>
                  <div className="space-y-0.5">
                    {reportData.totalsByCurrency.map((sum) => (
                      <div
                        key={sum.currency}
                        className="font-mono-num text-base sm:text-lg font-extrabold text-rose-600 dark:text-rose-400"
                      >
                        {formatMoney(sum.totalOutflow, sum.currency)}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card-custom p-3.5 sm:p-4 space-y-1.5 border-2 border-[var(--theme-accent-primary)]">
                  <div className="text-xs font-extrabold">{tx.netProfit}</div>
                  <div className="space-y-0.5">
                    {reportData.totalsByCurrency.map((sum) => (
                      <div
                        key={sum.currency}
                        className={`font-mono-num text-base sm:text-xl font-extrabold ${
                          sum.netProfitCollected >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatMoney(sum.netProfitCollected, sum.currency)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 2. Primary Fleet Profit Table (with General Overhead + Totals Footer) */}
              <div className="card-custom overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--theme-surface-light)] border-b border-[var(--theme-border-soft)] flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-xs sm:text-sm font-extrabold">
                    {tx.fleetBreakdownTitle}
                  </span>
                  <span className="text-[11px] font-semibold opacity-70 no-print">
                    {tx.clickRowHint}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-center">
                    <thead className="bg-[#0f172a] text-white">
                      <tr>
                        <th className="py-2.5 px-3 text-start">{tx.colVehicle}</th>
                        <th className="py-2.5 px-2">{tx.colCurrency}</th>
                        <th className="py-2.5 px-2">{tx.colContracts}</th>
                        <th className="py-2.5 px-2">{tx.colDays}</th>
                        <th className="py-2.5 px-2">{tx.colCollected}</th>
                        <th className="py-2.5 px-2">{tx.colRemaining}</th>
                        <th className="py-2.5 px-2">{tx.colExpenses}</th>
                        <th className="py-2.5 px-2">{tx.colOfficeFines}</th>
                        <th className="py-2.5 px-3">{tx.colNetProfit}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border-soft)]">
                      {reportData.vehicleRows.length === 0 && reportData.generalRows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-[var(--theme-text-muted)]">
                            {tx.noTableRows}
                          </td>
                        </tr>
                      ) : (
                        <>
                          {reportData.vehicleRows.map((row) => (
                            <tr
                              key={`row_${row.vehicleId}_${row.currency}`}
                              onClick={() => setSelectedVehicleId(row.vehicleId)}
                              className="hover:bg-[var(--theme-surface-light)] cursor-pointer transition-colors"
                            >
                              <td className="py-2 px-3 text-start">
                                <div className="font-bold font-mono-num text-[var(--theme-accent-primary)]">
                                  {row.regNo}
                                </div>
                                <div className="text-[11px] text-[var(--theme-text-muted)]">
                                  {row.vehicleLabel}
                                </div>
                              </td>
                              <td className="py-2 px-2 font-mono-num font-extrabold">
                                {row.currency}
                              </td>
                              <td className="py-2 px-2 font-mono-num font-bold">
                                {row.contractsCount}
                              </td>
                              <td className="py-2 px-2 font-mono-num">
                                {row.rentedDays} {tx.daysUnit}
                              </td>
                              <td className="py-2 px-2 font-mono-num text-emerald-600 dark:text-emerald-400 font-bold">
                                {formatMoney(row.collectedAmount, row.currency)}
                              </td>
                              <td className="py-2 px-2 font-mono-num text-amber-600 dark:text-amber-400">
                                {formatMoney(row.remainingAmount, row.currency)}
                              </td>
                              <td className="py-2 px-2 font-mono-num text-rose-600 dark:text-rose-400">
                                {formatMoney(row.expensesAmount, row.currency)}
                              </td>
                              <td className="py-2 px-2 font-mono-num text-rose-600 dark:text-rose-400">
                                {formatMoney(row.officeFinesAmount, row.currency)}
                              </td>
                              <td
                                className={`py-2 px-3 font-mono-num font-extrabold ${
                                  row.netProfitCollected >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {formatMoney(row.netProfitCollected, row.currency)}
                              </td>
                            </tr>
                          ))}
                          {reportData.generalRows.map((g) => (
                            <tr
                              key={`gen_${g.currency}`}
                              className="bg-amber-50/40 dark:bg-amber-950/20"
                            >
                              <td className="py-2 px-3 text-start font-bold">
                                {tx.generalRowLabel}
                              </td>
                              <td className="py-2 px-2 font-mono-num font-extrabold">{g.currency}</td>
                              <td className="py-2 px-2">—</td>
                              <td className="py-2 px-2">—</td>
                              <td className="py-2 px-2 font-mono-num">
                                {formatMoney(0, g.currency)}
                              </td>
                              <td className="py-2 px-2 font-mono-num">
                                {formatMoney(0, g.currency)}
                              </td>
                              <td className="py-2 px-2 font-mono-num text-rose-600 dark:text-rose-400">
                                {formatMoney(g.expenses, g.currency)}
                              </td>
                              <td className="py-2 px-2 font-mono-num text-rose-600 dark:text-rose-400">
                                {formatMoney(g.fines, g.currency)}
                              </td>
                              <td className="py-2 px-3 font-mono-num font-extrabold text-rose-600 dark:text-rose-400">
                                {formatMoney(-g.total, g.currency)}
                              </td>
                            </tr>
                          ))}
                        </>
                      )}
                    </tbody>
                    {reportData.totalsByCurrency.length > 0 && (
                      <tfoot className="bg-[var(--theme-surface-tint)] border-t-2 border-[var(--theme-border-accent)] font-extrabold">
                        {reportData.totalsByCurrency.map((sum) => (
                          <tr key={`tot_${sum.currency}`}>
                            <td className="py-2.5 px-3 text-start">
                              {tx.totalRowLabel} ({sum.currency})
                            </td>
                            <td className="py-2.5 px-2 font-mono-num">{sum.currency}</td>
                            <td className="py-2.5 px-2 font-mono-num">{sum.contractsCount}</td>
                            <td className="py-2.5 px-2 font-mono-num">
                              {sum.rentedDays} {tx.daysUnit}
                            </td>
                            <td className="py-2.5 px-2 font-mono-num text-emerald-600 dark:text-emerald-400">
                              {formatMoney(sum.collectedAmount, sum.currency)}
                            </td>
                            <td className="py-2.5 px-2 font-mono-num text-amber-600 dark:text-amber-400">
                              {formatMoney(sum.remainingAmount, sum.currency)}
                            </td>
                            <td className="py-2.5 px-2 font-mono-num text-rose-600 dark:text-rose-400">
                              {formatMoney(sum.expensesAmount, sum.currency)}
                            </td>
                            <td className="py-2.5 px-2 font-mono-num text-rose-600 dark:text-rose-400">
                              {formatMoney(sum.officeFinesAmount, sum.currency)}
                            </td>
                            <td
                              className={`py-2.5 px-3 font-mono-num text-sm ${
                                sum.netProfitCollected >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {formatMoney(sum.netProfitCollected, sum.currency)}
                            </td>
                          </tr>
                        ))}
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* 3. Compact Visual Charts (below primary table) */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start print-report-avoid-break">
                <div className={reportData.vehicleRows.length > 0 ? 'xl:col-span-7' : 'xl:col-span-12'}>
                  <UnifiedFinancialSummaryChart
                    title={tx.fleetSummaryChart}
                    lang={lang}
                    series={reportData.totalsByCurrency.map((sum) => ({
                      currency: sum.currency,
                      totalContracts: sum.contractedAmount,
                      collected: sum.collectedAmount,
                      expensesAndFines: sum.totalOutflow,
                      netProfit: sum.netProfitCollected,
                    }))}
                  />
                </div>
                {reportData.vehicleRows.length > 0 && (
                  <div className="xl:col-span-5">
                    <SimpleHorizontalRankingChart
                      title={tx.vehicleProfitChart}
                      lang={lang}
                      items={reportData.vehicleRows.map((r) => ({
                        id: `${r.vehicleId}-${r.currency}`,
                        label: r.regNo,
                        subLabel: r.vehicleLabel,
                        value: r.netProfitCollected,
                        currency: r.currency,
                        onClick: () => setSelectedVehicleId(r.vehicleId),
                      }))}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
