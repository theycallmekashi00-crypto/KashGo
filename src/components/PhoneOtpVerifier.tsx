import React, { useEffect, useId, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import {
  clearRecaptchaVerifier,
  confirmPhoneVerificationOtp,
  formatPkE164Phone,
  PendingOtpSession,
  sendPhoneVerificationOtp,
} from '../services/phoneAuth';
import { Language } from '../types';

interface PhoneOtpVerifierProps {
  phone: string;
  onPhoneChange: (nextPhone: string) => void;
  verifiedPhone?: string;
  isVerified: boolean;
  lang?: Language;
  placeholder?: string;
  required?: boolean;
  onVerified: (formattedPhone: string, e164Phone: string) => void | Promise<void>;
}

export const PhoneOtpVerifier: React.FC<PhoneOtpVerifierProps> = ({
  phone,
  onPhoneChange,
  verifiedPhone,
  isVerified,
  lang = 'en',
  placeholder = '03xx-xxxxxxx',
  required = false,
  onVerified,
}) => {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const recaptchaId = `kashgo-recaptcha-${reactId}`;

  const [otpSession, setOtpSession] = useState<PendingOtpSession | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    return () => {
      clearRecaptchaVerifier(recaptchaId);
    };
  }, [recaptchaId]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const currentE164 = formatPkE164Phone(phone);
  const verifiedE164 = verifiedPhone ? formatPkE164Phone(verifiedPhone) : null;
  const matchesVerified = Boolean(
    isVerified && currentE164 && (!verifiedE164 || currentE164 === verifiedE164)
  );

  const handleSendOtp = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    if (!currentE164) {
      setErrorMsg(
        lang === 'ur'
          ? 'صحیح موبائل نمبر درج کریں (مثلاً 0300-1234567)۔'
          : 'Enter a valid Pakistani mobile number (e.g. 0300-1234567).'
      );
      return;
    }
    setSending(true);
    try {
      const session = await sendPhoneVerificationOtp(phone, recaptchaId);
      setOtpSession(session);
      setOtpCode('');
      setCooldown(60);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setSending(false);
    }
  };

  const handleConfirmOtp = async () => {
    if (!otpSession) return;
    setErrorMsg('');
    setConfirming(true);
    try {
      const res = await confirmPhoneVerificationOtp(otpSession, otpCode, recaptchaId);
      onPhoneChange(res.verifiedPhone);
      await onVerified(res.verifiedPhone, res.e164);
      setOtpSession(null);
      setOtpCode('');
      setCooldown(0);
      setSuccessMsg(
        lang === 'ur'
          ? 'موبائل نمبر OTP کے ذریعے تصدیق ہو گیا!'
          : 'Mobile number verified via OTP!'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <input
          type="tel"
          value={phone}
          onChange={(e) => {
            onPhoneChange(e.target.value);
            setErrorMsg('');
            setSuccessMsg('');
            if (otpSession) setOtpSession(null);
          }}
          placeholder={placeholder}
          required={required}
          className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
        />
        {matchesVerified ? (
          <span className="h-10 px-2.5 rounded-xl bg-green-50 dark:bg-green-950/60 border border-green-200 dark:border-green-800 text-[#16A34A] text-[11px] font-bold inline-flex items-center gap-1 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{lang === 'ur' ? 'تصدیق شدہ' : 'Verified'}</span>
          </span>
        ) : (
          <button
            type="button"
            disabled={sending || cooldown > 0}
            onClick={handleSendOtp}
            className="h-10 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            {sending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <KeyRound className="w-3.5 h-3.5" />
            )}
            <span>
              {sending
                ? lang === 'ur'
                  ? 'بھیج رہے ہیں...'
                  : 'Sending...'
                : cooldown > 0
                ? `${cooldown}s`
                : lang === 'ur'
                ? 'OTP بھیجیں'
                : 'Send OTP'}
            </span>
          </button>
        )}
      </div>

      {otpSession && (
        <div className="p-2.5 rounded-xl bg-green-50/70 dark:bg-green-950/30 border border-green-200 dark:border-green-900 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300">
            <span>
              {lang === 'ur'
                ? `${otpSession.e164} پر 6 ہندسوں کا OTP بھیجا گیا ہے`
                : `Enter 6-digit OTP sent to ${otpSession.e164}`}
            </span>
            {cooldown === 0 && (
              <button
                type="button"
                disabled={sending}
                onClick={handleSendOtp}
                className="font-bold text-[#16A34A] hover:underline cursor-pointer shrink-0"
              >
                {lang === 'ur' ? 'دوبارہ بھیجیں' : 'Resend'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit OTP"
              className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-green-300 dark:border-green-800 bg-white dark:bg-slate-950 text-xs font-mono-nums tracking-[0.25em] text-center font-bold focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
            />
            <button
              type="button"
              disabled={confirming || otpCode.length < 6}
              onClick={handleConfirmOtp}
              className="h-9 px-3 rounded-lg bg-[#16A34A] hover:bg-green-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {confirming ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>{lang === 'ur' ? 'تصدیق کریں' : 'Verify OTP'}</span>
            </button>
          </div>
        </div>
      )}

      {successMsg && (
        <p className="text-[11px] font-semibold text-[#16A34A] inline-flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{successMsg}</span>
        </p>
      )}

      {errorMsg && (
        <p className="text-[11px] font-medium text-red-600 dark:text-red-400 leading-relaxed">
          {errorMsg}
        </p>
      )}

      {/* Persistent invisible reCAPTCHA mount for Firebase Phone Auth */}
      <div id={recaptchaId} />
    </div>
  );
};
