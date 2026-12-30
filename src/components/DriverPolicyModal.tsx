import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { Language } from '../types';

interface DriverPolicyModalProps {
  open: boolean;
  initialLang?: Language;
  standardPct?: number;
  premiumPct?: number;
  thresholdPkr?: number;
  onboardingDays?: number;
  requireAcceptButton?: boolean;
  onAccept?: () => void;
  onClose: () => void;
}

export const DriverPolicyModal: React.FC<DriverPolicyModalProps> = ({
  open,
  initialLang = 'en',
  standardPct = 5,
  premiumPct = 10,
  thresholdPkr = 1000,
  onboardingDays = 30,
  requireAcceptButton = false,
  onAccept,
  onClose,
}) => {
  const [policyLang, setPolicyLang] = useState<Language>(initialLang);

  if (!open) return null;

  const isUr = policyLang === 'ur';

  return (
    <div className="fixed inset-0 z-[1300] bg-black/60 flex items-end sm:items-center justify-center p-3 sm:p-4">
      <div
        dir={isUr ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-[#0B3B24] text-white">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">
                {isUr
                  ? 'سفرِ کشمیر — ڈرائیور کمیشن پالیسی و ہدایات'
                  : 'Safar-e-Kashmir — Driver Policy & Commission'}
              </h3>
              <p className="text-[11px] text-emerald-100/90 truncate">
                {isUr
                  ? 'اکاؤنٹ بنانے سے پہلے تمام اصول غور سے پڑھ لیں'
                  : 'Please read all commission & safety guidelines carefully'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close policy"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language Toggle */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-500">
            {isUr ? 'زبان منتخب کریں:' : 'Select Language:'}
          </span>
          <div className="inline-flex p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPolicyLang('en')}
              className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                !isUr
                  ? 'bg-white dark:bg-slate-900 text-[#0B3B24] dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setPolicyLang('ur')}
              className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                isUr
                  ? 'bg-white dark:bg-slate-900 text-[#0B3B24] dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              اردو
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
          {!isUr ? (
            <>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-1">
                <p className="font-extrabold text-[#0B3B24] dark:text-emerald-300">
                  Welcome to Safar-e-Kashmir!
                </p>
                <p>
                  Our goal is to provide drivers and passengers a reliable, transparent, and
                  convenient travel service across Azad Kashmir &amp; Pakistan.
                </p>
              </div>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  1. Commission Structure ({standardPct}% / {premiumPct}%)
                </h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>First {onboardingDays} Days (Onboarding Offer):</strong> 0% commission
                    for newly joined drivers.
                  </li>
                  <li>
                    <strong>Standard Rides ({standardPct}%):</strong> Applied on all completed
                    rides up to <strong>Rs. {thresholdPkr.toLocaleString()}</strong>.
                  </li>
                  <li>
                    <strong>Premium Rides ({premiumPct}%):</strong> Applied on all completed
                    rides above <strong>Rs. {thresholdPkr.toLocaleString()}</strong>.
                  </li>
                  <li>
                    <strong>Cancelled Rides:</strong> No commission is charged on cancelled rides.
                  </li>
                </ul>
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[11px] space-y-0.5">
                  <p className="font-bold text-amber-800 dark:text-amber-300">
                    Clear Example (Threshold Rs. {thresholdPkr.toLocaleString()}):
                  </p>
                  <p>
                    • Fare <strong>Rs. {thresholdPkr.toLocaleString()}</strong> → Commission:{' '}
                    <strong>Rs. {Math.round((thresholdPkr * standardPct) / 100)}</strong> (
                    {standardPct}%)
                  </p>
                  <p>
                    • Fare <strong>Rs. {(thresholdPkr + 1).toLocaleString()}</strong> → Commission:{' '}
                    <strong>Rs. {Math.round(((thresholdPkr + 1) * premiumPct) / 100)}</strong> (
                    {premiumPct}%)
                  </p>
                </div>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  2. Essential Guidelines for Drivers
                </h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Do not cancel an accepted ride without a valid reason.</li>
                  <li>Behave politely and respectfully with all passengers.</li>
                  <li>Confirm the passenger, OTP, and destination before starting the ride.</li>
                  <li>Keep your vehicle clean, well-maintained, and roadworthy.</li>
                  <li>Always carry a valid driving licence and required vehicle documents.</li>
                  <li>Never share any passenger&apos;s personal information with others.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  3. Cancellation Policy
                </h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Cancelling accepted rides without a valid reason may result in a warning.</li>
                  <li>Repeated cancellations may lead to temporary account suspension.</li>
                  <li>If a passenger cancels, you receive an instant notification.</li>
                  <li>Strict action is taken against fake bookings and intentional cancellations.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  4. Ratings, Rewards &amp; Admin Controls
                </h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Passengers and drivers can rate each other from 1 to 5 stars after every ride.</li>
                  <li>Higher-rated drivers receive priority on incoming requests.</li>
                  <li>Bonuses after 10 completed rides, monthly best-driver rewards &amp; referrals.</li>
                  <li>
                    Admin reviews registrations, manages commission rates, resolves disputes, and
                    monitors daily/weekly/monthly earnings.
                  </li>
                </ul>
              </section>
            </>
          ) : (
            <>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-1">
                <p className="font-extrabold text-[#0B3B24] dark:text-emerald-300">
                  سفرِ کشمیر میں خوش آمدید!
                </p>
                <p>
                  سفرِ کشمیر کا مقصد ڈرائیورز اور مسافروں کو آزاد کشمیر اور پاکستان بھر میں
                  بااعتماد، شفاف اور آرام دہ سفر فراہم کرنا ہے۔
                </p>
              </div>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  1. کمیشن پالیسی ({standardPct}% / {premiumPct}%)
                </h4>
                <ul className="list-disc pr-5 space-y-1">
                  <li>
                    <strong>پہلے {onboardingDays} دن (ویلکم آفر):</strong> نئے ڈرائیورز کے لیے{' '}
                    <strong>0% کمیشن</strong>۔
                  </li>
                  <li>
                    <strong>عام سواری ({standardPct}%):</strong>{' '}
                    <strong>Rs. {thresholdPkr.toLocaleString()}</strong> تک کی تمام مکمل سواریوں پر{' '}
                    <strong>{standardPct}% کمیشن</strong>۔
                  </li>
                  <li>
                    <strong>بڑی / پریمیم سواری ({premiumPct}%):</strong>{' '}
                    <strong>Rs. {thresholdPkr.toLocaleString()}</strong> سے زیادہ کرایے والی مکمل
                    سواریوں پر <strong>{premiumPct}% کمیشن</strong>۔
                  </li>
                  <li>
                    <strong>منسوخ شدہ سواری:</strong> کینسل کی گئی سواری پر کوئی کمیشن نہیں کٹے گا۔
                  </li>
                </ul>
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[11px] space-y-0.5">
                  <p className="font-bold text-amber-800 dark:text-amber-300">
                    واضح مثال (حد Rs. {thresholdPkr.toLocaleString()}):
                  </p>
                  <p>
                    • کرایہ <strong>Rs. {thresholdPkr.toLocaleString()}</strong> ← کمیشن:{' '}
                    <strong>Rs. {Math.round((thresholdPkr * standardPct) / 100)}</strong> (
                    {standardPct}%)
                  </p>
                  <p>
                    • کرایہ <strong>Rs. {(thresholdPkr + 1).toLocaleString()}</strong> ← کمیشن:{' '}
                    <strong>Rs. {Math.round(((thresholdPkr + 1) * premiumPct) / 100)}</strong> (
                    {premiumPct}%)
                  </p>
                </div>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  2. ڈرائیورز کے لیے ضروری ہدایات
                </h4>
                <ul className="list-disc pr-5 space-y-1">
                  <li>سواری قبول کرنے کے بعد معقول وجہ کے بغیر کینسل نہ کریں۔</li>
                  <li>مسافروں کے ساتھ شائستگی اور احترام سے پیش آئیں۔</li>
                  <li>سفر شروع کرنے سے پہلے مسافر کا نام، 4 ہندسوں کا OTP اور منزل کی تصدیق کریں۔</li>
                  <li>گاڑی صاف ستھری، فٹ اور سفر کے قابل رکھیں۔</li>
                  <li>ڈرائیونگ لائسنس اور گاڑی کے تمام ضروری کاغذات ہمیشہ ساتھ رکھیں۔</li>
                  <li>کسی بھی مسافر کی ذاتی معلومات یا نمبر کسی سے شیئر نہ کریں۔</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  3. منسوخی (کینسلیشن) پالیسی
                </h4>
                <ul className="list-disc pr-5 space-y-1">
                  <li>بلاوجہ قبول شدہ سواری منسوخ کرنے پر وارننگ دی جا سکتی ہے۔</li>
                  <li>بار بار منسوخی پر اکاؤنٹ عارضی طور پر معطل ہو سکتا ہے۔</li>
                  <li>مسافر کی جانب سے منسوخی پر ڈرائیور کو فوراً اطلاع ملے گی۔</li>
                  <li>جعلی بکنگ اور جان بوجھ کر کی گئی منسوخی پر سخت کارروائی کی جائے گی۔</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-extrabold text-slate-900 dark:text-white">
                  4. ریٹنگ، انعامات اور ایڈمن کنٹرولز
                </h4>
                <ul className="list-disc pr-5 space-y-1">
                  <li>ہر سفر کے بعد مسافر اور ڈرائیور ایک دوسرے کو 1 سے 5 اسٹار ریٹنگ دے سکیں گے۔</li>
                  <li>بہتر ریٹنگ والے ڈرائیورز کو رائیڈز میں ترجیح ملے گی۔</li>
                  <li>10 مکمل سواریوں پر بونس، ماہانہ بہترین ڈرائیور انعام اور ریفرل ریوارڈز۔</li>
                  <li>
                    ایڈمن رجسٹریشن کی منظوری، کمیشن سیٹنگ، شکایات کے حل اور آمدنی کی رپورٹس کی
                    نگرانی کرتا ہے۔
                  </li>
                </ul>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {requireAcceptButton && onAccept ? (
            <button
              type="button"
              onClick={() => {
                onAccept();
                onClose();
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isUr
                  ? 'میں کمیشن پالیسی اور تمام ہدایات سے متفق ہوں'
                  : 'I Agree to Commission Policy & Guidelines'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[42px] rounded-xl bg-[#0B3B24] hover:bg-[#16A34A] text-white font-bold text-xs cursor-pointer"
            >
              {isUr ? 'بند کریں' : 'Close'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
