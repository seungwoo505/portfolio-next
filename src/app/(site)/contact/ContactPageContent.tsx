"use client";
import { contactDefaults, pageCopy, type PageCopy } from '@/lib/site-content';
import AppToaster from '@/components/AppToaster';
import { useState, useEffect, useRef } from "react";
import Link from 'next/link';
import { contactDescription, contactNoticeText, publicText, settingEnabled } from '@/lib/public-settings';
import { api, contactApi } from "@/lib/public-api";
import { ApiRequestError, getApiResponseMessage } from "@/lib/api-client";
import { ContactMessage, SiteSettings } from "@/types";
import ScrollProgress from "@/components/ScrollProgress";
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import './contact-feedback.css';

export type ContactAvailability = { enabled: boolean; emailCopy?: boolean };
type ContactStatus = 'checking' | 'enabled' | 'disabled' | 'unavailable';
type ContactField = 'name' | 'email' | 'subject' | 'message';
type ContactControl = HTMLInputElement | HTMLTextAreaElement;
type FieldErrors = Partial<Record<ContactField, string>>;

const requiredFieldMessages = {
  name: 'contactMissingName', email: 'contactMissingEmail', message: 'contactMissingMessage',
} as const;

const fieldLimits = { name: 120, email: 255, subject: 255, message: 5000 };
const contactFields = Object.keys(fieldLimits) as ContactField[];
const isContactField = (id: string): id is ContactField => Object.hasOwn(fieldLimits, id);
const contactEmailPattern = /^(?=.{1,64}@)[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

function normalizeContactField(field: ContactField, value: string) {
  const trimmed = value.trim();
  return field === 'email' ? trimmed.toLowerCase() : trimmed;
}

function getFieldError(copy: PageCopy, field: ContactField, value: string, validity?: ValidityState) {
  const normalized = normalizeContactField(field, value);
  if (!normalized || validity?.valueMissing) return field === 'subject' ? undefined : copy[requiredFieldMessages[field]];
  if (normalized.length > fieldLimits[field]) return copy.contactLength.replace('{{limit}}', String(fieldLimits[field]));
  if (field === 'email' && (validity?.typeMismatch || !contactEmailPattern.test(normalized))) {
    return copy.contactInvalidEmail;
  }
}

/**
 * @component ContactPage
 * @description SEO 메타데이터와 동적 설정, 문의 폼을 포함한 연락처 페이지입니다.
 * @returns {JSX.Element} 인터랙티브한 연락처 페이지 컴포넌트.
 */
export default function ContactPageContent({ initialSettings, initialStatus }: {
  initialSettings?: Partial<SiteSettings>;
  initialStatus?: ContactAvailability;
} = {}) {
  const [formData, setFormData] = useState<ContactMessage>({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [submitState, setSubmitState] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [announcement, setAnnouncement] = useState('');
  const editedFields = useRef(new Set<ContactField>());
  const validatedFields = useRef(new Set<ContactField>());
  const announcedErrors = useRef<FieldErrors>({});
  const announcedField = useRef<ContactField>(undefined);
  const announcementTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingFocus = useRef<ContactControl | null>(null);
  const submitting = useRef(false);
  const draftRevision = useRef(0);
  const isSubmitting = submitState === 'pending';
  const [settings, setSettings] = useState<Partial<SiteSettings>>(initialSettings ?? {});
  const copy = pageCopy(settings);
  const successNotice = contactNoticeText(settings.contact_form_success_message).trim()
    || (settings.page_content?.contactSuccessFallback ? copy.contactSuccessFallback : '');
  const errorNotice = contactNoticeText(settings.contact_form_error_message).trim();
  const [contactStatus, setContactStatus] = useState<ContactStatus>(
    initialStatus ? (initialStatus.enabled ? 'enabled' : 'disabled') : 'checking'
  );
  const [emailCopy, setEmailCopy] = useState(initialStatus?.enabled === true && initialStatus.emailCopy === true);
  const [statusAttempt, setStatusAttempt] = useState(0);
  const canRetryStatus = contactStatus === 'unavailable'
    || (contactStatus === 'disabled' && submitState === 'error');

  useEffect(() => {
    let active = true;
    const settingsRequest = initialSettings && statusAttempt === 0 ? Promise.resolve(initialSettings) : api.get<SiteSettings>('/settings')
      .then(response => {
        const data = response.success ? response.data : undefined;
        if (active && data) setSettings(data);
        return data;
      })
      .catch(() => undefined);

    const fetchContactStatus = async () => {
      const response = await api.get<ContactAvailability>('/public/contact/status')
        .catch(() => undefined);
      const enabled = response?.success ? response.data?.enabled : undefined;
      if (active) setEmailCopy(enabled === true && response?.data?.emailCopy === true);
      if (typeof enabled === 'boolean') {
        if (active) setContactStatus(enabled ? 'enabled' : 'disabled');
        return;
      }
      const fallback = await settingsRequest;
      if (active) {
        const fallbackEnabled = fallback?.enable_contact_form ?? fallback?.contact_enabled;
        setContactStatus(settingEnabled(fallbackEnabled) ? 'unavailable' : 'disabled');
      }
    };

    if (!initialStatus || statusAttempt > 0) void fetchContactStatus();
    return () => {
      active = false;
    };
  }, [initialSettings, initialStatus, statusAttempt]);

  useEffect(() => () => clearTimeout(announcementTimer.current), []);

  useEffect(() => {
    pendingFocus.current?.focus();
    pendingFocus.current = null;
  }, [fieldErrors]);

  const clearAnnouncement = () => {
    clearTimeout(announcementTimer.current);
    announcedField.current = undefined;
    setAnnouncement('');
  };

  const updateFieldError = (field: ContactField, error: string | undefined) => {
    setFieldErrors(previous => previous[field] === error ? previous : { ...previous, [field]: error });
  };

  const handleFieldBlur = ({ currentTarget: control }: React.FocusEvent<ContactControl>) => {
    const field = control.id;
    if (!isContactField(field) || !editedFields.current.has(field)) return;
    if ((control.validity.valueMissing || control.validity.typeMismatch)
      && typeof CSS !== 'undefined' && CSS.supports('selector(:user-invalid)') && !control.matches(':user-invalid')) return;

    const error = getFieldError(copy, field, control.value, control.validity);
    updateFieldError(field, error);
    if (!error) return;
    validatedFields.current.add(field);
    if (announcedErrors.current[field] === error) return;

    clearAnnouncement();
    announcedField.current = field;
    announcementTimer.current = setTimeout(() => {
      announcedErrors.current[field] = error;
      setAnnouncement(error);
    }, 500);
  };

  const handleInvalidField = ({ currentTarget: control }: React.InvalidEvent<ContactControl>) => {
    const field = control.id;
    if (!isContactField(field)) return;

    // Keep the browser's failed-submit focus and avoid a simultaneous live announcement.
    clearAnnouncement();
    const error = getFieldError(copy, field, control.value, control.validity);
    validatedFields.current.add(field);
    announcedErrors.current[field] = error;
    updateFieldError(field, error);
  };

  const handleSubmitMouseDown = (event: React.MouseEvent<HTMLButtonElement>) => {
    const control = document.activeElement;
    if (event.button !== 0 || !(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) return;

    const field = control.id;
    if (control.form === event.currentTarget.form && isContactField(field)
      && editedFields.current.has(field) && !fieldErrors[field] && getFieldError(copy, field, control.value, control.validity)) {
      // Inserting an error on blur can shift the submit button before mouseup.
      event.preventDefault();
    }
  };

  const retryContactStatus = () => {
    setContactStatus('checking');
    setStatusAttempt(attempt => attempt + 1);
  };

  const showSubmitError = (message: string) => {
    setSubmitState('error');
    setSubmitError(message);
    toast.error(message, { ariaProps: { role: 'status', 'aria-live': 'off' } });
  };

  /**
   * @function handleSubmit
   * @description 연락처 폼 데이터를 백엔드 API로 전송하고 사용자에게 피드백을 제공합니다.
   * @param {React.FormEvent<HTMLFormElement>} e 폼 제출 이벤트.
   * @returns {Promise<void>} 전송 작업이 완료되면 해결됩니다.
   */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting.current || contactStatus !== 'enabled') return;

    const submission = {
      name: formData.name.trim(),
      email: normalizeContactField('email', formData.email),
      subject: formData.subject?.trim() ?? '',
      message: formData.message.trim(),
    };
    const errors: FieldErrors = {};
    let firstInvalidField: ContactField | undefined;
    for (const field of contactFields) {
      const error = getFieldError(copy, field, submission[field]);
      if (!error) continue;
      errors[field] = error;
      firstInvalidField ??= field;
      validatedFields.current.add(field);
    }
    if (firstInvalidField) {
      // Recheck the draft in case input handlers have not set the native constraints.
      clearAnnouncement();
      announcedErrors.current = errors;
      pendingFocus.current = e.currentTarget.elements.namedItem(firstInvalidField) as ContactControl | null;
      setFieldErrors(errors);
      return;
    }

    const submittedRevision = draftRevision.current;
    submitting.current = true;
    setSubmitState('pending');
    setSubmitError('');
    try {
      const response = await contactApi.sendMessage(submission);
      if (response.success) {
        const hasNewDraft = draftRevision.current !== submittedRevision;
        setSubmitState(hasNewDraft ? 'idle' : 'success');
        toast.success(successNotice || response.message || copy.contactSuccessFallback);
        if (!hasNewDraft) {
          setFormData({ name: '', email: '', subject: '', message: '' });
          setFieldErrors({});
          editedFields.current.clear();
          validatedFields.current.clear();
          announcedErrors.current = {};
          clearAnnouncement();
        }
      } else {
        if (response.code === 'CONTACT_FORM_DISABLED') setContactStatus('disabled');
        const duplicate = response.code === 'CONTACT_DUPLICATE';
        const notice = duplicate && settings.page_content?.contactDuplicate ? copy.contactDuplicate : response.message;
        showSubmitError(notice || (duplicate ? copy.contactDuplicate : errorNotice || copy.contactFailure));
      }
    } catch (error) {
      if (error instanceof ApiRequestError) {
        const key = error.status === 409 ? 'contactDuplicate' : error.status === 429 ? 'contactRateLimit' : null;
        const fallback = key ? copy[key] : errorNotice || copy.contactFailure;
        showSubmitError(key && settings.page_content?.[key] ? copy[key] : getApiResponseMessage(error.response.data, fallback));
      } else {
        showSubmitError(errorNotice || copy.contactNetwork);
      }
    } finally {
      submitting.current = false;
    }
  };

  /**
   * @function handleChange
   * @description 입력 값이 바뀔 때 폼 상태를 갱신합니다.
   * @param {React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>} e 폼 필드의 변경 이벤트.
   * @returns {void}
   */
  const handleChange = ({ currentTarget: control }: React.ChangeEvent<ContactControl>) => {
    const { id, value, validity } = control;
    draftRevision.current += 1;
    if (!submitting.current) {
      setSubmitState('idle');
      setSubmitError('');
    }
    if (isContactField(id)) {
      editedFields.current.add(id);
      const error = getFieldError(copy, id, value, validity);
      // Let native submission focus handle the API constraints along with required and type=email.
      control.setCustomValidity(error ?? '');
      if (validatedFields.current.has(id)) {
        if (error !== fieldErrors[id]) {
          updateFieldError(id, error);
          delete announcedErrors.current[id];
          if (announcedField.current === id) clearAnnouncement();
        }
      }
    }
    setFormData(prev => ({
      ...prev,
      [id]: value
    }));
  };

  const validationProps = (field: ContactField) => ({
    required: field !== 'subject' || undefined,
    onBlur: handleFieldBlur,
    onInvalid: handleInvalidField,
    'aria-invalid': Boolean(fieldErrors[field]),
    'aria-describedby': [
      field === 'email' && emailCopy && 'email-copy-hint',
      fieldErrors[field] && `${field}-error`,
    ].filter(Boolean).join(' ') || undefined,
  });

  const renderFieldError = (field: ContactField) => fieldErrors[field] && (
    <p id={`${field}-error`} className="mt-2 text-sm text-red-700 dark:text-red-400">{fieldErrors[field]}</p>
  );

  const contactEmail = publicText(settings.contact_email);
  const nameHint = settings.contact_form_name_placeholder || contactDefaults.contact_form_name_placeholder;
  const emailHint = settings.contact_form_email_placeholder || contactDefaults.contact_form_email_placeholder;
  const emailBreak = emailHint.indexOf('@') + 1;
  const subjectHint = settings.contact_form_subject_placeholder || contactDefaults.contact_form_subject_placeholder;
  const phone = publicText(settings.contact_phone);
  const address = publicText(settings.contact_address);
  const hours = publicText(settings.business_hours);
  const contactAlternative = contactEmail ? (
    <a href={`mailto:${contactEmail}`} className="text-link underline break-all">{contactEmail}</a>
  ) : <Link href="/about" prefetch={false} className="text-link underline">{copy.contactAbout}</Link>;
  const submitErrorNotice = submitError && <p role="alert" className="whitespace-pre-line text-sm leading-6 text-red-700 dark:text-red-400">{submitError}</p>;

  return (
    <>
      <ScrollProgress />
      <AppToaster />
      <div className="site-container site-section">
        <header className="max-w-2xl">
          <p className="section-label">{copy.contactLabel}</p>
          <h1 className="page-heading mt-5">{copy.contactTitle}</h1>
          <p className="page-intro mt-6">{contactDescription(settings)}</p>
          {contactStatus === 'enabled' && contactEmail && <>
            <noscript><p className="mt-4 muted-text">{copy.contactAlternative}</p></noscript>
            <a href={`mailto:${contactEmail}`} className="text-link mt-3 inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-medium">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="3" /><path d="m3 6 9 7 9-7" />
              </svg>
              <span className="break-all underline underline-offset-4">{contactEmail}</span>
            </a>
          </>}
        </header>
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-14">
          {contactStatus !== 'enabled' ? (
            <section className="surface-card p-6 sm:p-8">
              <div role="status">
                {contactStatus === 'checking' && <p className="contact-status-pending muted-text">{copy.contactChecking}</p>}
                {contactStatus === 'unavailable' && <p className="muted-text">{copy.contactUnavailable}</p>}
                {contactStatus === 'disabled' && <>
                  <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{copy.contactDisabled}</h2>
                  <p className="mt-4 leading-7 muted-text">{copy.contactDisabledDescription}</p>
                </>}
              </div>
              {contactStatus === 'checking' ? <noscript>
                {contactEmail && <p className="muted-text">{copy.contactAlternative}</p>}
                <p className="mt-3">{contactAlternative}</p>
              </noscript> : <p className="mt-4">{contactAlternative}</p>}
              {submitErrorNotice && <div className="mt-4">{submitErrorNotice}</div>}
              {canRetryStatus && <Button type="button" color="teal" className="mt-4" onClick={retryContactStatus}>{copy.contactCheckAgain}</Button>}
            </section>
          ) : <section className="surface-card p-[min(1.5rem,5vw)] sm:p-8">
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{copy.contactForm}</h2>
            {!contactEmail && <noscript>
              <p className="mt-4 muted-text">{copy.contactAlternative}</p>
              <p className="mt-3">{contactAlternative}</p>
            </noscript>}
            <form className="contact-form mt-7 space-y-6" method="post" action="/contact" onSubmit={handleSubmit} aria-busy={isSubmitting}>
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="field-with-hint">
                  <label htmlFor="name" className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{copy.contactName} <span className="text-teal-700 dark:text-teal-400" aria-hidden="true">*</span></label>
                  <input type="text" id="name" name="name" autoComplete="name" value={formData.name} onChange={handleChange} className="field-input" placeholder={nameHint} {...validationProps('name')} />
                  <span className="field-hint" aria-hidden="true">{nameHint}</span>
                  {renderFieldError('name')}
                </div>
                <div className="field-with-hint">
                  <label htmlFor="email" className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{copy.contactEmail} <span className="text-teal-700 dark:text-teal-400" aria-hidden="true">*</span></label>
                  <input type="email" id="email" name="email" autoComplete="email" autoCorrect="off" autoCapitalize="none" spellCheck={false} value={formData.email} onChange={handleChange} className="field-input" placeholder={emailHint} {...validationProps('email')} />
                  <span className="field-hint" aria-hidden="true">{emailHint.slice(0, emailBreak)}<wbr />{emailHint.slice(emailBreak)}</span>
                  {renderFieldError('email')}
                </div>
              </div>
              {emailCopy && <p id="email-copy-hint" className="text-sm leading-6 muted-text">
                {copy.contactReceipt}
              </p>}
              <div className="field-with-hint">
                <label htmlFor="subject" className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{copy.contactSubject} <span className="ml-1 font-normal muted-text">{copy.contactOptional}</span></label>
                <input type="text" id="subject" name="subject" value={formData.subject} onChange={handleChange} className="field-input" placeholder={subjectHint} {...validationProps('subject')} />
                <span className="field-hint" aria-hidden="true">{subjectHint}</span>
                {renderFieldError('subject')}
              </div>
              <div>
                <label htmlFor="message" className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{copy.contactMessage} <span className="text-teal-700 dark:text-teal-400" aria-hidden="true">*</span></label>
                <textarea id="message" name="message" value={formData.message} onChange={handleChange} rows={7} className="field-input resize-y" placeholder={settings.contact_form_message_placeholder || contactDefaults.contact_form_message_placeholder} {...validationProps('message')} />
                {renderFieldError('message')}
              </div>
              {submitErrorNotice}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-6 dark:border-zinc-800"><p className="text-xs muted-text">{copy.contactRequired}</p><Button type="submit" color="teal" disabled={isSubmitting} className="contact-submit" data-submit-state={submitState} onMouseDown={handleSubmitMouseDown}>
                <span key={submitState} className="contact-submit-feedback">
                  {submitState === 'pending' && <span className="contact-submit-spinner" aria-hidden="true" />}
                  {submitState === 'success' && <svg data-submit-check viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                  {submitState === 'error' && <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.5" /><path d="M10 6v5m0 3v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>}
                  {submitState === 'pending' ? copy.contactPending : submitState === 'success' ? copy.contactSent : submitState === 'error' ? copy.contactRetry : settings.contact_form_submit_text?.trim() || contactDefaults.contact_form_submit_text}
                </span>
              </Button></div>
            </form>
            <p role="status" className="sr-only">{announcement}</p>
          </section>}
          <aside className="space-y-5 py-2">
            <div>
              <h2 className="text-base font-semibold">{copy.contactGuideTitle}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-7 muted-text">{copy.contactGuide}</p>
            </div>
            {phone && <div>
              <h3 className="text-sm font-semibold">{copy.contactPhone}</h3>
              <a className="text-link mt-1 min-h-10 underline" href={'tel:' + phone.replace(/[^+0-9]/g, '')}>{phone}</a>
            </div>}
            {address && <div>
              <h3 className="text-sm font-semibold">{copy.contactAddress}</h3>
              <p className="muted-text mt-1 text-sm leading-6">{address}</p>
            </div>}
            {hours && <div>
              <h3 className="text-sm font-semibold">{copy.contactHours}</h3>
              <p className="mt-1 text-sm leading-6 muted-text">{hours}</p>
            </div>}
          </aside>
        </div>
      </div>
    </>
  );
}
