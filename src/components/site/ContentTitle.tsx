export default function ContentTitle({ children: title, projectDetail = false }: { children: string; projectDetail?: boolean }) {
  if (!title.includes('·')) return title;

  const parts = projectDetail && /^(.+?)(\s+·\s+)(.+)$/.exec(title);
  if (parts) return <>
    <span className="inline-block max-w-full [overflow-wrap:anywhere]">{parts[1]}</span>
    <span className="max-sm:sr-only">{parts[2]}</span>
    <span className="max-sm:mt-2 max-sm:block max-sm:text-[1.3125rem] max-sm:font-semibold max-sm:leading-snug max-sm:tracking-tight">
      <ContentTitle>{parts[3]}</ContentTitle>
    </span>
  </>;

  return title.split(/([^\s·]+(?:\s*·\s*[^\s·]+)+)/).map((part, index) =>
    index % 2 ? <span key={index} className="inline-block max-w-full">{part}</span> : part
  );
}
