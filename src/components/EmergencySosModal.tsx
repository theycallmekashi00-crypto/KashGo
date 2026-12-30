import React from 'react';
import { PhoneCall, Share2, ShieldAlert, X } from 'lucide-react';
import { Language, Ride } from '../types';

interface EmergencySosModalProps {
  open: boolean;
  ride: Ride | null;
  lang: Language;
  role: 'passenger' | 'driver';
  onSendAdminAlert: () => void;
  onShareLocation?: () => void;
  onClose: () => void;
}

export const EmergencySosModal: React.FC<EmergencySosModalProps> = ({
  open,
  ride,
  lang,
  role,
  onSendAdminAlert,
  onShareLocation,
  onClose,
}) => {
  if (!open || !ride) return null;
  const isUr = lang === 'ur';

  return (
    <div className="fixed inset-0 z-[1400] bg-black/70 flex items-end sm:items-center justify-center p-4">
      <div
        dir={isUr ? 'rtl' : 'ltr'}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border-2 border-red-600 shadow-2xl overflow-hidden"
      >
        <div className="p-4 bg-red-600 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 shrink-0 animate-pulse" />
            <div>
              <h3 className="text-base font-extrabold leading-tight">
                {isUr ? 'ہنگامی مدد (SOS)' : 'Emergency SOS'}
              </h3>
              <p className="text-[11px] text-red-100">
                {isUr ? 'کسی بھی خطرے کی صورت میں فوراً کال کریں' : 'Immediate safety assistance'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
            aria-label="Close SOS"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Primary Direct Call 15 */}
          <a
            href="tel:15"
            onClick={onSendAdminAlert}
            className="w-full min-h-[54px] rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-lg transition-colors"
          >
            <PhoneCall className="w-5 h-5" />
            <span>
              {isUr ? 'پولیس ایمرجنسی 15 پر کال کریں' : 'Call Police Emergency 15'}
            </span>
          </a>

          {/* Send Alert to Admin */}
          <button
            type="button"
            onClick={() => {
              onSendAdminAlert();
              onClose();
            }}
            className="w-full min-h-[44px] rounded-xl border-2 border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>
              {isUr ? 'سفرِ کشمیر ایڈمن کو SOS الرٹ بھیجیں' : 'Send SOS Alert to Safar-e-Kashmir Admin'}
            </span>
          </button>

          {onShareLocation && (
            <button
              type="button"
              onClick={onShareLocation}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#16A34A]" />
              <span>
                {isUr ? 'فیملی کے ساتھ لائیو لوکیشن شیئر کریں' : 'Share Live Trip with Family'}
              </span>
            </button>
          )}

          {/* Ride Reference Details to Read to 15 Operator */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] space-y-1">
            <p className="font-bold text-slate-800 dark:text-slate-200">
              {isUr ? 'پولیس 15 کو بتانے کے لیے تفصیل:' : 'Details to share with Police 15:'}
            </p>
            <p>
              <strong>Ride ID:</strong> <span className="font-mono-nums">{ride.id}</span>
            </p>
            <p>
              <strong>{isUr ? 'راستہ:' : 'Route:'}</strong> {ride.pickup.name} → {ride.dropoff.name}
            </p>
            {role === 'passenger' && ride.driverName && (
              <p>
                <strong>{isUr ? 'ڈرائیور:' : 'Driver:'}</strong> {ride.driverName} (
                {ride.plateNumber || 'N/A'})
              </p>
            )}
            {role === 'driver' && (
              <p>
                <strong>{isUr ? 'مسافر:' : 'Passenger:'}</strong> {ride.passengerName} (
                {ride.passengerPhone})
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
