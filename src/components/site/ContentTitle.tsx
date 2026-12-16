export default function ContentTitle({ children: title }: { children: string }) {
  if (!title.includes('·')) return title;

  return title.split(/([^\s·]+(?:\s*·\s*[^\s·]+)+)/).map((part, index) =>
    index % 2 ? <span key={index} className="inline-block max-w-full">{part}</span> : part
  );
}
