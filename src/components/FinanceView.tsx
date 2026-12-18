import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  CarFront,
  Lock,
  Pencil,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  AuditLogCategory,
  Contract,
  Currency,
  EmployeeAccount,
  Expense,
  HrEntry,
  OfficeSettings,
  Payment,
  PaymentMethod,
  SessionActor,
  TrafficFine,
  Vehicle,
  VoucherRecord,
} from '../types/rental';
import {
  formatMoney,
  getVehicleDisplayTitle,
  todayIsoDate,
} from '../lib/rentalUtils';
import { formatDayDate } from '../lib/dateUtils';
import { computeOfficeAccountingByCurrency } from '../lib/accountingEngine';
import {
  EXPENSE_CATEGORY_I18N,
  getLocalizedExpenseCategory,
  getLocalizedOfficeName,
  getLocalizedPaymentKind,
  getLocalizedPaymentMethod,
  PAYMENT_METHOD_I18N,
  pickText,
} from '../lib/i18nViews';
import {
  deleteExpenseRecord,
  deletePaymentRecord,
  formatFirestoreActionError,
  saveExpenseRecord,
  settleHeldDeposit,
} from '../lib/firestoreService';
import { printElementA4 } from '../lib/printAndShare';
import { getLangDir } from '../lib/uiI18n';
import { ConfirmDialog } from './ShellComponents';
import { AmountCurrencyComboInput, ComboSelectInput } from './ComboSelectInput';
import { VehicleProfitReportModal } from './VehicleProfitReportModal';
import { UnifiedFinancialSummaryChart } from './SimpleBarChart';

const EXPENSE_TITLE_PRESETS_I18N: Record<AppLanguage, string[]> = {
  ar: [
    'تبديل زيت وفلاتر',
    'تبديل إطارات',
    'صيانة دورية',
    'غسيل وتلميع',
    'إصلاح التكييف',
    'فحص كمبيوتر',
    'إيجار المكتب',
    'فواتير كهرباء وماء',
    'تأمين وتجديد سنوية',
  ],
  ku: [
    'گوهۆڕينا ڕۆن و فلتەران',
    'گوهۆڕينا تايەران',
    'صيانا دەورى',
    'شويشتن و پۆڵيش',
    'چێكرنا تەبريدێ',
    'فحصا كۆمپيوتەرى',
    'كرێيا نڤێسینگەهێ',
    'پسوولێن كارەب و ئاڤێ',
    'تەئمين و نووكرنا سالنامێ',
  ],
  en: [
    'Oil & Filter Change',
    'Tire Replacement',
    'Routine Maintenance',
    'Wash & Detailing',
    'A/C Repair',
    'Computer Diagnostics',
    'Office Rent',
    'Electricity & Water Bills',
    'Insurance & Registration Renewal',
  ],
};
const EXPENSE_VENDOR_PRESETS_I18N: Record<AppLanguage, string[]> = {
  ar: [
    'مركز الصيانة الرئيسي',
    'كراج الوكالة',
    'محطة الغسيل والتشحيم',
    'شركة التأمين',
    'إدارة المجمع / المكتب',
  ],
  ku: [
    'سەنتەرێ صيانێ يێ سەرەكى',
    'گەراجێ وەكالەتێ',
    'ويستگەها شويشتن و ڕۆنكرنێ',
    'كۆمپانيا تەئمينێ',
    'رێڤەبەريا كۆمەلگەهێ / نڤێسینگەهێ',
  ],
  en: [
    'Main Service Center',
    'Authorized Dealer Garage',
    'Car Wash & Lube Station',
    'Insurance Company',
    'Building / Office Management',
  ],
};
const SETTLE_NOTE_PRESETS_I18N: Record<AppLanguage, string[]> = {
  ar: [
    'تسوية وإرجاع كامل بعد انتهاء مدة المراجعة',
    'استقطاع قيمة مخالفة مرورية',
    'استقطاع تكاليف تنظيف أو أضرار',
  ],
  ku: [
    'حیسابكرن و ڤەگەڕاندنا تەمام پشتى ب دووماهي هاتنا ماوێ پێداچوونێ',
    'بڕينا بهايێ غەراما هاتوچۆيێ',
    'بڕينا تێچوونێن پاقژكرن يان زيانان',
  ],
  en: [
    'Full settlement and refund after review period',
    'Traffic fine deduction',
    'Cleaning or damage fee deduction',
  ],
};
const EXPENSE_NOTE_PRESETS_I18N: Record<AppLanguage, string[]> = {
  ar: ['فحص وصيانة وقائية', 'تم الدفع نقداً مع الفاتورة', 'صيانة طارئة أثناء التشغيل'],
  ku: ['فحص و صيانا خۆپاراستنێ', 'ب كاش دگەل پسوولێ هاتە دان', 'صيانا بلەز ل دەمێ كارى'],
  en: ['Preventive inspection & service', 'Paid in cash with receipt', 'Emergency operational repair'],
};

const FINANCE_TEXT: Record<
  AppLanguage,
  {
    lockTitle: string;
    lockDesc: string;
    unlockBtn: string;
    settleSaved: string;
    settleErr: string;
    expUpdated: string;
    expAdded: string;
    expSaveErr: string;
    expDeleted: string;
    expDelErr: string;
    payDeleted: string;
    payDelErr: string;
    reportTitle: string;
    dateLbl: string;
    preparedByLbl: string;
    kpiTotalContracts: string;
    kpiExpenses: string;
    kpiNetPayroll: string;
    kpiFinalNetProfit: string;
    thFinancialItem: string;
    thAmountRate: string;
    rowTotalRent: string;
    rowCollected: string;
    rowReceivable: string;
    rowExpenses: string;
    rowOfficeFines: string;
    rowHeldDeposits: string;
    rowPayroll: string;
    taxLbl: string;
    footerNetProfit: string;
    pageTitle: string;
    pageDesc: string;
    addExpenseBtn: string;
    vehicleProfitBtn: string;
    printSummaryBtn: string;
    generatingBtn: string;
    exportPngBtn: string;
    tabDeposits: string;
    tabPayments: string;
    tabExpenses: string;
    tabSummary: string;
    heldDepositsTotal: string;
    noDeposits: string;
    thContract: string;
    thCustomer: string;
    thDeposit: string;
    thDeduction: string;
    thStatus: string;
    thAction: string;
    statusHeld: string;
    statusRefunded: string;
    statusSettled: string;
    settleBtn: string;
    finishedLbl: string;
    noPayments: string;
    thReceipt: string;
    thType: string;
    thMethod: string;
    thAmount: string;
    thDate: string;
    delReceiptTitle: string;
    allCats: string;
    totalLbl: string;
    noExpenses: string;
    thTitle: string;
    thVehicle: string;
    generalExpense: string;
    collectedLbl: string;
    expensesFinesTitle: string;
    receivableLbl: string;
    employeesCount: string;
    netProfitTitle: string;
    settleModalTitle: string;
    deductionLbl: string;
    outOfLbl: string;
    refundToCustomerLbl: string;
    refundMethodLbl: string;
    noteLbl: string;
    notePlaceholder: string;
    cancelBtn: string;
    settleSubmitBtn: string;
    editExpenseTitle: string;
    newExpenseTitle: string;
    categoryLbl: string;
    vehicleOptLbl: string;
    expTitleLbl: string;
    expTitlePh: string;
    vendorLbl: string;
    vendorPh: string;
    amountCurrencyLbl: string;
    odometerLbl: string;
    expNotePh: string;
    savingBtn: string;
    saveExpenseBtn: string;
    confirmSettleTitle: string;
    confirmSettleBtn: string;
    delExpenseTitle: string;
    delExpenseBtn: string;
    delPaymentTitle: string;
    delPaymentBtn: string;
  }
