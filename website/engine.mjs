export const variants = [
  "plain",
  "repeat",
  "blank-separated",
  "double-boundary",
  "invalid-after-word",
];
export const names = {
  plain: "Ordinary path",
  repeat: "Repeated tokens",
  "blank-separated": "Inserted blanks",
  "double-boundary": "Extra boundary",
  "invalid-after-word": "Invalid suffix",
};
export function entries(data, query = "") {
  const q = query.trim().toLowerCase();
  return data.traces.filter(
    (t) =>
      t.variant === "plain" &&
      `${t.word} ${t.phones.join(" ")}`.toLowerCase().includes(q),
  );
}
export function traceFor(data, row, variant) {
  const t = data.traces.find((t) => t.row === row && t.variant === variant);
  if (!t) throw Error("Saved trace missing");
  return t;
}
export function decision(frame, sink) {
  if (frame.emitted < 0) return "Inactive reset";
  if (frame.emitted === 0) return "Blank: hold prefix";
  if (frame.emitted === frame.last) return "Repeat: hold prefix";
  if (frame.next_state === sink) return "Invalid transition";
  if (frame.next_state === 0) return "Word boundary: reset";
  return "Advance prefix";
}
export function label(data, token) {
  return token < 0 ? "reset" : data.vocab[token];
}
export function prefixAt(data, trace, index) {
  let path = [];
  for (const f of trace.frames.slice(0, index)) {
    if (f.next_state === 0) path = [];
    else if (f.next_state === data.summary.prefix_states_without_sink)
      path = ["invalid"];
    else if (f.emitted > 0 && f.emitted !== f.last)
      path.push(label(data, f.emitted));
  }
  return path.join(" ") || "root";
}
export function csv(data, trace) {
  return (
    "frame,state,previous_token,emitted_token,next_state,allowed,decision\n" +
    trace.frames
      .map(
        (f, i) =>
          `${i + 1},${f.state},${label(data, f.last)},${label(data, f.emitted)},${f.next_state},${f.allowed},${decision(f, data.summary.prefix_states_without_sink)}`,
      )
      .join("\n") +
    "\n"
  );
}
export function review(data, trace, index, note) {
  if (index < 0 || index >= trace.frames.length)
    throw Error("Saved frame missing");
  return {
    study: "Word Circuit",
    dictionary_row: trace.row,
    word: trace.word,
    variant: trace.variant,
    selected_frame: index + 1,
    selected_saved_frame: trace.frames[index],
    saved_trace: trace,
    note,
    scope: data.summary.scope,
  };
}
