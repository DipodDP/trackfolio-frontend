import type { PaperPost } from "@/v2/lib/api";
import { day, share } from "@/v2/lib/words";
import { Icon } from "./bits";

/** What the channel wrote about one paper, the latest post first and open. */
export function Posts({ posts }: { posts?: PaperPost[] }) {
  if (!posts?.length) return null;
  return (
    <section>
      <h3 className="mb-1 text-sm text-text-secondary">Что писал канал</h3>
      <div className="divide-y divide-border rounded-xl border border-border bg-background">
        {posts.map((p, i) => (
          <details key={p.id} open={!i} className="px-4 py-3">
            <summary className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="num block text-sm text-text-secondary">{day(p.date, true)}{p.weight !== null && ` · ${p.weight ? `доля ${share(p.weight)}` : "закрыли"}`}</span>
                <b className="block leading-snug">{p.about}</b>
              </span>
              <Icon name="expand_more" className="turn text-text-secondary" />
            </summary>
            <p className="mt-2 whitespace-pre-line break-words text-sm">{p.text}</p>
            {p.link && <a href={p.link} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-coral hover:underline"><Icon name="open_in_new" className="!text-lg" />Открыть в Telegram</a>}
          </details>
        ))}
      </div>
    </section>
  );
}