> = {
  ar: {
    lockTitle: 'القسم المالي محمي',
    lockDesc: 'أدخل رمز المدير للوصول للأرباح والتأمينات والمصاريف.',
    unlockBtn: 'فتح برمز المدير',
    settleSaved: 'تمت التسوية',
    settleErr: 'تعذرت التسوية',
    expUpdated: 'تم التعديل',
    expAdded: 'تم التسجيل',
    expSaveErr: 'تعذر الحفظ',
    expDeleted: 'تم الحذف',
    expDelErr: 'تعذر الحذف',
    payDeleted: 'تم حذف السند',
    payDelErr: 'تعذر الحذف',
    reportTitle: 'التقرير المالي',
    dateLbl: 'التاريخ',
    preparedByLbl: 'إعداد',
    kpiTotalContracts: 'العقود',
    kpiExpenses: 'المصاريف',
    kpiNetPayroll: 'الرواتب',
    kpiFinalNetProfit: 'صافي الربح',
    thFinancialItem: 'البند',
    thAmountRate: 'القيمة',
    rowTotalRent: 'إجمالي الإيجارات',
    rowCollected: 'المقبوض الفعلي',
    rowReceivable: 'ذمم العملاء',
    rowExpenses: 'مصاريف الصيانة والمكتب',
    rowOfficeFines: 'غرامات المكتب',
    rowHeldDeposits: 'التأمينات المحتجزة',
    rowPayroll: 'الرواتب والـ HR',
    taxLbl: 'الضريبة',
    footerNetProfit: 'الصافي بعد الضريبة والرواتب',
    pageTitle: 'المالية والصيانة',
    pageDesc: 'التأمينات، السندات، المصاريف والأرباح',
    addExpenseBtn: 'مصروف جديد',
    vehicleProfitBtn: 'أرباح المركبات',
    printSummaryBtn: 'طباعة الملخص',
    generatingBtn: 'جاري...',
    exportPngBtn: 'تصدير PNG',
    tabDeposits: 'التأمينات',
    tabPayments: 'السندات',
    tabExpenses: 'المصاريف',
    tabSummary: 'الأرباح',
    heldDepositsTotal: 'التأمينات المحتجزة',
    noDeposits: 'لا توجد تأمينات',
    thContract: 'العقد',
    thCustomer: 'العميل',
    thDeposit: 'التأمين',
    thDeduction: 'الاستقطاع',
    thStatus: 'الحالة',
    thAction: 'إجراء',
    statusHeld: 'محتجز',
    statusRefunded: 'مُرجَع',
    statusSettled: 'مسوّى',
    settleBtn: 'تسوية',
    finishedLbl: 'منتهي',
    noPayments: 'لا توجد سندات',
    thReceipt: 'السند',
    thType: 'النوع',
    thMethod: 'الطريقة',
    thAmount: 'المبلغ',
    thDate: 'التاريخ',
    delReceiptTitle: 'حذف السند',
    allCats: 'الكل',
    totalLbl: 'المجموع',
    noExpenses: 'لا توجد مصاريف',
    thTitle: 'العنوان',
    thVehicle: 'المركبة',
    generalExpense: 'مصروف عام',
    collectedLbl: 'المقبوض',
    expensesFinesTitle: 'المصاريف والغرامات',
    receivableLbl: 'الذمم',
    employeesCount: 'موظفين',
    netProfitTitle: 'صافي الربح',
    settleModalTitle: 'تسوية التأمين',
    deductionLbl: 'الاستقطاع',
    outOfLbl: 'من',
    refundToCustomerLbl: 'المُرجَع للعميل:',
    refundMethodLbl: 'طريقة الإرجاع',
    noteLbl: 'ملاحظة',
    notePlaceholder: 'ملاحظة التسوية...',
    cancelBtn: 'إلغاء',
    settleSubmitBtn: 'تسوية',
    editExpenseTitle: 'تعديل مصروف',
    newExpenseTitle: 'مصروف جديد',
    categoryLbl: 'التصنيف',
    vehicleOptLbl: 'المركبة (اختياري)',
    expTitleLbl: 'العنوان *',
    expTitlePh: 'تبديل زيت...',
    vendorLbl: 'الجهة / الورشة',
    vendorPh: 'مركز الصيانة',
    amountCurrencyLbl: 'المبلغ والعملة *',
    odometerLbl: 'العداد (km)',
    expNotePh: 'ملاحظة...',
    savingBtn: 'جاري...',
    saveExpenseBtn: 'حفظ',
    confirmSettleTitle: 'تأكيد التسوية',
    confirmSettleBtn: 'تأكيد',
    delExpenseTitle: 'حذف المصروف',
    delExpenseBtn: 'حذف',
    delPaymentTitle: 'حذف السند',
    delPaymentBtn: 'حذف',
  },
  ku: {
    lockTitle: 'بەشێ دارايى پاراستيە',
    lockDesc: 'كۆدێ رێڤەبەرى بنڤيسە بۆ ديتنا قازانج و خەرجيان.',
    unlockBtn: 'ڤەكرن ب كۆدى',
    settleSaved: 'هاتە حیسابكرن',
    settleErr: 'نەهاتە حیسابكرن',
    expUpdated: 'هاتە گوهۆڕين',
    expAdded: 'هاتە تۆماركرن',
    expSaveErr: 'نەهاتە پاراستن',
    expDeleted: 'هاتە ژێبرن',
    expDelErr: 'نەهاتە ژێبرن',
    payDeleted: 'پسوولە هاتە ژێبرن',
    payDelErr: 'نەهاتە ژێبرن',
    reportTitle: 'راپۆرتا دارايى',
    dateLbl: 'بەروار',
    preparedByLbl: 'ئامادەكرن',
    kpiTotalContracts: 'گرێبەست',
    kpiExpenses: 'خەرجى',
    kpiNetPayroll: 'مووچە',
    kpiFinalNetProfit: 'قازانجێ صافى',
    thFinancialItem: 'بڕگە',
    thAmountRate: 'بها',
    rowTotalRent: 'كۆما كرێيان',
    rowCollected: 'پارێ وەرگرتى',
    rowReceivable: 'قەرزێ كرێگران',
    rowExpenses: 'خەرجيێن صيانە و نڤێسینگەهێ',
    rowOfficeFines: 'غەرامێن نڤێسینگەهێ',
    rowHeldDeposits: 'تەئمينێن گرتى',
    rowPayroll: 'مووچە و HR',
    taxLbl: 'باج',
    footerNetProfit: 'قازانج پشتى باج و مووچان',
    pageTitle: 'دارايى و صيانە',
    pageDesc: 'تەئمين، پسوولە، خەرجى و قازانج',
    addExpenseBtn: 'خەرجيا نوو',
    vehicleProfitBtn: 'قازانجێ تورمبێلان',
    printSummaryBtn: 'چاپکرنا پوختەی',
    generatingBtn: 'دروستدبيت...',
    exportPngBtn: 'هەناردە PNG',
    tabDeposits: 'تەئمين',
    tabPayments: 'پسوولە',
    tabExpenses: 'خەرجى',
    tabSummary: 'قازانج',
    heldDepositsTotal: 'تەئمينێن گرتى',
    noDeposits: 'چ تەئمين نينن',
    thContract: 'گرێبەست',
    thCustomer: 'كرێگر',
    thDeposit: 'تەئمين',
    thDeduction: 'بڕين',
    thStatus: 'رەوش',
    thAction: 'كار',
    statusHeld: 'گرتى',
    statusRefunded: 'ڤەگەڕاندى',
    statusSettled: 'حیسابكرى',
    settleBtn: 'حیسابكرن',
    finishedLbl: 'تەمام',
    noPayments: 'چ پسوولە نينن',
    thReceipt: 'پسوولە',
    thType: 'جۆر',
    thMethod: 'رێك',
    thAmount: 'بڕ',
    thDate: 'بەروار',
    delReceiptTitle: 'ژێبرن',
    allCats: 'هەمى',
    totalLbl: 'كۆم',
    noExpenses: 'چ خەرجى نينن',
    thTitle: 'ناڤونيشان',
    thVehicle: 'تورمبێل',
    generalExpense: 'خەرجيا گشتى',
    collectedLbl: 'وەرگرتى',
    expensesFinesTitle: 'خەرجى و غەرامە',
    receivableLbl: 'قەرز',
    employeesCount: 'كارمەند',
    netProfitTitle: 'قازانجێ صافى',
    settleModalTitle: 'حیسابا تەئمينێ',
    deductionLbl: 'بڕين',
    outOfLbl: 'ژ',
    refundToCustomerLbl: 'ڤەگەڕاندن بۆ كرێگرى:',
    refundMethodLbl: 'رێكا ڤەگەڕاندنێ',
    noteLbl: 'تێبينى',
    notePlaceholder: 'تێبينييا حیسابێ...',
    cancelBtn: 'هەلوەشاندن',
    settleSubmitBtn: 'حیسابكرن',
    editExpenseTitle: 'گوهۆڕينا خەرجيێ',
    newExpenseTitle: 'خەرجيا نوو',
    categoryLbl: 'جۆر',
    vehicleOptLbl: 'تورمبێل (بژاردە)',
    expTitleLbl: 'ناڤونيشان *',
    expTitlePh: 'گوهۆڕينا ڕۆن...',
    vendorLbl: 'گەراج / دابينكەر',
    vendorPh: 'سەنتەرێ صيانێ',
    amountCurrencyLbl: 'بڕ و دراڤ *',
    odometerLbl: 'كيلۆمەتر (km)',
    expNotePh: 'تێبينى...',
    savingBtn: 'تۆماردبيت...',
    saveExpenseBtn: 'پاشكەفت',
    confirmSettleTitle: 'پشتڕاستكرنا حیسابێ',
    confirmSettleBtn: 'بەلێ',
    delExpenseTitle: 'ژێبرنا خەرجيێ',
    delExpenseBtn: 'ژێبرن',
    delPaymentTitle: 'ژێبرنا پسوولێ',
    delPaymentBtn: 'ژێبرن',
  },
  en: {
    lockTitle: 'Finance Protected',
    lockDesc: 'Enter Admin PIN to view profits, deposits, and expenses.',
    unlockBtn: 'Unlock (PIN)',
    settleSaved: 'Deposit settled',
    settleErr: 'Settle failed',
    expUpdated: 'Expense updated',
    expAdded: 'Expense saved',
    expSaveErr: 'Save failed',
    expDeleted: 'Expense deleted',
    expDelErr: 'Delete failed',
    payDeleted: 'Receipt deleted',
    payDelErr: 'Delete failed',
    reportTitle: 'Financial Report',
    dateLbl: 'Date',
    preparedByLbl: 'By',
    kpiTotalContracts: 'Contracts',
    kpiExpenses: 'Expenses',
    kpiNetPayroll: 'Payroll',
    kpiFinalNetProfit: 'Net Profit',
    thFinancialItem: 'Item',
    thAmountRate: 'Amount',
    rowTotalRent: 'Total Rentals',
    rowCollected: 'Collected',
    rowReceivable: 'Receivables',
    rowExpenses: 'Expenses',
    rowOfficeFines: 'Office Fines',
    rowHeldDeposits: 'Held Deposits',
    rowPayroll: 'Payroll & HR',
    taxLbl: 'Tax',
    footerNetProfit: 'Net Profit (After Tax & Payroll)',
    pageTitle: 'Finance & Maint.',
    pageDesc: 'Deposits, receipts, expenses & profit',
    addExpenseBtn: 'Add Expense',
    vehicleProfitBtn: 'Fleet Profit',
    printSummaryBtn: 'Print Summary',
    generatingBtn: 'Exporting...',
    exportPngBtn: 'Export PNG',
    tabDeposits: 'Deposits',
    tabPayments: 'Receipts',
    tabExpenses: 'Expenses',
    tabSummary: 'Profit',
    heldDepositsTotal: 'Held Deposits',
    noDeposits: 'No deposits',
    thContract: 'Contract',
    thCustomer: 'Customer',
    thDeposit: 'Deposit',
    thDeduction: 'Deducted',
    thStatus: 'Status',
    thAction: 'Action',
    statusHeld: 'Held',
    statusRefunded: 'Refunded',
    statusSettled: 'Settled',
    settleBtn: 'Settle',
    finishedLbl: 'Done',
    noPayments: 'No receipts',
    thReceipt: 'Receipt',
    thType: 'Type',
    thMethod: 'Method',
    thAmount: 'Amount',
    thDate: 'Date',
    delReceiptTitle: 'Delete',
    allCats: 'All',
    totalLbl: 'Total',
    noExpenses: 'No expenses',
    thTitle: 'Title',
    thVehicle: 'Vehicle',
    generalExpense: 'General',
    collectedLbl: 'Collected',
    expensesFinesTitle: 'Expenses & Fines',
    receivableLbl: 'Receivables',
    employeesCount: 'staff',
    netProfitTitle: 'Net Profit',
    settleModalTitle: 'Settle Deposit',
    deductionLbl: 'Deduction',
    outOfLbl: 'of',
    refundToCustomerLbl: 'Refund:',
    refundMethodLbl: 'Method',
    noteLbl: 'Note',
    notePlaceholder: 'Settlement note...',
    cancelBtn: 'Cancel',
    settleSubmitBtn: 'Settle',
    editExpenseTitle: 'Edit Expense',
    newExpenseTitle: 'New Expense',
    categoryLbl: 'Category',
    vehicleOptLbl: 'Vehicle (Optional)',
    expTitleLbl: 'Title *',
    expTitlePh: 'Oil & Filter...',
    vendorLbl: 'Vendor',
    vendorPh: 'Service Center',
    amountCurrencyLbl: 'Amount & Currency *',
    odometerLbl: 'Odometer (km)',
    expNotePh: 'Note...',
    savingBtn: 'Saving...',
    saveExpenseBtn: 'Save',
    confirmSettleTitle: 'Confirm Settlement',
    confirmSettleBtn: 'Confirm',
    delExpenseTitle: 'Delete Expense',
    delExpenseBtn: 'Delete',
    delPaymentTitle: 'Delete Receipt',
    delPaymentBtn: 'Delete',
  },
};

