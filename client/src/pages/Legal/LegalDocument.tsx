interface LegalSection {
  title: string;
  paragraphs: string[];
}

interface LegalDocumentProps {
  eyebrow: string;
  title: string;
  intro: string;
  updatedAt: string;
  sections: LegalSection[];
  footnote?: string;
}

const LegalDocument = ({
  eyebrow,
  title,
  intro,
  updatedAt,
  sections,
  footnote,
}: LegalDocumentProps) => (
  <article className="sheet px-5 py-7 md:px-9 md:py-9">
    <p className="eyebrow">{eyebrow}</p>
    <h1 className="font-display mt-2 text-[26px] font-semibold leading-tight md:text-[30px]">
      {title}
    </h1>
    <p className="mt-3 max-w-[64ch] text-[13px] leading-7 text-muted-foreground">
      {intro}
    </p>
    <p className="mt-3 text-[11px] text-muted-foreground">最后更新：{updatedAt}</p>

    <div className="mt-7">
      {sections.map((section) => (
        <section key={section.title} className="rule py-5 first:pt-0">
          <h2 className="text-[15px] font-semibold leading-6">{section.title}</h2>
          {section.paragraphs.map((paragraph) => (
            <p
              key={paragraph}
              className="mt-2 text-[13px] leading-7 text-foreground/90"
            >
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </div>

    {footnote ? (
      <p className="surface-inset mt-2 px-4 py-3 text-[12px] leading-6 text-muted-foreground">
        {footnote}
      </p>
    ) : null}
  </article>
);

export default LegalDocument;
