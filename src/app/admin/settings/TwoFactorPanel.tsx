import Image from 'next/image';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { authApi } from '@/lib/api';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';

type Status = { enabled: boolean; remainingCodes: number };
type Enrollment = { secret: string; qrCode: string };
const endpoint = '/admin/two-factor';

export default function TwoFactorPanel() {
  const [status, setStatus] = useState<Status>();
  const [enrollment, setEnrollment] = useState<Enrollment>();
  const [codes, setCodes] = useState<string[]>();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submission = useRef(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const fallback = '2단계 인증 상태를 확인하지 못했습니다.';
    authApi.get<Status>(endpoint).then(result => {
      ensureApiSuccess(result, fallback);
      if (typeof result.data?.enabled !== 'boolean') throw new Error(fallback);
      if (active) setStatus(result.data);
    }).catch(reason => { if (active) setError(getErrorMessage(reason, fallback)); });
    return () => { active = false; };
  }, [attempt]);

  async function cancel() {
    if (submission.current) return;
    setError('');
    if (enrollment) {
      submission.current = true;
      setBusy(true);
      const fallback = '등록을 취소하지 못했습니다. 다시 시도해 주세요.';
      try {
        ensureApiSuccess(await authApi.post(endpoint, { action: 'cancel' }), fallback);
      } catch (reason) {
        setError(getErrorMessage(reason, fallback));
        return;
      } finally {
        submission.current = false;
        setBusy(false);
      }
    }
    setEditing(false);
    setEnrollment(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submission.current || !status) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = fields.get('password');
    const otp = String(fields.get('otp') ?? '').trim();
    const action = status.enabled ? 'disable' : enrollment ? 'enable' : 'setup';
    const fallback = '2단계 인증 설정을 변경하지 못했습니다.';
    submission.current = true;
    setError('');
    setBusy(true);
    try {
      if (action === 'setup') {
        const result = ensureApiSuccess(await authApi.post<Enrollment>(endpoint, { action, password }), fallback);
        if (!result.data?.secret || !result.data.qrCode.startsWith('data:image/png;base64,')) throw new Error(fallback);
        setEnrollment(result.data);
      } else {
        const result = ensureApiSuccess(await authApi.post<{ enabled: boolean; codes?: string[] }>(
          endpoint, { action, password, otp }
        ), fallback);
        if (!result.data || result.data.enabled !== (action === 'enable')) throw new Error(fallback);
        form.reset();
        setEnrollment(undefined);
        setEditing(false);
        setCodes(result.data.codes);
        setStatus({ enabled: result.data.enabled, remainingCodes: result.data.codes?.length ?? 0 });
      }
    } catch (reason) {
      setError(getErrorMessage(reason, fallback));
    } finally {
      submission.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-700" aria-labelledby="two-factor-title">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="two-factor-title" className="text-lg font-semibold">내 계정의 2단계 인증</h2>
        {status && <span className="tag" role="status">{status.enabled ? '사용 중' : '사용 안 함'}</span>}
      </div>
      {!status && !error && <p className="muted-text mt-3 text-sm" role="status">등록 상태를 확인하고 있습니다.</p>}
      {error && <p className="mt-3 text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>}
      {!status && error && <button type="button" className="action-secondary mt-3" onClick={() => {
        setError('');
        setAttempt(value => value + 1);
      }}>다시 확인</button>}
      {status && !editing && !codes && <>
        <p className="muted-text mt-2 text-sm leading-6">{status.enabled
          ? `로그인할 때 인증 앱 코드가 필요합니다. 남은 복구 코드는 ${status.remainingCodes}개입니다.`
          : '비밀번호를 입력한 다음 인증 앱에서 6자리 코드를 확인합니다. 등록을 마치기 전까지는 지금처럼 로그인할 수 있습니다.'}</p>
        <button type="button" className="action-secondary mt-4" onClick={() => setEditing(true)}>
          {status.enabled ? '2단계 인증 해제하기' : '인증 앱 등록하기'}
        </button>
      </>}
      {codes && <div className="mt-4 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-800">
        <h3 className="font-semibold" role="status">등록이 끝났습니다. 복구 코드를 따로 보관하세요.</h3>
        <p className="muted-text mt-2 text-sm leading-6">이 화면에서만 확인할 수 있습니다. 휴대전화를 분실한 경우 각 코드를 한 번씩 사용할 수 있습니다.</p>
        <ul className="my-4 grid gap-2 font-mono text-sm lg:grid-cols-2">
          {codes.map(code => <li className="break-all select-all" key={code}>{code}</li>)}
        </ul>
        <button className="action-secondary" type="button" onClick={() => setCodes(undefined)}>복구 코드를 보관했습니다</button>
      </div>}
      {status && editing && <form method="post" onSubmit={submit} className="mt-5 max-w-xl space-y-4" aria-busy={busy}>
        <p className="muted-text text-sm leading-6">{status.enabled
          ? '해제하면 비밀번호로만 로그인합니다. 기존 복구 코드는 폐기됩니다.'
          : '호환되는 인증 앱을 준비해 주세요. 등록을 마치면 다른 기기에서는 로그아웃됩니다.'}</p>
        <label className="block text-sm font-medium">현재 비밀번호
          <input type="password" className="field-input mt-2" name="password" autoComplete="current-password" required readOnly={busy} />
        </label>
        {enrollment && <div>
          <p className="text-sm leading-6">10분 안에 인증 앱으로 이 QR 코드를 스캔하고 앱에 표시되는 코드를 입력해 주세요.</p>
          <Image src={enrollment.qrCode} alt="인증 앱 등록용 QR 코드" width={224} height={224} unoptimized className="my-3 rounded-lg" />
          <details className="text-sm"><summary className="cursor-pointer">QR 코드 대신 등록 키 보기</summary>
            <code className="mt-2 block break-all select-all">{enrollment.secret}</code>
          </details>
        </div>}
        {(status.enabled || enrollment) && <label className="block text-sm font-medium">
          {status.enabled ? '인증 앱 코드 또는 복구 코드' : '인증 앱의 6자리 코드'}
          <input name="otp" autoComplete="one-time-code" maxLength={status.enabled ? 48 : 6} spellCheck={false}
            inputMode={status.enabled ? 'text' : 'numeric'} className="field-input mt-2" required readOnly={busy} />
        </label>}
        <p className="muted-text text-xs">등록 또는 해제와 동시에 다른 기기의 로그인 세션이 종료됩니다.</p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="action-primary" disabled={busy}>
            {busy ? '확인 중…' : status.enabled ? '2단계 인증 해제' : enrollment ? '코드 확인 후 등록' : 'QR 코드 받기'}
          </button>
          <button type="button" className="action-secondary" disabled={busy} onClick={cancel}>취소</button>
        </div>
      </form>}
    </section>
  );
}