interface FinanceViewProps {
  uid: string;
  office: OfficeSettings;
  vehicles: Vehicle[];
  contracts: Contract[];
  payments: Payment[];
  expenses: Expense[];
  fines: TrafficFine[];
  employees: EmployeeAccount[];
  hrEntries: HrEntry[];
  vouchers?: VoucherRecord[];
  actor: SessionActor;
  hasAdminPin: boolean;
  lang: AppLanguage;
  onRequestAdminUnlock: () => void;
  onRefresh: () => Promise<void>;
  onRecordAudit?: (category: AuditLogCategory, action: string, target: string, details: string) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function FinanceView({
  uid,
  office,
  vehicles,
  contracts,
  payments,
  expenses,
  fines,
  employees,
  hrEntries,
  vouchers = [],
  actor,
  hasAdminPin,
  lang,
  onRequestAdminUnlock,
  onRefresh,
  onRecordAudit,
  onNotify,
}: FinanceViewProps) {
  const defaultCurrency: Currency = office.currency || '$';
  const [tab, setTab] = useState<'deposits' | 'payments' | 'expenses' | 'summary'>('deposits');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [summaryFromDate, setSummaryFromDate] = useState<string>('');
  const [summaryToDate, setSummaryToDate] = useState<string>('');

  // Settle Deposit Modal
  const [settleTarget, setSettleTarget] = useState<Contract | null>(null);
  const [deduction, setDeduction] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [confirmSettleOpen, setConfirmSettleOpen] = useState(false);

  // Expense Modal
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [editingExpId, setEditingExpId] = useState<string | undefined>(undefined);
  const [vehicleId, setVehicleId] = useState('');
  const [category, setCategory] = useState<string>('maintenance');
  const [title, setTitle] = useState('');
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState(0);
  const [expCurrency, setExpCurrency] = useState<Currency>(defaultCurrency);
  const [odometer, setOdometer] = useState(0);
  const [expenseDate, setExpenseDate] = useState(todayIsoDate());
  const [expNote, setExpNote] = useState('');
  const [deleteExpTarget, setDeleteExpTarget] = useState<Expense | null>(null);
  const [deletePayTarget, setDeletePayTarget] = useState<Payment | null>(null);
  const [busy, setBusy] = useState(false);
  const [vehicleReportOpen, setVehicleReportOpen] = useState(false);
  const summaryPrintRef = useRef<HTMLDivElement | null>(null);

  const t = pickText(lang, FINANCE_TEXT);
  const expenseTitlePresets = pickText(lang, EXPENSE_TITLE_PRESETS_I18N);
  const expenseVendorPresets = pickText(lang, EXPENSE_VENDOR_PRESETS_I18N);
  const settleNotePresets = pickText(lang, SETTLE_NOTE_PRESETS_I18N);
  const expenseNotePresets = pickText(lang, EXPENSE_NOTE_PRESETS_I18N);

  const expenseCategoryList = useMemo(() => {
    const base = new Set<string>(Object.keys(EXPENSE_CATEGORY_I18N.ar));
    for (const c of office.expenseCategories || []) {
      if (c.trim()) base.add(c.trim());
    }
    return Array.from(base);
  }, [office.expenseCategories]);

  const depositContracts = useMemo(
    () =>
      contracts.filter(
        (c) => Number(c.insuranceAmount || 0) > 0 && c.depositStatus !== 'none' && c.status !== 'cancelled'
      ),
    [contracts]
  );

  const heldDepositsByCurrency = useMemo(() => {
    const map = new Map<Currency, number>();
    for (const c of depositContracts) {
      if (c.depositStatus === 'held' || (!c.depositStatus && c.status === 'active')) {
        const cur = (c.insuranceCurrency || c.currency || defaultCurrency) as Currency;
        const net = Math.max(0, Number(c.insuranceAmount || 0) - Number(c.depositDeduction || 0));
        if (net > 0) map.set(cur, (map.get(cur) || 0) + net);
      }
    }
    return Array.from(map.entries());
  }, [depositContracts, defaultCurrency]);

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => (catFilter === 'all' ? true : e.category === catFilter)),
    [expenses, catFilter]
  );

  const expensesByCurrency = useMemo(() => {
    const map = new Map<Currency, number>();
    for (const e of filteredExpenses) {
      const cur = (e.currency || defaultCurrency) as Currency;
      const amt = Number(e.amount) || 0;
      if (amt > 0) map.set(cur, (map.get(cur) || 0) + amt);
    }
    return Array.from(map.entries());
  }, [filteredExpenses, defaultCurrency]);

  const statementsByCurrency = useMemo(
    () =>
      computeOfficeAccountingByCurrency({
        office,
        contracts,
        payments,
        expenses,
        fines,
        employees,
        hrEntries,
        vouchers,
        dateRange:
          summaryFromDate || summaryToDate
            ? { fromDate: summaryFromDate || undefined, toDate: summaryToDate || undefined }
            : undefined,
      }),
    [office, contracts, payments, expenses, fines, employees, hrEntries, vouchers, summaryFromDate, summaryToDate]
  );

  const activeStatements = useMemo(() => {
    const nonEmpty = statementsByCurrency.filter(
      (st) =>
        st.contractsCount > 0 ||
        st.totalAccrualGrossRevenue > 0 ||
        st.cashInflowTotal > 0 ||
        st.totalOperatingCosts > 0 ||
        st.netPayrollCost > 0 ||
        st.heldDepositsBalance > 0 ||
        st.customerFinesAmount > 0
    );
    return nonEmpty.length > 0 ? nonEmpty : statementsByCurrency.slice(0, 1);
  }, [statementsByCurrency]);

  if (hasAdminPin && actor.role !== 'ADMIN') {
    return (
      <div className="card-custom p-6 sm:p-10 text-center space-y-4 max-w-lg mx-auto my-8">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="font-display text-xl font-extrabold">{t.lockTitle}</h2>
        <p className="text-sm opacity-75">{t.lockDesc}</p>
        <button
          type="button"
          onClick={onRequestAdminUnlock}
          className="btn-grad-primary px-6 py-2.5 text-sm mx-auto"
        >
          {t.unlockBtn}
        </button>
      </div>
    );
  }

  function openNewExpense() {
    setEditingExpId(undefined);
    setVehicleId('');
    setCategory(expenseCategoryList[0] || 'maintenance');
    setTitle('');
    setVendor('');
    setAmount(0);
    setExpCurrency(defaultCurrency);
    setOdometer(0);
    setExpenseDate(todayIsoDate());
    setExpNote('');
    setExpModalOpen(true);
  }

  function openEditExpense(exp: Expense) {
    setEditingExpId(exp.id);
    setVehicleId(exp.vehicleId || '');
    setCategory(exp.category);
    setTitle(exp.title);
    setVendor(exp.vendor || '');
    setAmount(exp.amount);
    setExpCurrency(exp.currency || defaultCurrency);
    setOdometer(exp.odometer || 0);
    setExpenseDate(exp.expenseDate);
    setExpNote(exp.note || '');
    setExpModalOpen(true);
  }

  async function executeSettle() {
    if (!settleTarget) return;
    setBusy(true);
    try {
      const nextReceiptNo = Math.max(3001, (office.nextPaymentNo || 3001) + payments.length);
      await settleHeldDeposit(
        uid,
        settleTarget,
        deduction,
        method,
        note,
        nextReceiptNo,
        actor.name
      );
      if (onRecordAudit) {
        await onRecordAudit(
          'contract',
          `تسوية تأمين عقد #${settleTarget.contractNo}`,
          settleTarget.lesseeName,
          `استقطاع: ${deduction}`
        );
      }
      await onRefresh();
      setSettleTarget(null);
      setConfirmSettleOpen(false);
      onNotify(t.settleSaved);
    } catch (err) {
      onNotify(formatFirestoreActionError(err, t.settleErr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function persistExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const veh = vehicles.find((v) => v.id === vehicleId);
      await saveExpenseRecord(
        uid,
        {
          vehicleId: veh?.id || '',
          vehicleCode: veh?.code || veh?.regNo || '',
          vehicleLabel: veh ? getVehicleDisplayTitle(veh) : '',
          category,
          title: title.trim(),
          vendor: vendor.trim(),
          amount: Number(amount) || 0,
          currency: expCurrency,
          odometer: Number(odometer) || 0,
          expenseDate,
          note: expNote.trim(),
          recordedBy: actor.name,
        },
        editingExpId
      );
      if (onRecordAudit) {
        await onRecordAudit(
          'expense',
          editingExpId ? `تعديل مصروف ${title}` : `تسجيل مصروف ${title}`,
          veh ? veh.regNo : 'مصروف عام',
          `${amount} ${expCurrency}`
        );
      }
      await onRefresh();
      setExpModalOpen(false);
      onNotify(editingExpId ? t.expUpdated : t.expAdded);
    } catch (err) {
      onNotify(formatFirestoreActionError(err, t.expSaveErr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteExpense() {
    if (!deleteExpTarget) return;
    setBusy(true);
    try {
      await deleteExpenseRecord(uid, deleteExpTarget.id);
      await onRefresh();
      setDeleteExpTarget(null);
      onNotify(t.expDeleted);
    } catch (err) {
      onNotify(formatFirestoreActionError(err, t.expDelErr), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeletePayment() {
    if (!deletePayTarget) return;
    setBusy(true);
    try {
      await deletePaymentRecord(uid, deletePayTarget.id);
      await onRefresh();
      setDeletePayTarget(null);
      onNotify(t.payDeleted);
    } catch (err) {
      onNotify(formatFirestoreActionError(err, t.payDelErr), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold">{t.pageTitle}</h2>
          <p className="text-sm opacity-75">{t.pageDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'expenses' && (
            <button type="button" onClick={openNewExpense} className="btn-grad-primary px-4 py-2 text-xs">
              <Plus className="w-4 h-4" />
              <span>{t.addExpenseBtn}</span>
            </button>
          )}
          {tab === 'summary' && (
            <>
              <button
                type="button"
                onClick={() =>
                  void printElementA4(summaryPrintRef.current, {
                    title: t.reportTitle,
                    lang,
                    dir: getLangDir(lang),
                  })
                }
                className="btn-grad-secondary px-3.5 py-2 text-xs"
              >
                <Printer className="w-4 h-4" />
                <span>{t.printSummaryBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setVehicleReportOpen(true)}
                className="btn-grad-info px-4 py-2 text-xs"
              >
                <CarFront className="w-4 h-4" />
                <span>{t.vehicleProfitBtn}</span>
              </button>
            </>
          )}
          <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-muted)] rounded-xl border border-[var(--theme-border-soft)] max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('deposits')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap ${
                tab === 'deposits' ? 'bg-[var(--app-surface)] shadow-sm' : 'opacity-70'
              }`}
            >
              {t.tabDeposits} ({depositContracts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('payments')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap ${
                tab === 'payments' ? 'bg-[var(--app-surface)] shadow-sm' : 'opacity-70'
              }`}
            >
              {t.tabPayments} ({payments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('expenses')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap ${
                tab === 'expenses' ? 'bg-[var(--app-surface)] shadow-sm' : 'opacity-70'
              }`}
            >
              {t.tabExpenses} ({expenses.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('summary')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap ${
                tab === 'summary' ? 'bg-[var(--app-surface)] shadow-sm' : 'opacity-70'
              }`}
            >
              {t.tabSummary}
            </button>
          </div>
        </div>
      </div>

      {/* Tab 1: Deposits */}
      {tab === 'deposits' && (
        <div className="space-y-4">
          <div className="card-custom p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm opacity-75">{t.heldDepositsTotal}</div>
            <div className="font-mono-num text-lg sm:text-xl font-extrabold">
              {heldDepositsByCurrency.length > 0
                ? heldDepositsByCurrency.map(([cur, val]) => formatMoney(val, cur)).join(' · ')
                : formatMoney(0, defaultCurrency)}
            </div>
          </div>

          {depositContracts.length === 0 ? (
            <div className="card-custom p-12 text-center space-y-2">
              <ShieldCheck className="w-10 h-10 opacity-40 mx-auto" />
              <div className="font-semibold">{t.noDeposits}</div>
            </div>
          ) : (
            <div className="card-custom overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-[var(--app-surface-muted)] border-b border-[var(--theme-border-soft)] text-xs opacity-75">
                    <tr>
                      <th className="py-3.5 px-4">{t.thContract}</th>
                      <th className="py-3.5 px-4">{t.thCustomer}</th>
                      <th className="py-3.5 px-4">{t.thDeposit}</th>
                      <th className="py-3.5 px-4">{t.thDeduction}</th>
                      <th className="py-3.5 px-4">{t.thStatus}</th>
                      <th className="py-3.5 px-4">{t.thAction}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border-soft)]">
                    {depositContracts.map((c) => {
                      const depCurrency = c.insuranceCurrency || c.currency || defaultCurrency;
                      const depAmt = Number(c.insuranceAmount || 0);
                      const depDed = Number(c.depositDeduction || 0);
                      const isHeld = c.depositStatus === 'held' || (!c.depositStatus && c.status === 'active');
                      return (
                        <tr key={c.id} className="hover:bg-[var(--theme-surface-light)]/60">
                          <td className="py-3.5 px-4 font-mono-num font-semibold">
                            #{c.contractNo} ({c.regNo})
                          </td>
                          <td className="py-3.5 px-4">{c.lesseeName}</td>
                          <td className="py-3.5 px-4 font-mono-num font-bold">
                            {formatMoney(depAmt, depCurrency)}
                          </td>
                          <td className="py-3.5 px-4 font-mono-num">
                            {depDed > 0 ? formatMoney(depDed, depCurrency) : '—'}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-bold">
                            {isHeld
                              ? t.statusHeld
                              : c.depositStatus === 'refunded'
                                ? t.statusRefunded
                                : t.statusSettled}
                          </td>
                          <td className="py-3.5 px-4">
                            {isHeld ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSettleTarget(c);
                                  setDeduction(depDed);
                                  setNote('');
                                }}
                                className="btn-grad-primary px-3 py-1.5 text-xs"
                              >
                                {t.settleBtn}
                              </button>
                            ) : (
                              <span className="text-xs opacity-60">
                                {c.depositRefundedAt ? formatDayDate(c.depositRefundedAt, lang) : t.finishedLbl}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Payments */}
      {tab === 'payments' && (
        <div className="card-custom overflow-hidden">
          {payments.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Receipt className="w-10 h-10 opacity-40 mx-auto" />
              <div className="font-semibold">{t.noPayments}</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead className="bg-[var(--app-surface-muted)] border-b border-[var(--theme-border-soft)] text-xs opacity-75">
                  <tr>
                    <th className="py-3.5 px-4">{t.thReceipt}</th>
                    <th className="py-3.5 px-4">{t.thCustomer}</th>
                    <th className="py-3.5 px-4">{t.thType}</th>
                    <th className="py-3.5 px-4">{t.thMethod}</th>
                    <th className="py-3.5 px-4">{t.thAmount}</th>
                    <th className="py-3.5 px-4">{t.thDate}</th>
                    <th className="py-3.5 px-4">{t.thAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--theme-border-soft)]">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[var(--theme-surface-light)]/60">
                      <td className="py-3.5 px-4 font-mono-num font-bold">#{p.receiptNo}</td>
                      <td className="py-3.5 px-4">
                        {p.customerName} (#{p.contractNo})
                      </td>
                      <td className="py-3.5 px-4 text-xs">{getLocalizedPaymentKind(p.kind, lang)}</td>
                      <td className="py-3.5 px-4 text-xs">{getLocalizedPaymentMethod(p.method, lang)}</td>
                      <td className="py-3.5 px-4 font-mono-num font-bold">
                        {formatMoney(p.amount, p.currency || defaultCurrency)}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-xs opacity-75">{formatDayDate(p.paymentDate, lang)}</td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => setDeletePayTarget(p)}
                          className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                          title={t.delReceiptTitle}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Expenses */}
      {tab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-muted)] rounded-xl border border-[var(--theme-border-soft)] max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => setCatFilter('all')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap ${
                  catFilter === 'all' ? 'bg-[var(--app-surface)] shadow-sm' : 'opacity-70'
                }`}
              >
                {t.allCats} ({expenses.length})
              </button>
              {expenseCategoryList.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCatFilter(k)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap ${
                    catFilter === k ? 'bg-[var(--app-surface)] shadow-sm' : 'opacity-70'
                  }`}
                >
                  {getLocalizedExpenseCategory(k, lang)}
                </button>
              ))}
            </div>
            <div className="font-mono-num text-sm font-extrabold text-rose-600 dark:text-rose-400">
              {t.totalLbl}:{' '}
              {expensesByCurrency.length > 0
                ? expensesByCurrency.map(([cur, val]) => formatMoney(val, cur)).join(' · ')
                : formatMoney(0, defaultCurrency)}
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="card-custom p-12 text-center space-y-2">
              <Wallet className="w-10 h-10 opacity-40 mx-auto" />
              <div className="font-semibold">{t.noExpenses}</div>
            </div>
          ) : (
            <div className="card-custom overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-[var(--app-surface-muted)] border-b border-[var(--theme-border-soft)] text-xs opacity-75">
                    <tr>
                      <th className="py-3.5 px-4">{t.thDate}</th>
                      <th className="py-3.5 px-4">{t.categoryLbl}</th>
                      <th className="py-3.5 px-4">{t.thTitle}</th>
                      <th className="py-3.5 px-4">{t.thVehicle}</th>
                      <th className="py-3.5 px-4">{t.thAmount}</th>
                      <th className="py-3.5 px-4">{t.thAction}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border-soft)]">
                    {filteredExpenses.map((e) => (
                      <tr key={e.id} className="hover:bg-[var(--theme-surface-light)]/60">
                        <td className="py-3.5 px-4 font-mono-num text-xs">{formatDayDate(e.expenseDate, lang)}</td>
                        <td className="py-3.5 px-4 text-xs opacity-75">
                          {getLocalizedExpenseCategory(e.category, lang)}
                        </td>
                        <td className="py-3.5 px-4 font-semibold">{e.title}</td>
                        <td className="py-3.5 px-4 text-xs">
                          {e.vehicleLabel ? `${e.vehicleCode} · ${e.vehicleLabel}` : t.generalExpense}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-bold text-rose-600 dark:text-rose-400">
                          {formatMoney(e.amount, e.currency || defaultCurrency)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditExpense(e)}
                              className="p-1.5 opacity-70 hover:opacity-100 rounded-xl"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteExpTarget(e)}
                              className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-xl"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Unified Simple Multi-Currency Summary */}
      {tab === 'summary' && (() => {
        const ui =
          lang === 'en'
            ? {
                periodAll: 'All Time',
                thisMonth: 'This Month',
                thisYear: 'This Year',
                from: 'From',
                to: 'To',
                summaryTitle: 'Financial Summary',
                itemCol: 'Item',
                contractsVal: 'Total Contracts',
                collected: 'Collected',
                remaining: 'Remaining',
                expensesFines: 'Expenses & Fines',
                payroll: 'Payroll & Staff',
                tax: (pct: number) => `Tax (${pct}%)`,
                heldDeposits: 'Held Deposits',
                heldNote: 'Escrow (not profit)',
                netProfit: 'Net Profit',
                paymentMethodsTitle: 'Collections & Fines',
                custFines: 'Customer Fines',
                expCatsTitle: 'Expenses by Category',
                noExp: 'No expenses in this period.',
                chartTitle: 'Financial Bar Chart',
              }
            : lang === 'ku'
              ? {
                  periodAll: 'هەمى دەم',
                  thisMonth: 'ئەڤ هەیڤە',
                  thisYear: 'ئەڤ سالە',
                  from: 'ژ',
                  to: 'هەتا',
                  summaryTitle: 'پوختەیا دارایی',
                  itemCol: 'بڕگە',
                  contractsVal: 'بهایێ گرێبەستان',
                  collected: 'وەرگرتی',
                  remaining: 'مای',
                  expensesFines: 'خەرجی و غەرامە',
                  payroll: 'مووچە و کارمەند',
                  tax: (pct: number) => `باج (${pct}%)`,
                  heldDeposits: 'تەئمینێن گرتی',
                  heldNote: 'ئەمانەت (ناچیتە ناڤ قازانجی)',
                  netProfit: 'قازانجێ صافی',
                  paymentMethodsTitle: 'ڕێکێن وەرگرتنێ و غەرامە',
                  custFines: 'غەرامێن کرێگران',
                  expCatsTitle: 'خەرجی ب جۆران',
                  noExp: 'د ڤی ماوەی دا چ خەرجی نینن.',
                  chartTitle: 'گرافێ دارایی',
                }
              : {
                  periodAll: 'الكل',
                  thisMonth: 'هذا الشهر',
                  thisYear: 'هذه السنة',
                  from: 'من',
                  to: 'إلى',
                  summaryTitle: 'الملخص المالي الموحّد',
                  itemCol: 'البند',
                  contractsVal: 'إجمالي العقود',
                  collected: 'المقبوض',
                  remaining: 'المتبقي',
                  expensesFines: 'المصاريف والغرامات',
                  payroll: 'الرواتب والموظفون',
                  tax: (pct: number) => `الضريبة (${pct}%)`,
                  heldDeposits: 'التأمينات المحتجزة',
                  heldNote: 'أمانات (لا تدخل بالربح)',
                  netProfit: 'صافي الربح',
                  paymentMethodsTitle: 'التحصيل والغرامات',
                  custFines: 'غرامات على العملاء',
                  expCatsTitle: 'المصاريف حسب الفئة',
                  noExp: 'لا توجد مصاريف في هذه الفترة.',
                  chartTitle: 'الرسم البياني المالي',
                };

        const taxPct = activeStatements[0]?.taxPercent ?? 0;
        const showTaxRow = activeStatements.some((st) => st.taxAmountCash > 0 || st.taxPercent > 0);
        const totalContractsCount = activeStatements.reduce((acc, st) => acc + st.contractsCount, 0);

        const renderStackedMoney = (
          picker: (st: (typeof activeStatements)[number]) => number,
          colorClass = ''
        ) => (
          <div className="space-y-0.5">
            {activeStatements.map((st) => (
              <div key={st.currency} className={`font-mono-num text-base sm:text-lg font-extrabold ${colorClass}`}>
                {formatMoney(picker(st), st.currency)}
              </div>
            ))}
          </div>
        );

        // Aggregate expense categories across currencies
        const expCatRows = expenseCategoryList
          .map((cat) => {
            const perCur = activeStatements
              .map((st) => {
                const found = st.expenseByCategory.find((x) => x.category === cat);
                return found ? { cur: st.currency, amount: found.amount, count: found.count } : null;
              })
              .filter((x): x is { cur: Currency; amount: number; count: number } => Boolean(x && x.amount > 0));
            return { cat, perCur };
          })
          .filter((row) => row.perCur.length > 0);

        // Aggregate payment methods across currencies
        const paymentMethodKeys = (Object.keys(PAYMENT_METHOD_I18N.ar) as PaymentMethod[]).filter((m) =>
          activeStatements.some((st) => Number(st.cashByMethod[m] || 0) > 0)
        );

        const today = todayIsoDate();
        const monthStart = `${today.slice(0, 7)}-01`;
        const yearStart = `${today.slice(0, 4)}-01-01`;
        const isAllPreset = !summaryFromDate && !summaryToDate;
        const isMonthPreset = summaryFromDate === monthStart && summaryToDate === today;
        const isYearPreset = summaryFromDate === yearStart && summaryToDate === today;
        const officeTitle = getLocalizedOfficeName(office, lang, 'rTm');
        const periodSummaryText =
          summaryFromDate || summaryToDate
            ? `${summaryFromDate ? formatDayDate(summaryFromDate, lang) : '…'} — ${summaryToDate ? formatDayDate(summaryToDate, lang) : '…'}`
            : ui.periodAll;
        const periodLbl = lang === 'en' ? 'Period' : lang === 'ku' ? 'ماوە' : 'الفترة';
        const printedLbl = lang === 'en' ? 'Printed' : lang === 'ku' ? 'چاپ' : 'التاريخ';

        return (
          <div ref={summaryPrintRef} className="space-y-4">
            {/* Print-Only Crisp Office + Report Header */}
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
                <div className="text-lg font-extrabold text-slate-900">{ui.summaryTitle}</div>
              </div>
              <div className="text-end text-[11px] text-slate-700 space-y-0.5">
                <div>
                  <span className="font-bold">{periodLbl}: </span>
                  <span className="font-mono-num">{periodSummaryText}</span>
                </div>
                <div>
                  <span className="font-bold">{printedLbl}: </span>
                  <span className="font-mono-num">{formatDayDate(today, lang)}</span>
                </div>
              </div>
            </div>

            {/* Clean Period Presets + From-To Date Filter */}
            <div className="card-custom p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs no-print">
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--app-surface-muted)] border border-[var(--theme-border-soft)]">
                <button
                  type="button"
                  onClick={() => {
                    setSummaryFromDate('');
                    setSummaryToDate('');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    isAllPreset
                      ? 'bg-[var(--theme-accent-primary)] text-white'
                      : 'hover:bg-[var(--app-surface)]'
                  }`}
                >
                  {ui.periodAll}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSummaryFromDate(monthStart);
                    setSummaryToDate(today);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    isMonthPreset
                      ? 'bg-[var(--theme-accent-primary)] text-white'
                      : 'hover:bg-[var(--app-surface)]'
                  }`}
                >
                  {ui.thisMonth}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSummaryFromDate(yearStart);
                    setSummaryToDate(today);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    isYearPreset
                      ? 'bg-[var(--theme-accent-primary)] text-white'
                      : 'hover:bg-[var(--app-surface)]'
                  }`}
                >
                  {ui.thisYear}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CalendarDays className="w-4 h-4 opacity-65 shrink-0" />
                <span className="opacity-70 font-bold">{ui.from}</span>
                <input
                  type="date"
                  value={summaryFromDate}
                  onChange={(e) => setSummaryFromDate(e.target.value)}
                  className="hotel-input px-2.5 py-1.5 text-xs font-mono-num"
                />
                <span className="opacity-70 font-bold">{ui.to}</span>
                <input
                  type="date"
                  value={summaryToDate}
                  onChange={(e) => setSummaryToDate(e.target.value)}
                  className="hotel-input px-2.5 py-1.5 text-xs font-mono-num"
                />
              </div>
            </div>

            {/* 4 Clean Multi-Currency Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 print-report-avoid-break">
              <div className="card-custom p-4 space-y-1.5">
                <div className="text-xs opacity-70 font-bold flex items-center justify-between">
                  <span>{ui.collected}</span>
                  <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {totalContractsCount}
                  </span>
                </div>
                {renderStackedMoney((st) => st.cashInflowTotal, 'text-emerald-600 dark:text-emerald-400')}
              </div>

              <div className="card-custom p-4 space-y-1.5">
                <div className="text-xs opacity-70 font-bold">{ui.remaining}</div>
                {renderStackedMoney((st) => st.accountsReceivable, 'text-amber-600 dark:text-amber-400')}
              </div>

              <div className="card-custom p-4 space-y-1.5">
                <div className="text-xs opacity-70 font-bold">{ui.expensesFines}</div>
                {renderStackedMoney(
                  (st) => st.totalOperatingCosts + st.netPayrollCost,
                  'text-rose-600 dark:text-rose-400'
                )}
              </div>

              <div className="card-custom p-4 space-y-1.5 border-2 border-[var(--theme-accent-primary)]">
                <div className="text-xs font-extrabold flex items-center justify-between">
                  <span>{ui.netProfit}</span>
                  <BarChart3 className="w-4 h-4 text-[var(--theme-accent-primary)]" />
                </div>
                <div className="space-y-0.5">
                  {activeStatements.map((st) => (
                    <div
                      key={st.currency}
                      className={`font-mono-num text-lg sm:text-xl font-extrabold ${
                        st.netProfitCash >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatMoney(st.netProfitCash, st.currency)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Unified Multi-Currency Table */}
            <div className="card-custom overflow-hidden print-report-avoid-break">
              <div className="px-4 py-3 border-b border-[var(--theme-border-soft)] bg-[var(--theme-surface-light)] flex items-center justify-between">
                <h3 className="font-display text-sm font-extrabold">{ui.summaryTitle}</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-start">
                  <thead className="bg-[var(--app-surface-muted)] border-b border-[var(--theme-border-soft)]">
                    <tr>
                      <th className="py-3 px-4">{ui.itemCol}</th>
                      {activeStatements.map((st) => (
                        <th key={st.currency} className="py-3 px-4 text-end font-mono-num font-extrabold">
                          {st.currency}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border-soft)]">
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">{ui.contractsVal}</td>
                      {activeStatements.map((st) => (
                        <td key={st.currency} className="py-2.5 px-4 text-end font-mono-num font-bold text-sky-600 dark:text-sky-400">
                          {formatMoney(st.accrualRentalRevenue, st.currency)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">{ui.collected}</td>
                      {activeStatements.map((st) => (
                        <td key={st.currency} className="py-2.5 px-4 text-end font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                          {formatMoney(st.cashInflowTotal, st.currency)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4">{ui.remaining}</td>
                      {activeStatements.map((st) => (
                        <td key={st.currency} className="py-2.5 px-4 text-end font-mono-num font-bold text-amber-600 dark:text-amber-400">
                          {formatMoney(st.accountsReceivable, st.currency)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4">{ui.expensesFines}</td>
                      {activeStatements.map((st) => (
                        <td key={st.currency} className="py-2.5 px-4 text-end font-mono-num font-bold text-rose-600 dark:text-rose-400">
                          {st.totalOperatingCosts > 0 ? `-${formatMoney(st.totalOperatingCosts, st.currency)}` : formatMoney(0, st.currency)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4">{ui.payroll}</td>
                      {activeStatements.map((st) => (
                        <td key={st.currency} className="py-2.5 px-4 text-end font-mono-num text-amber-600 dark:text-amber-400">
                          {st.netPayrollCost > 0 ? `-${formatMoney(st.netPayrollCost, st.currency)}` : formatMoney(0, st.currency)}
                        </td>
                      ))}
                    </tr>
                    {showTaxRow && (
                      <tr>
                        <td className="py-2.5 px-4">{ui.tax(taxPct)}</td>
                        {activeStatements.map((st) => (
                          <td key={st.currency} className="py-2.5 px-4 text-end font-mono-num">
                            {st.taxAmountCash > 0 ? `-${formatMoney(st.taxAmountCash, st.currency)}` : formatMoney(0, st.currency)}
                          </td>
                        ))}
                      </tr>
                    )}
                    <tr className="opacity-80">
                      <td className="py-2.5 px-4">
                        <span>{ui.heldDeposits}</span>{' '}
                        <span className="text-[11px] opacity-70">({ui.heldNote})</span>
                      </td>
                      {activeStatements.map((st) => (
                        <td key={st.currency} className="py-2.5 px-4 text-end font-mono-num font-semibold">
                          {formatMoney(st.heldDepositsBalance, st.currency)}
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-[var(--theme-surface-tint)] font-extrabold">
                      <td className="py-3 px-4">{ui.netProfit}</td>
                      {activeStatements.map((st) => (
                        <td
                          key={st.currency}
                          className={`py-3 px-4 text-end font-mono-num text-sm sm:text-base ${
                            st.netProfitCash >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatMoney(st.netProfitCash, st.currency)}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Unified Compact Donut + Horizontal Summary Chart */}
            <div className="print-report-avoid-break">
              <UnifiedFinancialSummaryChart
                title={ui.chartTitle}
                lang={lang}
                series={activeStatements.map((st) => ({
                  currency: st.currency,
                  totalContracts: st.accrualRentalRevenue,
                  collected: st.cashInflowTotal,
                  expensesAndFines: st.totalOperatingCosts + st.netPayrollCost + st.taxAmountCash,
                  netProfit: st.netProfitCash,
                }))}
              />
            </div>

            {/* Clean Payment Methods & Expense Categories */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 print-report-avoid-break">
              <div className="card-custom p-4 space-y-3">
                <h3 className="font-display text-sm font-extrabold border-b border-[var(--theme-border-soft)] pb-2">
                  {ui.paymentMethodsTitle}
                </h3>
                <div className="space-y-2 text-xs">
                  {paymentMethodKeys.map((m) => (
                    <div key={m} className="hotel-subtle-box p-2.5 flex items-center justify-between gap-2">
                      <span className="font-bold">{getLocalizedPaymentMethod(m, lang)}</span>
                      <span className="font-mono-num font-extrabold text-emerald-600 dark:text-emerald-400">
                        {activeStatements
                          .filter((st) => Number(st.cashByMethod[m] || 0) > 0)
                          .map((st) => formatMoney(Number(st.cashByMethod[m] || 0), st.currency))
                          .join(' · ')}
                      </span>
                    </div>
                  ))}
                  {activeStatements.some((st) => st.customerFinesAmount > 0) && (
                    <div className="hotel-subtle-box p-2.5 flex items-center justify-between gap-2">
                      <span className="font-bold">{ui.custFines}</span>
                      <span className="font-mono-num font-extrabold text-amber-600 dark:text-amber-400">
                        {activeStatements
                          .filter((st) => st.customerFinesAmount > 0)
                          .map((st) => formatMoney(st.customerFinesAmount, st.currency))
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="card-custom p-4 space-y-3">
                <h3 className="font-display text-sm font-extrabold border-b border-[var(--theme-border-soft)] pb-2">
                  {ui.expCatsTitle}
                </h3>
                {expCatRows.length === 0 ? (
                  <div className="text-xs opacity-70 py-3 text-center">{ui.noExp}</div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {expCatRows.map((row) => (
                      <div key={row.cat} className="hotel-subtle-box p-2.5 flex items-center justify-between gap-2">
                        <span className="font-bold">{getLocalizedExpenseCategory(row.cat, lang)}</span>
                        <span className="font-mono-num font-extrabold text-rose-600 dark:text-rose-400">
                          {row.perCur.map((x) => formatMoney(x.amount, x.cur)).join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Settle Deposit Modal */}
      {settleTarget && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
          onClick={() => setSettleTarget(null)}
        >
          <div className="card-custom max-w-md w-full p-4 sm:p-6 space-y-4 shadow-2xl max-h-[94dvh] overflow-y-auto overscroll-contain" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--theme-border-soft)] pb-3">
              <h3 className="font-display text-lg font-extrabold">
                {t.settleModalTitle} #{settleTarget.contractNo}
              </h3>
              <button type="button" onClick={() => setSettleTarget(null)} className="p-1 opacity-70 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setConfirmSettleOpen(true);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold mb-1">
                  {t.deductionLbl} ({t.outOfLbl}{' '}
                  {formatMoney(
                    Number(settleTarget.insuranceAmount || 0),
                    settleTarget.insuranceCurrency || settleTarget.currency || defaultCurrency
                  )}
                  )
                </label>
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={deduction || ''}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setDeduction(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="0"
                    className="hotel-input flex-1 min-w-0 px-3 py-2 text-sm font-mono-num font-semibold"
                  />
                  <span className="px-3 py-2 rounded-[11px] bg-[var(--theme-surface-light)] border border-[var(--theme-border-soft)] text-xs font-extrabold shrink-0">
                    {settleTarget.insuranceCurrency || settleTarget.currency || defaultCurrency}
                  </span>
                </div>
              </div>
              <div className="hotel-subtle-box p-3 text-xs flex justify-between">
                <span>{t.refundToCustomerLbl}</span>
                <strong className="font-mono-num text-emerald-600">
                  {formatMoney(
                    Math.max(0, Number(settleTarget.insuranceAmount || 0) - deduction),
                    settleTarget.insuranceCurrency || settleTarget.currency || defaultCurrency
                  )}
                </strong>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t.refundMethodLbl}</label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="hotel-select w-full px-3.5 py-2 text-sm"
                >
                  {(Object.keys(PAYMENT_METHOD_I18N.ar) as PaymentMethod[]).map((k) => (
                    <option key={k} value={k}>
                      {getLocalizedPaymentMethod(k, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t.noteLbl}</label>
                <ComboSelectInput
                  value={note}
                  onChange={setNote}
                  options={settleNotePresets}
                  placeholder={t.notePlaceholder}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSettleTarget(null)} className="btn-grad-cancel px-4 py-2 text-xs">
                  {t.cancelBtn}
                </button>
                <button type="submit" className="btn-grad-success px-5 py-2 text-xs">
                  {t.settleSubmitBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {expModalOpen && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
          onClick={() => setExpModalOpen(false)}
        >
          <div className="card-custom max-w-lg w-full p-4 sm:p-6 space-y-4 shadow-2xl max-h-[94dvh] overflow-y-auto overscroll-contain" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--theme-border-soft)] pb-3">
              <h3 className="font-display text-lg font-extrabold">
                {editingExpId ? t.editExpenseTitle : t.newExpenseTitle}
              </h3>
              <button type="button" onClick={() => setExpModalOpen(false)} className="p-1 opacity-70 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={persistExpense} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t.categoryLbl}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="hotel-select w-full px-3 py-2 text-xs font-bold"
                  >
                    {expenseCategoryList.map((k) => (
                      <option key={k} value={k}>
                        {getLocalizedExpenseCategory(k, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t.vehicleOptLbl}</label>
                  <select
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    className="hotel-select w-full px-3 py-2 text-xs font-bold"
                  >
                    <option value="">{t.generalExpense}</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.code || v.regNo} — {getVehicleDisplayTitle(v)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t.expTitleLbl}</label>
                  <ComboSelectInput
                    required
                    value={title}
                    onChange={setTitle}
                    options={expenseTitlePresets}
                    placeholder={t.expTitlePh}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t.vendorLbl}</label>
                  <ComboSelectInput
                    value={vendor}
                    onChange={setVendor}
                    options={expenseVendorPresets}
                    placeholder={t.vendorPh}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 min-w-0">
                  <label className="block text-xs font-bold mb-1">{t.amountCurrencyLbl}</label>
                  <AmountCurrencyComboInput
                    amount={String(amount)}
                    onAmountChange={(val) => setAmount(Math.max(0, Number(val) || 0))}
                    currency={expCurrency}
                    onCurrencyChange={setExpCurrency}
                    required
                    min={0}
                    ariaLabel={t.amountCurrencyLbl}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold mb-1">{t.odometerLbl}</label>
                  <ComboSelectInput
                    type="number"
                    min={0}
                    value={String(odometer)}
                    onChange={(val) => setOdometer(Math.max(0, Number(val) || 0))}
                    options={['0', '20000', '50000', '100000']}
                    inputClassName="font-mono-num"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-bold mb-1">{t.thDate}</label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="hotel-input w-full px-2.5 py-2 text-xs font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t.noteLbl}</label>
                <ComboSelectInput
                  value={expNote}
                  onChange={setExpNote}
                  options={expenseNotePresets}
                  placeholder={t.expNotePh}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setExpModalOpen(false)} className="btn-grad-cancel px-4 py-2 text-xs">
                  {t.cancelBtn}
                </button>
                <button type="submit" disabled={busy} className="btn-grad-primary px-5 py-2 text-xs">
                  {busy ? t.savingBtn : t.saveExpenseBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmSettleOpen}
        lang={lang}
        title={t.confirmSettleTitle}
        description={
          settleTarget
            ? lang === 'en'
              ? `Deposit for contract #${settleTarget.contractNo} will be settled with deduction ${deduction} and the remaining amount refunded.`
              : lang === 'ku'
                ? `تەئمينا گرێبەستا #${settleTarget.contractNo} دێ ب بڕينا ${deduction} هێتە حیسابكرن و پارێ مايى دێ هێتە ڤەگەڕاندن.`
                : `سيتم تسوية تأمين عقد #${settleTarget.contractNo} مع استقطاع ${deduction} وإصدار سند إرجاع بالمبلغ المتبقي.`
            : ''
        }
        confirmLabel={t.confirmSettleBtn}
        tone="primary"
        busy={busy}
        onConfirm={() => void executeSettle()}
        onCancel={() => setConfirmSettleOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteExpTarget)}
        lang={lang}
        title={t.delExpenseTitle}
        description={
          deleteExpTarget
            ? lang === 'en'
              ? `Are you sure you want to delete expense "${deleteExpTarget.title}"?`
              : lang === 'ku'
                ? `تو پشتڕاستى ژ ژێبرنا خەرجيا "${deleteExpTarget.title}"؟`
                : `هل أنت متأكد من حذف مصروف "${deleteExpTarget.title}"؟`
            : ''
        }
        confirmLabel={t.delExpenseBtn}
        tone="danger"
        busy={busy}
        onConfirm={() => void confirmDeleteExpense()}
        onCancel={() => setDeleteExpTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deletePayTarget)}
        lang={lang}
        title={t.delPaymentTitle}
        description={
          deletePayTarget
            ? lang === 'en'
              ? `Are you sure you want to delete receipt #${deletePayTarget.receiptNo}?`
              : lang === 'ku'
                ? `تو پشتڕاستى ژ ژێبرنا پسوولا #${deletePayTarget.receiptNo}؟`
                : `هل أنت متأكد من حذف السند #${deletePayTarget.receiptNo}؟`
            : ''
        }
        confirmLabel={t.delPaymentBtn}
        tone="danger"
        busy={busy}
        onConfirm={() => void confirmDeletePayment()}
        onCancel={() => setDeletePayTarget(null)}
      />
      <VehicleProfitReportModal
        open={vehicleReportOpen}
        lang={lang}
        office={office}
        vehicles={vehicles}
        contracts={contracts}
        expenses={expenses}
        fines={fines}
        onClose={() => setVehicleReportOpen(false)}
      />
    </div>
  );
}
