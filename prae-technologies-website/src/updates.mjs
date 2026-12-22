const hosts=new Set(['farad.praetechnologies.online','prachat.praetechnologies.online','mexty.praetechnologies.online','praehire.com']);
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function updateLink(value){try{const u=new URL(value);return u.protocol==='https:'&&hosts.has(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:null;}catch{return null;}}
export function videoLink(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='www.youtube.com'&&!u.username&&!u.password&&!u.port&&/^\/shorts\/[A-Za-z0-9_-]{11}$/.test(u.pathname)&&!u.search&&!u.hash?u.href:null;}catch{return null;}}
export function renderUpdates(items){
  return items.map((item,index)=>{
    const href=updateLink(item.href),video=videoLink(item.video),date=/^\d{4}-\d{2}-\d{2}$/.test(item.date||'')?item.date:null;
    const display=date?new Intl.DateTimeFormat('en',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):'';
    return `<article class="news-card" aria-labelledby="news-title-${index}"><div class="news-meta"><span>${escape(item.category)}</span>${date?`<time datetime="${date}">${display}</time>`:''}</div><h3 id="news-title-${index}">${escape(item.title)}</h3><p>${escape(item.text)}</p>${item.availability?`<p class="news-availability">${escape(item.availability)}</p>`:''}${href?`<a class="button small" href="${escape(href)}">${escape(item.linkLabel||'Explore the product')}</a>`:''}${video?`<a class="button small" href="${escape(video)}" target="_blank" rel="noopener noreferrer">Watch the Farad video<span class="sr-only"> (opens YouTube in a new tab)</span></a>`:''}</article>`;
  }).join('');
}
