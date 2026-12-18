import type { AppLanguage, Currency } from '../types/rental';
import { formatMoney } from '../lib/rentalUtils';

export interface UnifiedCurrencySeries {
  currency: Currency;
  totalContracts: number;
  collected: number;
  expensesAndFines: number;
  netProfit: number;
}

export interface HorizontalRankItem {
  id: string;
  label: string;
  subLabel?: string;
  value: number;
  currency: Currency;
  onClick?: () => void;
}

const CURRENCY_VISUAL_COLOR: Record<Currency, string> = {
  $: '#2563eb',
  IQD: '#059669',
  '€': '#d97706',
  '£': '#7c3aed',
};

// Visual weight only (used strictly to keep multi-currency slices & bars balanced; exact figures always print verbatim).
function toVisualWeight(amount: number, currency: Currency): number {
  const abs = Math.abs(Number(amount) || 0);
  if (currency === 'IQD') return abs / 1500;
  if (currency === '€') return abs * 1.08;
  if (currency === '£') return abs * 1.26;
  return abs;
}

const CHART_TEXT: Record<
  AppLanguage,
  {
    title: string;
    donutAllCurrencies: string;
    donutSingleCurrency: string;
    currenciesWord: string;
    totalContracts: string;
    collected: string;
    expensesAndFines: string;
    netProfit: string;
    netWord: string;
    noData: string;
    vehicleProfitTitle: string;
  }
> = {
  ar: {
    title: 'الملخص البياني',
    donutAllCurrencies: 'توزيع المبالغ',
    donutSingleCurrency: 'المقبوض والمصاريف',
    currenciesWord: 'عملات',
    totalContracts: 'إجمالي العقود',
    collected: 'المقبوض',
    expensesAndFines: 'المصاريف والغرامات',
    netProfit: 'صافي الربح',
    netWord: 'الصافي',
    noData: 'لا توجد أرقام بعد',
    vehicleProfitTitle: 'صافي الربح لكل مركبة',
  },
  ku: {
    title: 'پوختەیا گرافێ',
    donutAllCurrencies: 'دابه شكرنا كوژمان',
    donutSingleCurrency: 'وەرگرتی و خەرجی',
    currenciesWord: 'دراڤ',
    totalContracts: 'إجمالي العقود / گرێبەست',
    collected: 'المقبوض / وەرگرتی',
    expensesAndFines: 'المصاريف والغرامات / خەرجی',
    netProfit: 'صافي الربح / قازانج',
    netWord: 'صافی',
    noData: 'زانیاری نینن',
    vehicleProfitTitle: 'قازانجێ هەر تورمبێلەکێ',
  },
  en: {
    title: 'Visual Summary',
    donutAllCurrencies: 'All Currencies',
    donutSingleCurrency: 'Income vs Costs',
    currenciesWord: 'Curr.',
    totalContracts: 'Total Contracts',
    collected: 'Collected',
    expensesAndFines: 'Expenses & Fines',
    netProfit: 'Net Profit',
    netWord: 'Net',
    noData: 'No figures yet',
    vehicleProfitTitle: 'Net Profit by Vehicle',
  },
};

interface DonutSegment {
  key: string;
  label: string;
  weight: number;
  color: string;
}

function buildDonutArcs(segments: DonutSegment[], radius: number) {
  const circumference = 2 * Math.PI * radius;
  const active = segments.filter((s) => s.weight > 0);
  const total = active.reduce((sum, s) => sum + s.weight, 0);

  if (total <= 0) {
    return [];
  }

  // Enforce at least 6% visual arc when >1 segments so smaller active currencies remain visible
  const minFrac = active.length > 1 ? 0.06 : 0;
  const rawFracs = active.map((s) => Math.max(minFrac, s.weight / total));
  const fracSum = rawFracs.reduce((a, b) => a + b, 0);

  let accumulated = 0;
  return active.map((seg, i) => {
    const frac = rawFracs[i] / fracSum;
    const dashLen = frac * circumference;
    const offset = -accumulated * circumference;
    accumulated += frac;
    return {
      ...seg,
      dashArray: `${dashLen} ${circumference}`,
      dashOffset: offset,
    };
  });
}

