export const PRODUCT_IDS = Object.freeze(["farad", "praehire", "prachat", "mexty"]);
const TOKENS = Object.freeze({
  farad: ["farad","ride","rides","trip","trips","transport","delivery","deliver","logistics","driver","journey","vehicle","travel","fleet","parcel","move","moving"],
  praehire: ["praehire","hire","hiring","career","job","jobs","interview","interviews","resume","cv","recruit","recruiting","candidate","work","application","applications","employment"],
  prachat: ["prachat","stroke","recovery","recover","caregiver","caregiving","checkin","checkins","check-in","support","independence","wellness"],
  mexty: ["mexty","jerry","jeremiah","adedurin","biography","music","ideas","portfolio","projects","public","explore","knowledge"]
});
export function matchProducts(value) {
  const words = new Set((String(value ?? "").toLowerCase().slice(0,180).match(/[a-z0-9-]+/g) || []));
  if (!words.size) return [...PRODUCT_IDS];
  return PRODUCT_IDS.filter(id => TOKENS[id].some(token => words.has(token)));
}
const BASE = "https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-api";
const customerHeader = " -H 'X-Prae-API-Key: YOUR_CUSTOMER_API_KEY'";
export const EXAMPLES = Object.freeze({
  health: Object.freeze({title:"Gateway health", description:"Review the documented health endpoint. This sample is not run by the preview.",code:"curl '"+BASE+"/api/v1/health'"+customerHeader}),
  time: Object.freeze({title:"Time service",description:"Request a time-zone result from your own server using a customer key.",code:"curl '"+BASE+"/api/v1/time?time_zone=Africa/Lagos'\\\n"+customerHeader}),
  mcp: Object.freeze({title:"MCP connection",description:"Use the existing endpoint in an eligible AI client. Review OAuth permissions in that client's own connection flow.",code:"https://mcp.praetechnologies.online/mcp"})
});
export function resultLabel(ids, query = "") {
  if (!ids.length) return "No matching product. Try a product name or choose All.";
  if (!String(query).trim() && ids.length === 4) return "Four products to explore.";
  return ids.length + (ids.length === 1 ? " matching product." : " matching products.");
}
export function initPortal(doc, clipboard) {
  const input = doc.getElementById("goal");
  const cards = [...doc.querySelectorAll("[data-product]")];
  const filters = [...doc.querySelectorAll("[data-filter]")];
  const tabs = [...doc.querySelectorAll("[data-example]")];
  const result = doc.getElementById("result");
  const copyResult = doc.getElementById("copy-result");
  let current = "time";
  let copyEpoch = 0;
  const select = (ids, active, query) => {
    for (const card of cards) card.hidden = !ids.includes(card.dataset.product);
    for (const filter of filters) filter.setAttribute("aria-pressed", String(filter.dataset.filter === active));
    result.textContent = resultLabel(ids, query);
  };
  const search = () => {
    const query = input.value.trim();
    select(matchProducts(query), query ? "" : "all", query);
  };
  doc.getElementById("search").addEventListener("click", search);
  input.addEventListener("keydown", event => {if (event.key === "Enter") {event.preventDefault(); search();}});
  input.addEventListener("input", () => {if (!input.value.trim()) select([...PRODUCT_IDS], "all", "");});
  for (const filter of filters) filter.addEventListener("click", () => {
    const id = filter.dataset.filter;
    if (id !== "all" && !PRODUCT_IDS.includes(id)) return;
    input.value = "";
    select(id === "all" ? [...PRODUCT_IDS] : [id], id, "");
  });
  const showExample = id => {
    if (!Object.prototype.hasOwnProperty.call(EXAMPLES, id)) return;
    current = id;
    ++copyEpoch;
    const example = EXAMPLES[id];
    doc.getElementById("example-title").textContent = example.title;
    doc.getElementById("example-desc").textContent = example.description;
    doc.getElementById("example-code").textContent = example.code;
    for (const tab of tabs) tab.setAttribute("aria-pressed",String(tab.dataset.example === id));
    copyResult.textContent = "";
  };
  for (const tab of tabs) tab.addEventListener("click", () => showExample(tab.dataset.example));
  doc.getElementById("copy").addEventListener("click", async () => {
    const myEpoch = ++copyEpoch;
    if (!clipboard?.writeText) {copyResult.textContent = "Copy unavailable. Select the example and copy manually.";return;}
    try {
      await clipboard.writeText(EXAMPLES[current].code);
      if (copyEpoch === myEpoch) copyResult.textContent = "Example copied.";
    } catch {
      if (copyEpoch === myEpoch) copyResult.textContent = "Copy unavailable. Select the example and copy manually.";
    }
  });
  showExample("time");
}
if (typeof document !== "undefined") initPortal(document, typeof navigator !== "undefined" ? navigator.clipboard : undefined);
