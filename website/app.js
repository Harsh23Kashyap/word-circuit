import {
  variants,
  names,
  entries,
  traceFor,
  decision,
  label,
  prefixAt,
  csv,
  review,
} from "./engine.mjs";
const $ = (s) => document.querySelector(s);
let data,
  row,
  variant = "plain",
  frame = 0,
  page = 0,
  timer = null;
const pageSize = 8;
let currentTrace;
function text(s, v) {
  $(s).textContent = v;
}
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  text("#play", "Play saved path");
}
function noteKey() {
  return `word-circuit-note-${row}-${variant}`;
}
function restoreNote() {
  try {
    $("#note").value = localStorage.getItem(noteKey()) || "";
  } catch {
    $("#note").value = "";
  }
}
function select(r) {
  stop();
  row = r;
  frame = 0;
  restoreNote();
  renderEntries();
  render();
}
function renderEntries() {
  const all = entries(data, $("#search").value);
  page = Math.min(page, Math.max(0, Math.ceil(all.length / pageSize) - 1));
  const list = $("#choices");
  list.replaceChildren();
  for (const t of all.slice(page * pageSize, (page + 1) * pageSize)) {
    const b = document.createElement("button");
    b.setAttribute("aria-pressed", String(t.row === row));
    const strong = document.createElement("strong");
    strong.textContent = t.word;
    const small = document.createElement("small");
    small.textContent = t.phones.join(" ");
    b.append(strong, small);
    b.onclick = () => select(t.row);
    list.append(b);
  }
  text("#count", `${all.length} of 64 saved pronunciations`);
  text(
    "#page",
    all.length
      ? `${page + 1} / ${Math.ceil(all.length / pageSize)}`
      : "No matches",
  );
  $("#prev-page").disabled = page === 0;
  $("#next-page").disabled = (page + 1) * pageSize >= all.length;
  if (!all.length) {
    const p = document.createElement("p");
    p.textContent =
      "No saved pronunciation matches. Clear the search to restore the list.";
    list.append(p);
  }
}
function render() {
  currentTrace = traceFor(data, row, variant);
  frame = Math.min(frame, currentTrace.frames.length - 1);
  const t = currentTrace,
    f = t.frames[frame];
  text("#word", t.word);
  text(
    "#pronunciation",
    `${t.phones.join(" · ")} · source dictionary row ${t.row}`,
  );
  text(
    "#status",
    `Verified ${t.id}, frame ${frame + 1}. Saved native-equal component trace.`,
  );
  text("#position", `${frame + 1} of ${t.frames.length}`);
  $("#back").disabled = frame === 0;
  $("#next").disabled = frame === t.frames.length - 1;
  $("#variants").replaceChildren();
  for (const v of variants) {
    const b = document.createElement("button");
    b.textContent = names[v];
    b.setAttribute("aria-pressed", String(v === variant));
    b.onclick = () => {
      stop();
      variant = v;
      frame = 0;
      restoreNote();
      render();
    };
    $("#variants").append(b);
  }
  const rail = $("#rail");
  rail.replaceChildren();
  t.frames.forEach((f, i) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", `Frame ${i + 1}: ${label(data, f.emitted)}`);
    b.setAttribute("aria-pressed", String(i === frame));
    b.textContent = label(data, f.emitted);
    const n = document.createElement("small");
    n.textContent = String(i + 1);
    b.append(n);
    b.onclick = () => {
      stop();
      frame = i;
      render();
    };
    rail.append(b);
  });
  text("#decision", decision(f, data.summary.prefix_states_without_sink));
  const before = prefixAt(data, t, frame),
    after = prefixAt(data, t, frame + 1);
  $("#circuit").innerHTML =
    `<path class="signal" d="M242 103H310M450 103H518"/><path class="signal" d="m300 94 10 9-10 9m208-18 10 9-10 9"/><rect x="4" y="50" width="238" height="120" rx="18"/><rect x="518" y="50" width="238" height="120" rx="18"/><rect class="emitted" x="310" y="68" width="140" height="70" rx="35"/><text x="123" y="84" text-anchor="middle" font-size="14">Before · state ${f.state}</text><text x="123" y="125" text-anchor="middle" font-size="18">${escape(before.length > 22 ? before.slice(0, 20) + "…" : before)}</text><text class="emitted-text" x="380" y="110" text-anchor="middle" font-size="22">${escape(label(data, f.emitted))}</text><text x="637" y="84" text-anchor="middle" font-size="14">After · state ${f.next_state}</text><text x="637" y="125" text-anchor="middle" font-size="18">${escape(after.length > 22 ? after.slice(0, 20) + "…" : after)}</text><text x="4" y="220" font-size="14">Emitted token ${f.allowed ? "was permitted" : "was not permitted (or inactive)"} · native and compact states agree</text>`;
  $("#valid").replaceChildren();
  f.valid_tokens.forEach((i) => {
    const x = document.createElement("span");
    x.textContent = label(data, i);
    $("#valid").append(x);
  });
  text(
    "#words",
    f.words.length ? f.words.join(", ") : "No completed word at this state.",
  );
}
function escape(x) {
  return x.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function download(name, body, type) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(new Blob([body], { type }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function load() {
  stop();
  $("#workspace").hidden = true;
  $("#json").disabled = $("#csv").disabled = true;
  $("#retry").hidden = true;
  text("#status", "Loading and checking saved evidence…");
  try {
    const pin = await fetch("release.json", { cache: "no-store" });
    if (!pin.ok) throw Error(`release.json returned ${pin.status}`);
    const expected = await pin.json(),
      r = await fetch("data.json", { cache: "no-store" });
    if (!r.ok) throw Error(`data.json returned ${r.status}`);
    const raw = await r.arrayBuffer(),
      hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
    if (hash !== expected.data_sha256)
      throw Error("Saved evidence hash mismatch");
    data = JSON.parse(new TextDecoder().decode(raw));
    if (data.traces.length !== 320 || data.summary.mismatches !== 0)
      throw Error("Saved trace census missing");
    row = data.traces[0].row;
    page = 0;
    frame = 0;
    variant = "plain";
    $("#search").value = "";
    $("#workspace").hidden = false;
    $("#json").disabled = $("#csv").disabled = false;
    restoreNote();
    renderEntries();
    render();
  } catch (e) {
    text(
      "#status",
      `Evidence unavailable: ${e.message}. Stale traces hidden; exports disabled.`,
    );
    $("#retry").hidden = false;
  }
}
$("#search").oninput = () => {
  page = 0;
  renderEntries();
};
$("#prev-page").onclick = () => {
  page--;
  renderEntries();
};
$("#next-page").onclick = () => {
  page++;
  renderEntries();
};
$("#back").onclick = () => {
  stop();
  frame--;
  render();
};
$("#next").onclick = () => {
  stop();
  frame++;
  render();
};
$("#play").onclick = () => {
  if (timer) {
    stop();
    return;
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    frame = Math.min(frame + 1, currentTrace.frames.length - 1);
    render();
    return;
  }
  if (frame === currentTrace.frames.length - 1) frame = 0;
  timer = setInterval(() => {
    if (frame >= currentTrace.frames.length - 1) {
      stop();
      return;
    }
    frame++;
    render();
  }, 600);
  text("#play", "Stop saved path");
};
$("#note").oninput = () => {
  try {
    localStorage.setItem(noteKey(), $("#note").value);
  } catch {}
};
$("#json").onclick = () =>
  download(
    "word-circuit-review.json",
    JSON.stringify(
      review(data, currentTrace, frame, $("#note").value),
      null,
      2,
    ) + "\n",
    "application/json",
  );
$("#csv").onclick = () =>
  download("word-circuit-trace.csv", csv(data, currentTrace), "text/csv");
$("#retry").onclick = load;
$("#theme").onclick = () => {
  document.body.classList.toggle("dark");
  text(
    "#theme",
    document.body.classList.contains("dark") ? "Light mode" : "Dark mode",
  );
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
new IntersectionObserver(
  (es) => {
    if (!es[0].isIntersecting) stop();
  },
  { threshold: 0 },
).observe($("#desk"));
load();