export function UnifiedFinancialSummaryChart({
  title,
  series,
  lang = 'ar',
}: {
  title?: string;
  series: UnifiedCurrencySeries[];
  lang?: AppLanguage;
}) {
  const tx = CHART_TEXT[lang];
  const validSeries = series.filter(
    (s) =>
      Math.abs(s.totalContracts) > 0 ||
      Math.abs(s.collected) > 0 ||
      Math.abs(s.expensesAndFines) > 0 ||
      Math.abs(s.netProfit) > 0
  );

  if (validSeries.length === 0) {
    return null;
  }

  const isMultiCurrency = validSeries.length > 1;
  const single = !isMultiCurrency ? validSeries[0] : null;

  // Donut construction
  const radius = 40;
  const donutSegments: DonutSegment[] = isMultiCurrency
    ? validSeries.map((s) => ({
        key: s.currency,
        label: s.currency,
        weight: Math.max(
          0.01,
          toVisualWeight(Math.max(s.collected, s.totalContracts, s.expensesAndFines), s.currency)
        ),
        color: CURRENCY_VISUAL_COLOR[s.currency] || '#2563eb',
      }))
    : [
        {
          key: 'collected',
          label: tx.collected,
          weight: Math.max(0, single?.collected || 0),
          color: '#10b981',
        },
        {
          key: 'expenses',
          label: tx.expensesAndFines,
          weight: Math.max(0, single?.expensesAndFines || 0),
          color: '#f43f5e',
        },
      ];

  const arcs = buildDonutArcs(donutSegments, radius);

  const singleProfitPct = single
    ? single.collected > 0
      ? Math.round((single.netProfit / single.collected) * 100)
      : single.expensesAndFines > 0
        ? -100
        : 0
    : 0;

  // Horizontal 4 rows
  const rows = [
    {
      key: 'contracts',
      label: tx.totalContracts,
      barColor: 'bg-sky-500',
      textColor: 'text-sky-600 dark:text-sky-400',
      values: validSeries.map((s) => ({
        cur: s.currency,
        amount: s.totalContracts,
        formatted: formatMoney(s.totalContracts, s.currency),
      })),
      weight: validSeries.reduce((acc, s) => acc + toVisualWeight(s.totalContracts, s.currency), 0),
    },
    {
      key: 'collected',
      label: tx.collected,
      barColor: 'bg-emerald-500',
      textColor: 'text-emerald-600 dark:text-emerald-400',
      values: validSeries.map((s) => ({
        cur: s.currency,
        amount: s.collected,
        formatted: formatMoney(s.collected, s.currency),
      })),
      weight: validSeries.reduce((acc, s) => acc + toVisualWeight(s.collected, s.currency), 0),
    },
    {
      key: 'expenses',
      label: tx.expensesAndFines,
      barColor: 'bg-rose-500',
      textColor: 'text-rose-600 dark:text-rose-400',
      values: validSeries.map((s) => ({
        cur: s.currency,
        amount: s.expensesAndFines,
        formatted: formatMoney(s.expensesAndFines, s.currency),
      })),
      weight: validSeries.reduce(
        (acc, s) => acc + toVisualWeight(s.expensesAndFines, s.currency),
        0
      ),
    },
    {
      key: 'net',
      label: tx.netProfit,
      barColor: validSeries.every((s) => s.netProfit < 0)
        ? 'bg-rose-500'
        : 'bg-[var(--theme-accent-primary)]',
      textColor: validSeries.every((s) => s.netProfit < 0)
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-emerald-600 dark:text-emerald-400',
      values: validSeries.map((s) => ({
        cur: s.currency,
        amount: s.netProfit,
        formatted: formatMoney(s.netProfit, s.currency),
      })),
      weight: validSeries.reduce((acc, s) => acc + toVisualWeight(s.netProfit, s.currency), 0),
    },
  ];

  const maxRowWeight = Math.max(0.001, ...rows.map((r) => r.weight));

  return (
    <div className="card-custom p-3.5 sm:p-4 space-y-3 [print-color-adjust:exact]">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--theme-border-soft)]">
        <div className="font-display text-xs sm:text-sm font-extrabold text-[var(--theme-heading)] truncate">
          {title || tx.title}
        </div>
        <div className="text-[11px] font-mono-num font-bold text-[var(--theme-text-muted)] shrink-0">
          {validSeries.map((s) => s.currency).join(' · ')}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Left/Start: Compact Unified Donut Circle */}
        <div className="md:col-span-5 flex items-center gap-3.5">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="var(--app-surface-muted)"
                strokeWidth="13"
              />
              {arcs.map((arc) => (
                <circle
                  key={arc.key}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth="13"
                  strokeDasharray={arc.dashArray}
                  strokeDashoffset={arc.dashOffset}
                  strokeLinecap="butt"
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
              {isMultiCurrency ? (
                <>
                  <span className="font-mono-num text-sm font-extrabold leading-none">
                    {validSeries.length}
                  </span>
                  <span className="text-[10px] font-bold text-[var(--theme-text-muted)] mt-0.5">
                    {tx.currenciesWord}
                  </span>
                </>
              ) : (
                <>
                  <span
                    dir="ltr"
                    className={`font-mono-num text-xs sm:text-sm font-extrabold leading-none ${
                      singleProfitPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {singleProfitPct}%
                  </span>
                  <span className="text-[10px] font-bold text-[var(--theme-text-muted)] mt-0.5">
                    {single?.currency}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1.5 text-xs">
            <div className="text-[11px] font-bold text-[var(--theme-text-muted)]">
              {isMultiCurrency ? tx.donutAllCurrencies : tx.donutSingleCurrency}
            </div>
            {isMultiCurrency ? (
              <div className="space-y-1.5">
                {validSeries.map((s) => (
                  <div key={s.currency} className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-num font-extrabold shrink-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CURRENCY_VISUAL_COLOR[s.currency] || '#2563eb' }}
                      />
                      <span>{s.currency}</span>
                    </span>
                    <div className="text-end min-w-0">
                      <div className="font-mono-num font-extrabold leading-tight truncate">
                        {formatMoney(s.collected, s.currency)}
                      </div>
                      <div
                        className={`text-[10px] font-mono-num font-bold leading-tight truncate ${
                          s.netProfit >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.netWord}: {formatMoney(s.netProfit, s.currency)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : single ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <span className="w-2 h-2 rounded-xs bg-emerald-500 shrink-0" />
                    <span>{tx.collected}</span>
                  </span>
                  <span className="font-mono-num font-extrabold text-emerald-600 dark:text-emerald-400">
                    {formatMoney(single.collected, single.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                    <span className="w-2 h-2 rounded-xs bg-rose-500 shrink-0" />
                    <span>{tx.expensesAndFines}</span>
                  </span>
                  <span className="font-mono-num font-extrabold text-rose-600 dark:text-rose-400">
                    {formatMoney(single.expensesAndFines, single.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--theme-border-soft)]">
                  <span className="text-[11px] font-extrabold">{tx.netProfit}</span>
                  <span
                    className={`font-mono-num font-extrabold ${
                      single.netProfit >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatMoney(single.netProfit, single.currency)}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right/End: 4 Clean Horizontal Bars inside the SAME frame */}
        <div className="md:col-span-7 space-y-2.5 pt-3 border-t border-[var(--theme-border-soft)] md:pt-0 md:border-t-0 md:border-s md:ps-4">
          {rows.map((row) => {
            const pct =
              row.weight <= 0 ? 4 : Math.max(8, Math.round((row.weight / maxRowWeight) * 100));
            return (
              <div key={row.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--theme-text-main)] shrink-0">
                    {row.label}
                  </span>
                  <span
                    className={`font-mono-num font-extrabold text-end truncate ${row.textColor}`}
                  >
                    {row.values.map((v) => v.formatted).join(' · ')}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--app-surface-muted)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${row.barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SimpleHorizontalRankingChart({
  title,
  items,
  lang = 'ar',
}: {
  title?: string;
  items: HorizontalRankItem[];
  lang?: AppLanguage;
}) {
  const tx = CHART_TEXT[lang];
  if (items.length === 0) return null;

  const weighted = items.map((item) => ({
    ...item,
    weight: toVisualWeight(item.value, item.currency),
  }));
  const maxWeight = Math.max(0.001, ...weighted.map((i) => i.weight));

  return (
    <div className="card-custom p-3.5 sm:p-4 space-y-2.5 [print-color-adjust:exact]">
      <div className="font-display text-xs sm:text-sm font-extrabold text-[var(--theme-heading)] pb-2 border-b border-[var(--theme-border-soft)]">
        {title || tx.vehicleProfitTitle}
      </div>
      <div className="space-y-2 max-h-64 overflow-y-auto pe-1 print:max-h-none print:overflow-visible print:pe-0">
        {weighted.map((item) => {
          const pct =
            item.weight <= 0 ? 4 : Math.max(8, Math.round((item.weight / maxWeight) * 100));
          const positive = item.value >= 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              disabled={!item.onClick}
              className="w-full text-start space-y-1 hover:opacity-90 disabled:cursor-default print:break-inside-avoid"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold truncate">
                  <span className="font-mono-num">{item.label}</span>
                  {item.subLabel ? (
                    <span className="text-[11px] font-normal text-[var(--theme-text-muted)] ms-1.5">
                      · {item.subLabel}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`font-mono-num font-extrabold shrink-0 ${
                    positive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatMoney(item.value, item.currency)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--app-surface-muted)] overflow-hidden print:bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    positive ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
