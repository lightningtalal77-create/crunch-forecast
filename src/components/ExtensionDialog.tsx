import { useMemo, useState } from "react";
import { findExtension, type EngineInput } from "../engine/forecast";
import { extensionDraft } from "../engine/outputs";
import type { Storm } from "../engine/types";
import { formatDay } from "../lib/dates";
import { Dialog } from "./Dialog";

export function ExtensionDialog({
  storm, input, onGranted, onClose,
}: {
  storm: Storm;
  input: EngineInput;
  onGranted: (taskId: string, newDue: string) => void;
  onClose: () => void;
}) {
  const ext = useMemo(() => findExtension(input, storm.taskIds), [input, storm]);
  const target = input.tasks.find((t) => t.id === ext?.taskId);
  const draft = useMemo(
    () => (ext && target ? extensionDraft(storm, input.tasks, target, ext.newDue, "") : null),
    [ext, target, storm, input],
  );
  const [body, setBody] = useState(draft?.body ?? "");
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  if (!ext || !target || !draft) {
    return (
      <Dialog title="Extension request" onClose={onClose}>
        <p>Nothing in this storm can be moved. Try lowering an estimate, or talk to your teacher about what matters most.</p>
      </Dialog>
    );
  }
  const days = `${ext.days} ${ext.days === 1 ? "day" : "days"}`;
  return (
    <Dialog title="Ask for a little more time" onClose={onClose}>
      <div className="form">
        <p>
          {ext.leftover === 0
            ? <>Moving <b>{target.title}</b> by {days}, to {formatDay(ext.newDue)}, is enough to clear {storm.name}. That's the smallest change that works.</>
            : <>Moving <b>{target.title}</b> by {days}, to {formatDay(ext.newDue)}, helps the most. About {ext.leftover} hours would still be left over.</>}
        </p>
        <label>Your message<textarea rows={14} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <p className="small">Fill in the names in brackets and change anything that isn't true for you. You send it yourself.</p>
        <div className="dialog-actions">
          <button
            className="btn btn-ink"
            onClick={() =>
              navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${body}`).then(() => setCopied("yes"), () => setCopied("no"))
            }
          >
            {copied === "yes" ? "Copied" : "Copy message"}
          </button>
          <a className="btn" href={`mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(body)}`}>Open in email</a>
          <button className="btn btn-quiet" onClick={() => onGranted(target.id, ext.newDue)}>They said yes</button>
        </div>
        {copied === "no" && <p className="error" role="alert">Your browser blocked copying. Select the text and copy it by hand.</p>}
      </div>
    </Dialog>
  );
}
