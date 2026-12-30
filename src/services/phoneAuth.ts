import {
  ConfirmationResult,
  linkWithPhoneNumber,
  PhoneAuthProvider,
  RecaptchaVerifier,
  updatePhoneNumber,
} from 'firebase/auth';
import { auth } from '../firebase';

export type PendingOtpSession =
  | {
      mode: 'link';
      confirmationResult: ConfirmationResult;
      e164: string;
    }
  | {
      mode: 'update';
      verificationId: string;
      e164: string;
    };

const activeVerifiers = new Map<string, RecaptchaVerifier>();

export function clearRecaptchaVerifier(containerId: string): void {
  const existing = activeVerifiers.get(containerId);
  if (existing) {
    try {
      existing.clear();
    } catch {
      // Ignore cleanup error if DOM already unmounted
    }
    activeVerifiers.delete(containerId);
  }
  if (typeof document !== 'undefined') {
    const el = document.getElementById(containerId);
    if (el) el.innerHTML = '';
  }
}

/**
 * Normalizes Pakistani & AJK mobile numbers (03xx-xxxxxxx, 3xxxxxxxxx, +923xxxxxxxxx)
 * as well as valid E.164 international numbers to strict +E.164 format.
 */
export function formatPkE164Phone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  if (/^03\d{9}$/.test(cleaned)) {
    return `+92${cleaned.slice(1)}`;
  }
  if (/^3\d{9}$/.test(cleaned)) {
    return `+92${cleaned}`;
  }
  if (/^923\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^00923\d{9}$/.test(cleaned)) {
    return `+${cleaned.slice(2)}`;
  }
  if (/^\+[1-9]\d{8,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function formatDisplayPkPhone(raw: string): string {
  const e164 = formatPkE164Phone(raw);
  if (!e164) return raw.trim();
  if (e164.startsWith('+923') && e164.length === 13) {
    return `0${e164.slice(3, 6)}-${e164.slice(6)}`;
  }
  return e164;
}

export function mapPhoneAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string } | null)?.code || '';
  const combined = `${code} ${raw}`.toLowerCase();

  if (combined.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (combined.includes('operation-not-allowed')) {
    return 'Phone OTP provider is not enabled yet. Enable "Phone" under Firebase Console → Authentication → Sign-in method.';
  }
  if (combined.includes('billing-not-enabled')) {
    return 'Live SMS OTP requires Firebase Blaze plan, OR add a test number & OTP in Firebase Console → Authentication → Sign-in method → Phone → Phone numbers for testing.';
  }
  if (combined.includes('invalid-phone-number')) {
    return 'Invalid mobile number. Enter a valid Pakistani number like 0300-1234567 or +923001234567.';
  }
  if (combined.includes('invalid-verification-code')) {
    return 'Wrong 6-digit OTP code. Please check the SMS and try again.';
  }
  if (combined.includes('code-expired') || combined.includes('session-expired')) {
    return 'OTP expired. Please request a new verification code.';
  }
  if (combined.includes('credential-already-in-use') || combined.includes('phone-number-already-exists')) {
    return 'This phone number is already verified on another Safar-e-Kashmir account.';
  }
  if (combined.includes('too-many-requests')) {
    return 'Too many OTP requests. Please wait a few minutes before retrying.';
  }
  if (combined.includes('requires-recent-login')) {
    return 'For security, please sign out and sign back in with Google before updating your verified phone number.';
  }
  if (combined.includes('captcha-check-failed') || combined.includes('missing-recaptcha')) {
    return 'Security verification failed. Please reload and try Send OTP again.';
  }
  return raw || 'Unable to verify phone number via OTP. Please try again.';
}

export async function sendPhoneVerificationOtp(
  rawPhone: string,
  recaptchaContainerId: string
): Promise<PendingOtpSession> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google first before verifying your phone number.');
  }

  const e164 = formatPkE164Phone(rawPhone);
  if (!e164) {
    throw new Error('Enter a valid mobile number (e.g. 0300-1234567 or +923001234567).');
  }

  clearRecaptchaVerifier(recaptchaContainerId);
  const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
    size: 'invisible',
  });
  activeVerifiers.set(recaptchaContainerId, verifier);

  try {
    const hasLinkedPhone = user.providerData.some((p) => p.providerId === 'phone');
    if (hasLinkedPhone) {
      const provider = new PhoneAuthProvider(auth);
      const verificationId = await provider.verifyPhoneNumber(e164, verifier);
      return { mode: 'update', verificationId, e164 };
    }
    const confirmationResult = await linkWithPhoneNumber(user, e164, verifier);
    return { mode: 'link', confirmationResult, e164 };
  } catch (err) {
    clearRecaptchaVerifier(recaptchaContainerId);
    throw new Error(mapPhoneAuthError(err));
  }
}

export async function confirmPhoneVerificationOtp(
  session: PendingOtpSession,
  otpCode: string,
  recaptchaContainerId: string
): Promise<{ verifiedPhone: string; e164: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Session expired. Please sign in again.');
  }
  const cleanCode = otpCode.replace(/\D/g, '').trim();
  if (cleanCode.length < 6) {
    throw new Error('Enter the 6-digit OTP code sent to your mobile.');
  }

  try {
    if (session.mode === 'link') {
      await session.confirmationResult.confirm(cleanCode);
    } else {
      const credential = PhoneAuthProvider.credential(session.verificationId, cleanCode);
      await updatePhoneNumber(user, credential);
    }
    await user.reload();
    await user.getIdToken(true);
    clearRecaptchaVerifier(recaptchaContainerId);
    return {
      verifiedPhone: formatDisplayPkPhone(session.e164),
      e164: session.e164,
    };
  } catch (err) {
    throw new Error(mapPhoneAuthError(err));
  }
}
