import Link from "next/link";

export type LegalSection = { h: string; p: (string | string[])[] };

/** A plain text page for Terms and Privacy. */
export default function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <main className="bg-surface px-6 pt-12 pb-20 flex justify-center">
      <article className="w-full max-w-2xl text-on-surface">
        <h1 className="text-3xl font-headline font-extrabold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-on-surface-variant">Last updated {updated}</p>
        <p className="mt-6 leading-relaxed text-on-surface-variant">{intro}</p>
        {sections.map((s, i) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-lg font-bold">{i + 1}. {s.h}</h2>
            {s.p.map((x, j) =>
              Array.isArray(x) ? (
                <ul key={j} className="mt-3 list-disc pl-5 space-y-1.5 leading-relaxed text-on-surface-variant">
                  {x.map((li) => <li key={li}>{li}</li>)}
                </ul>
              ) : (
                <p key={j} className="mt-3 leading-relaxed text-on-surface-variant">{x}</p>
              ),
            )}
          </section>
        ))}
        <section className="mt-10 rounded-2xl bg-surface-container px-5 py-4">
          <p className="font-bold">Questions?</p>
          <p className="mt-1 text-sm text-on-surface-variant">
            {email ? <>Email us at <a className="text-primary underline" href={`mailto:${email}`}>{email}</a>.</> : "Contact the Legal Mouse team through the app or our social pages."}{" "}
            See also our <Link className="text-primary underline" href={title.startsWith("Terms") ? "/privacy" : "/terms"}>{title.startsWith("Terms") ? "Privacy Policy" : "Terms of Use"}</Link>.
          </p>
        </section>
      </article>
    </main>
  );
}
