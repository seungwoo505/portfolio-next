type Props = {
  page: number;
  totalPages: number;
  setPage: (page: number) => void;
};

export default function AdminPagination({ page, totalPages, setPage }: Props) {
  if (totalPages <= 1) return null;
  const style = 'rounded-lg border px-3 py-2 disabled:opacity-40';
  return (
    <nav aria-label="페이지 이동" className="flex items-center justify-center gap-3 p-3 text-sm">
      <button type="button" className={style} disabled={page <= 1} onClick={() => setPage(page - 1)}>이전</button>
      <span aria-live="polite">{page} / {totalPages}</span>
      <button type="button" className={style} disabled={page >= totalPages} onClick={() => setPage(page + 1)}>다음</button>
    </nav>
  );
}
