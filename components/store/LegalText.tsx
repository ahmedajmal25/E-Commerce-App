/** Paragraphs separated by blank lines; headings start with "## ". */
const LegalText = ({ text }: { text: string }) => (
  <div className="max-w-prose space-y-4">
    {text.split(/\n\s*\n/).map((block, i) => {
      const [first, ...rest] = block.split("\n");
      if (!first.startsWith("## ")) return <p key={i} className="break-words whitespace-pre-line">{block}</p>;
      return (
        <section key={i} className="space-y-2">
          <h2 className="pt-2 text-xl font-semibold">{first.slice(3)}</h2>
          {rest.length > 0 && <p className="break-words whitespace-pre-line">{rest.join("\n")}</p>}
        </section>
      );
    })}
  </div>
);

export default LegalText;
