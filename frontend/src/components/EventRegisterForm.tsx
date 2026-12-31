'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, ShieldCheck, UserCheck, Sparkles } from 'lucide-react';
import { createClient } from '../lib/supabase/client';

interface Props {
  eventId: string;
  trackId: string | null;
  isPaid: boolean;
  feeAmount: number | null;
  upiId: string | null;
  upiQrUrl: string | null;
  existingRegistrationId: string | null;
  existingStatus: string | null;
}

export default function EventRegisterForm({
  eventId,
  trackId,
  isPaid,
  feeAmount,
  upiId,
  upiQrUrl,
  existingRegistrationId,
  existingStatus,
}: Props) {
  const router = useRouter();

  // Profile fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('student');
  const [organization, setOrganization] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [branch, setBranch] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [paymentRef, setPaymentRef] = useState('');

  // UI state
  const [isPrefilled, setIsPrefilled] = useState(false);
  const [isFirstTime, setIsFirstTime] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Fetch current user and profile to auto-fill saved information
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      setLoadingProfile(false);
      return;
    }

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        setLoadingProfile(false);
        return;
      }

      let prof: Record<string, any> | null = null;
      const profRes = await supabase
        .from('profiles')
        .select('full_name, phone, college, enrollment_no, branch, year_of_study, designation')
        .eq('id', user.id)
        .maybeSingle();
      if (profRes.error && (profRes.error.message?.toLowerCase().includes('branch') || profRes.error.message?.toLowerCase().includes('year_of_study'))) {
        const fb = await supabase
          .from('profiles')
          .select('full_name, phone, college, enrollment_no, designation')
          .eq('id', user.id)
          .maybeSingle();
        prof = fb.data;
      } else {
        prof = profRes.data;
      }

      const userMetaName = user.user_metadata?.full_name || '';
      const name = prof?.full_name || userMetaName || '';
      const userPhone = prof?.phone || '';
      const college = prof?.college || '';
      const enroll = prof?.enrollment_no || '';
      const userBranch = prof?.branch || '';
      const userYear = prof?.year_of_study || '';

      if (name) setFullName(name);
      if (userPhone) setPhone(userPhone);
      if (college) setOrganization(college);
      if (enroll) setEnrollmentNo(enroll);
      if (userBranch) setBranch(userBranch);
      if (userYear) setYearOfStudy(userYear);

      // If user already has contact phone, college/enroll, AND branch+year saved, enable auto-filled mode
      if (userPhone.trim() && (college.trim() || enroll.trim()) && userBranch.trim() && userYear.trim()) {
        setIsPrefilled(true);
        setIsFirstTime(false);
      } else {
        setIsPrefilled(false);
        setIsFirstTime(!userPhone.trim());
      }

      setLoadingProfile(false);
    });
  }, []);

  if (existingRegistrationId && existingStatus !== 'cancelled') {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          Registration Confirmed ({existingStatus?.replace('_', ' ')})
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Your seat is confirmed. Access your digital gate pass with QR code below.
        </p>
        <Link
          href={`/portal/registrations/${existingRegistrationId}`}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-[#C01E30] hover:bg-[#a01828] text-white text-xs font-semibold shadow-sm transition-all"
        >
          Open Ticket &amp; QR Pass →
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (category.includes('student') && (!branch.trim() || !yearOfStudy.trim())) {
      setIsPrefilled(false);
      setError('Please enter your Branch and Year to complete registration.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/events/${eventId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          track_id: trackId,
          full_name: fullName.trim() || undefined,
          phone: phone.trim() || undefined,
          participant_category: category,
          organization: organization.trim() || undefined,
          college: category === 'student' ? organization.trim() : undefined,
          enrollment_no: enrollmentNo.trim() || undefined,
          branch: category.includes('student') ? branch.trim() || undefined : undefined,
          year_of_study: category.includes('student') ? yearOfStudy.trim() || undefined : undefined,
          payment_ref: isPaid ? paymentRef.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Registration failed.');
      router.push(`/portal/registrations/${data.registration_id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
      setBusy(false);
    }
  }

  if (loadingProfile) {
    return (
      <div className="p-6 text-center text-xs text-muted-foreground animate-pulse">
        Checking verified profile credentials…
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* ── AUTO-FILLED PROFILE CARD (For returning delegates) ── */}
      {isPrefilled ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Profile Credentials Auto-Filled</span>
            </div>
            <button
              type="button"
              onClick={() => setIsPrefilled(false)}
              className="text-xs text-[#C01E30] hover:underline font-semibold cursor-pointer"
            >
              Edit details
            </button>
          </div>

          <div className="text-xs text-foreground/90 space-y-1 bg-background/60 p-3 rounded-lg border border-border/40">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Attendee:</span>
              <span className="font-semibold">{fullName || 'Participant'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Contact:</span>
              <span className="font-medium tabular-nums">{phone || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Affiliation:</span>
              <span className="font-medium truncate max-w-[200px]">{organization || 'Acropolis Group of Institutions'}</span>
            </div>
            {enrollmentNo && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Enrollment / ID:</span>
                <span className="font-medium text-[11px] tabular-nums">{enrollmentNo}</span>
              </div>
            )}
            {(branch || yearOfStudy) && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Branch / Year:</span>
                <span className="font-medium text-[11px]">
                  {[branch, yearOfStudy].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Category:</span>
              <span className="capitalize font-semibold text-[#C01E30]">{category.replace('_', ' ')}</span>
            </div>
          </div>

          <p className="text-xs text-muted-foreground leading-normal">
            Auto-filled from your profile. Click confirm to instantly claim your pass without retyping.
          </p>
        </div>
      ) : (
        /* ── COMPLETE PROFILE / 1ST TIME INPUTS ── */
        <div className="space-y-3.5">
          {isFirstTime && (
            <div className="rounded-xl border border-[#C01E30]/20 bg-[#C01E30]/5 p-3 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[#C01E30] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-foreground">First-Time Attendee Setup</span>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Fill in your details once. We will automatically save them to your profile so all future summit registrations are 1-click instant!
                </p>
              </div>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Full Name <span className="text-[#C01E30]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Rohan Sharma"
              className="w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-background text-foreground text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all"
            />
          </div>

          {/* Phone Number */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Contact / WhatsApp Number <span className="text-[#C01E30]">*</span>
            </label>
            <input
              type="tel"
              required
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-background text-foreground text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all tabular-nums"
            />
            <span className="block text-[11px] text-muted-foreground mt-1">
              Used for emergency summit updates &amp; digital entry ticket dispatch.
            </span>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Participant Category <span className="text-[#C01E30]">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-background text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all cursor-pointer"
            >
              <option value="student">College / University Student</option>
              <option value="student_school">School Student (Young Innovator)</option>
              <option value="founder">Startup Founder / Entrepreneur</option>
              <option value="startup_rep">Startup Core Team / Representative</option>
              <option value="other">Academician / Industry Professional</option>
            </select>
          </div>

          {/* Organization / College / School */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              {category.includes('student')
                ? 'College / University / School Name'
                : 'Company / Startup / Institution'}{' '}
              <span className="text-[#C01E30]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder={
                category.includes('student')
                  ? 'e.g. Acropolis Group of Institutions, Indore'
                  : 'e.g. Venture Name / Company'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-background text-foreground text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all"
            />
          </div>

          {/* Enrollment Number / Branch / Year */}
          {category.includes('student') && (
            <>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">
                  Enrollment Number / Student ID <span className="text-muted-foreground/60 lowercase font-normal">(optional for non-Acropolis)</span>
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={enrollmentNo}
                  onChange={(e) => setEnrollmentNo(e.target.value)}
                  placeholder="e.g. 0827CS221045 or Roll ID"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-background text-foreground text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all"
                />
                <span className="block text-[11px] text-muted-foreground mt-1">
                  Acropolis students: providing your 0827 enrollment no. auto-verifies your branch &amp; batch.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">
                    Branch <span className="text-[#C01E30]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    list="reg-branch-options"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="e.g. CSE, IT"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-background text-foreground text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all"
                  />
                  <datalist id="reg-branch-options">
                    <option value="CSE" />
                    <option value="IT" />
                    <option value="AIML" />
                    <option value="DS" />
                    <option value="CSIT" />
                    <option value="CY" />
                    <option value="ECE" />
                    <option value="ME" />
                    <option value="CE" />
                    <option value="MBA" />
                    <option value="BBA" />
                    <option value="B.Com" />
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">
                    Year <span className="text-[#C01E30]">*</span>
                  </label>
                  <select
                    required
                    value={yearOfStudy}
                    onChange={(e) => setYearOfStudy(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-background text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all cursor-pointer"
                  >
                    <option value="">Select year</option>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="5th Year">5th Year</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {!isFirstTime && (
            <button
              type="button"
              onClick={() => setIsPrefilled(true)}
              className="text-xs text-muted-foreground hover:text-foreground underline pt-1 block"
            >
              ← Cancel editing &amp; use saved profile
            </button>
          )}
        </div>
      )}

      {/* Paid Pass Section */}
      {isPaid && (
        <div className="rounded-xl border border-[#C01E30]/20 bg-[#C01E30]/5 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#C01E30]/10 pb-2">
            <span className="text-xs font-semibold text-foreground">Pass Fee</span>
            <span className="text-base font-bold text-[#C01E30] tabular-nums">₹{feeAmount}</span>
          </div>

          {upiId && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">UPI ID:</span>
              <span className="font-semibold text-foreground select-all bg-background px-2 py-0.5 rounded border border-border/40">{upiId}</span>
            </div>
          )}

          {upiQrUrl && (
            <div className="flex flex-col items-center justify-center p-2 bg-white rounded-lg shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={upiQrUrl} alt="UPI Payment QR" className="w-36 h-36 object-contain" />
              <span className="text-[11px] font-medium text-zinc-500 mt-1">Scan via GPay, PhonePe, Paytm</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">
              UPI Transaction ID / UTR Reference <span className="text-[#C01E30]">*</span>
            </label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={100}
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              placeholder="12-digit UTR or transaction ID"
              className="w-full px-3.5 py-2 rounded-lg border border-border/60 bg-background text-foreground text-xs tabular-nums placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-[#C01E30]/40 transition-all"
            />
          </div>
        </div>
      )}

      {error && (
        <div role="status" aria-live="polite" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500 font-medium">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white bg-[#C01E30] hover:bg-[#a81828] active:scale-[0.99] disabled:opacity-60 transition-all shadow-md shadow-[#C01E30]/20 flex items-center justify-center gap-2 cursor-pointer"
      >
        {busy ? (
          <>
            <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            Reserving Pass…
          </>
        ) : isPaid ? (
          'Submit Registration & Verify Payment'
        ) : (
          'Confirm Free Registration →'
        )}
      </button>

      {/* Helpful note about single entry persistence */}
      <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground pt-1">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Details saved to your profile for automatic 1-click future registrations</span>
      </div>
    </form>
  );
}
