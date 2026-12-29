import { useEffect, useState, type FormEvent } from 'react';
import { authApi } from '@/lib/api';
import { SITE_URL } from '@/lib/site-config';
import { managedImage } from '@/lib/media';
import { FILE_UPLOAD } from '@/utils/constants';
import { ensureApiSuccess } from '@/utils/api-response';
import toast from 'react-hot-toast';

export type UploadImage = (file: File, progress?: (percent: number) => void) => Promise<string>;
export type UploadPolicy = { formats: string[]; maxBytes: number };
const fallbackPolicy = {
  formats: FILE_UPLOAD.ALLOWED_TYPES.map(type => type.slice('image/'.length)),
  maxBytes: FILE_UPLOAD.MAX_SIZE,
};
let pendingPolicy: Promise<UploadPolicy> | undefined;

export function getUploadPolicy() {
  pendingPolicy ??= authApi.get<UploadPolicy>('/admin/upload/policy').then(response => {
    const policy = response.data;
    if (!response.success || !policy || !Number.isSafeInteger(policy.maxBytes) || policy.maxBytes <= 0 ||
      !Array.isArray(policy.formats) || !policy.formats.every(format => fallbackPolicy.formats.includes(format))) {
      throw new Error('이미지 업로드 설정을 불러올 수 없습니다.');
    }
    return policy;
  }).finally(() => { pendingPolicy = undefined; });
  return pendingPolicy;
}

export function useUploadPolicy() {
  const [policy, setPolicy] = useState<UploadPolicy>();
  useEffect(() => {
    let active = true;
    const refresh = () => getUploadPolicy().then(data => { if (active) setPolicy(data); }).catch(() => {});
    refresh();
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, []);
  return policy;
}

export function formatNames(formats: string[]) {
  return formats.map(value => value === 'jpeg' ? 'JPG' : value === 'webp' ? 'WebP' : value.toUpperCase()).join(', ');
}

export function validateImage(file: File, policy: UploadPolicy = fallbackPolicy) {
  if (file.size > policy.maxBytes) throw new Error('파일 크기는 ' + policy.maxBytes / 1024 / 1024 + 'MiB 이하여야 합니다.');
  const format = file.type.toLowerCase().replace('image/jpg', 'image/jpeg');
  const ext = file.name.toLowerCase().split('.').pop()?.replace(/^jpg$/, 'jpeg');
  if (!file.size || !policy.formats.some(value => format === 'image/' + value) ||
      (file.name.includes('.') && format !== 'image/' + ext)) {
    throw new Error('파일 형식과 확장자를 확인해 주세요. ' + formatNames(policy.formats) + '만 지원합니다.');
  }
}

export function imageFiles(transfer: DataTransfer) {
  return Array.from(transfer.files).filter(file => file.type.startsWith('image/'));
}

export const uploadAdminImage: UploadImage = async (file, progress) => {
  validateImage(file, await getUploadPolicy());
  const ext = file.type.split('/')[1];
  const named = file.name.includes('.') ? file : new File([file], 'image.' + ext, { type: file.type });
  const response = await authApi.uploadImage(named, progress);
  const saved = ensureApiSuccess(response, '이미지 업로드에 실패했습니다.');
  if (!saved.data?.url) throw new Error('이미지 주소가 없습니다.');
  return saved.data.url;
};

// 같은 목록의 데스크톱·모바일 마크업이 동시에 요청할 때만 공유한다.
const pendingPreviews = new Map<string, Promise<string>>();

export async function adminImageUrl(url: string) {
  const asset = managedImage(url);
  if (!asset) {
    if (/^(?:https?:)?\/\//i.test(url) && !url.startsWith(SITE_URL + '/')) {
      const notice = '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="64"><rect width="100%" height="100%" fill="#f1f5f9"/><text x="50%" y="38" text-anchor="middle" fill="#334155" font-size="14">저장할 때 외부 이미지를 가져옵니다</text></svg>';
      return 'data:image/svg+xml,' + encodeURIComponent(notice);
    }
    return url;
  }
  const pending = pendingPreviews.get(asset.file);
  if (pending) return pending;
  const job = authApi.get<{ preview: string }>('/admin/upload/image/' + asset.file + '/preview')
    .then(response => ensureApiSuccess(response, '미리보기를 불러오지 못했습니다.').data?.preview || '')
    .finally(() => pendingPreviews.delete(asset.file));
  pendingPreviews.set(asset.file, job);
  return job;
}

export function uploadsReady(form: HTMLFormElement | null) {
  const pending = form?.querySelector<HTMLElement>('[data-upload-pending]');
  if (!pending) return true;
  pending.scrollIntoView({ block: 'center' });
  toast.error('이미지 업로드를 완료하거나 실패한 항목을 제거해 주세요.');
  return false;
}

export function guardUploads(event: FormEvent<HTMLFormElement>) {
  if (uploadsReady(event.currentTarget)) return;
  event.preventDefault();
  event.stopPropagation();
}
