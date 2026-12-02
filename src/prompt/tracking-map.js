// A local position diagram: no tile request, reverse lookup, road route or invented ETA.
export function trackingMap(route,sample) {
 const points=[route?.pickup,route?.destination,sample];
 if(points.some(p=>!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180))return '';
 const latitude=points.reduce((n,p)=>n+p.lat,0)/3,scale=Math.max(.01,Math.cos(latitude*Math.PI/180));
 const xs=points.map(p=>p.lon*scale),ys=points.map(p=>-p.lat),dx=Math.max(.002,Math.max(...xs)-Math.min(...xs)),dy=Math.max(.002,Math.max(...ys)-Math.min(...ys));
 const position=(p,i)=>({x:Math.round(55+(xs[i]-Math.min(...xs))/dx*450),y:Math.round(55+(ys[i]-Math.min(...ys))/dy*130)});
 const [a,b,d]=points.map(position);
 return '<figure class="trip-position-view"><svg viewBox="0 0 560 240" role="img" aria-label="Pickup, destination and the driver’s last shared location"><rect x="1" y="1" width="558" height="238" rx="20" fill="var(--panel)" stroke="var(--line)"/><path d="M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'" fill="none" stroke="var(--accent)" stroke-width="3" stroke-dasharray="7 7"/><circle cx="'+a.x+'" cy="'+a.y+'" r="8" fill="var(--accent)"/><circle cx="'+b.x+'" cy="'+b.y+'" r="8" fill="var(--success)"/><circle cx="'+d.x+'" cy="'+d.y+'" r="14" fill="var(--accent)" opacity=".25"/><circle cx="'+d.x+'" cy="'+d.y+'" r="6" fill="var(--text)"/><g fill="var(--text)" font-size="13" text-anchor="middle"><text x="'+a.x+'" y="'+(a.y-18)+'">Pickup</text><text x="'+b.x+'" y="'+(b.y+27)+'">Destination</text><text x="'+d.x+'" y="'+(d.y-26)+'">Driver</text></g></svg><figcaption>Last shared driver position. Approximate view; the dotted line is not a road route.</figcaption></figure>';
}
