import { EVIDENCE, type Evidence } from "../engine/evidence";

export function Why({ topic }: { topic: keyof typeof EVIDENCE }) {
  const e: Evidence = EVIDENCE[topic];
  return (
    <details className="why">
      <summary>{e.title ?? "Why this works"}</summary>
      <p>{e.claim}</p>
      {e.caveat && <p className="caveat">{e.caveat}</p>}
      <p>
        <a href={`https://doi.org/${e.doi}`} target="_blank" rel="noreferrer noopener">{e.source}</a>
      </p>
    </details>
  );
}
