// Isolated mobile card lab. Deploy as a separate Worker, not over music-cards.
// Production helpers copied from the stable Worker (blob 853a985db0feeea496c8191e2efa65fefbefe754).
const fallback="https://grayjax.github.io/spotify-x-preview-fix/music-test/card.png";
const playerCSS="*{box-sizing:border-box}html,body{margin:0;background:#121212;color:#f5f5f5;font:14px/1.4 system-ui,sans-serif}.player{max-width:640px;margin:auto;padding:10px}iframe{display:block;width:100%;height:352px;border:0;border-radius:12px;background:#181818}footer{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}a{color:#1ed760;font-weight:650;text-decoration:none}small{color:#aaa;font-size:11px}";
const generatorCSS="*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#101010;color:#f4f4f4;font:14px/1.45 system-ui,sans-serif}main{max-width:540px;margin:0 auto;padding:14px}h1{font-size:23px;letter-spacing:-.04em;margin:0 0 4px}p,small{color:#aaa}p{margin:6px 0 10px}label{display:block;font-weight:650;margin:10px 0 5px}input{width:100%;padding:10px;border:1px solid #444;border-radius:10px;background:#191919;color:#fff;font:inherit}input:focus{outline:2px solid #1ed760}button,.button{display:inline-flex;align-items:center;justify-content:center;padding:10px 15px;border:0;border-radius:999px;background:#1ed760;color:#080808;font:700 13px system-ui,sans-serif;text-decoration:none;cursor:pointer}button:disabled{opacity:.5;cursor:wait}button.secondary{background:#303030;color:#fff}.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.preview{display:flex;gap:10px;align-items:center;border:1px solid #333;border-radius:12px;padding:8px;margin:6px 0}.preview img{width:64px;height:64px;object-fit:contain;border-radius:5px}.preview div{min-width:0;overflow-wrap:anywhere}.preview strong{display:block}a{color:#1ed760}#status{min-height:16px;color:#bbb;font-size:11px;margin:5px 0}.trust{font-size:10px;margin-top:10px} [hidden]{display:none!important}";
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function parseSpotify(raw){
 const s=String(raw??"").trim();
 const m=s.match(/^spotify:(track|album|playlist):([A-Za-z0-9]{22})$/i)||s.match(/^https:\/\/open\.spotify\.com\/(?:intl-[A-Za-z-]+\/)?(?:embed\/)?(track|album|playlist)\/([A-Za-z0-9]{22})\/?(?:[?#][^\s]*)?$/i);
 return m?{type:m[1].toLowerCase(),id:m[2]}:null;
}

function canonical(item){return `https://open.spotify.com/${item.type}/${item.id}`;}

function artwork(value){
 // Only use the known Spotify artwork CDN hosts, not arbitrary user-supplied URLs.
 return typeof value==="string"&&/^https:\/\/(?:i\.scdn\.co|[a-z0-9-]+\.scdn\.co|[a-z0-9-]+\.spotifycdn\.com)\/[A-Za-z0-9/_%.~-]+(?:\?[A-Za-z0-9&=_%.-]*)?$/i.test(value)?value:"";
}

function cleanMetadata(raw,item){
 if(typeof raw?.title!=="string"||!raw.title.trim())throw Error("Spotify returned no title");
 const w=Number(raw.thumbnail_width),h=Number(raw.thumbnail_height),art=artwork(raw.thumbnail_url);
 const valid=art&&Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w*h>=68600;
 return {title:raw.title.trim().slice(0,240),artist:typeof raw.author_name==="string"?raw.author_name.trim().slice(0,180):"",art:valid?art:fallback,width:valid?w:480,height:valid?h:480,source:canonical(item)};
}

async function metadata(item,fetcher=fetch){
 const endpoint="https://open.spotify.com/oembed?url="+encodeURIComponent(canonical(item));
 const res=await fetcher(endpoint,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error("Spotify metadata unavailable");
 return cleanMetadata(await res.json(),item);
}

function playerMarkup(item){
 const src=`https://open.spotify.com/embed/${item.type}/${item.id}?utm_source=oembed`;
 return `<main class="player"><iframe src="${esc(src)}" title="Official Spotify player" width="100%" height="352" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe><footer><a href="${esc(canonical(item))}" target="_blank" rel="noopener noreferrer">Open in Spotify ↗</a><small>Official Spotify player</small></footer></main>`;
}

function tags({title,description,art,width,height,url,player,playerHeight}){
 return [["twitter:card","player"],["twitter:site","@bintcrubbs"],["twitter:title",title],["twitter:description",description],["twitter:image",art],["twitter:image:alt",`Artwork for ${title}`],["twitter:player",player],["twitter:player:width","480"],["twitter:player:height",playerHeight]].map(([k,v])=>`<meta name="${k}" content="${esc(v)}">`).concat([["og:type","website"],["og:url",url],["og:title",title],["og:description",description],["og:image",art],["og:image:width",width],["og:image:height",height]].map(([k,v])=>`<meta property="${k}" content="${esc(v)}">`)).join("\n");
}

function documentHTML(title,head,css,body){
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${head}<style>${css}</style></head><body>${body}</body></html>`;
}

function cardHTML(origin,item,m){
 const path=`/${item.type}/${item.id}`;
 const head=tags({title:m.title,description:m.artist?`${m.artist} · Listen on Spotify`:"Listen on Spotify · Click to play",art:m.art,width:m.width,height:m.height,url:origin+path,player:origin+"/player"+path+"?v=1",playerHeight:400});
 return documentHTML(m.title+" | Music cards for X",head,playerCSS,playerMarkup(item));
}

function playerHTML(item){return documentHTML("Listen on Spotify","",playerCSS,playerMarkup(item));}


const variants=["control","square","legacy","summary","hybrid"];
const sample="3bfTSV0uyxEVz8RAU8Nj6c";
function labCard(origin,variant,item,m){
 const path="/"+variant+"/"+item.type+"/"+item.id;
 let head=tags({title:m.title,description:m.artist?m.artist+" · Listen on Spotify":"Listen on Spotify · Click to play",art:m.art,width:m.width,height:m.height,url:origin+path,player:origin+"/player/"+item.type+"/"+item.id+"?v=1",playerHeight:variant==="square"||variant==="legacy"?480:400});
 if(variant==="legacy"){
  head+=`\n<meta name="twitter:creator" content="@bintcrubbs"><meta name="twitter:image:src" content="${esc(m.art)}"><meta property="og:image:secure_url" content="${esc(m.art)}">`;
 }
 if(variant==="summary"||variant==="hybrid"){
  head=head.replace('name="twitter:card" content="player"','name="twitter:card" content="summary"');
  if(variant==="summary")head=head.replace(/<meta name="twitter:player(?:\:width|\:height)?" content="[^"]*">\n?/g,"");
 }
 return documentHTML(m.title+" | Mobile card lab",head,playerCSS,playerMarkup(item));
}
function page(body,status=200,cache="no-store"){
 return new Response(body,{status,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":cache,"X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin"}});
}
function index(origin,item={type:"track",id:sample}){
 const labels={control:"A — Current player metadata (480 × 400)",square:"B — Square player (480 × 480)",legacy:"C — Square player + original image tags",summary:"D — Summary card (no player tags)",hybrid:"E — Summary card with player tags"};
 const links=variants.map(v=>{const url=origin+"/"+v+"/"+item.type+"/"+item.id;return `<li><strong>${labels[v]}</strong><br><a href="${esc(url)}">${esc(url)}</a><br><a href="https://x.com/intent/post?text=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer">Post on X</a></li>`}).join("");
 return documentHTML("Mobile card lab","",playerCSS+"main{max-width:750px;margin:auto;padding:20px}li{margin:16px 0;overflow-wrap:anywhere}",`<main><h1>Mobile card lab</h1><p>Five variants, same Spotify item. Test separately in the timeline and detail view. Production is unchanged.</p><ol>${links}</ol><p>Summary variants may open a browser rather than play in a tweet.</p></main>`);
}
async function handleLab(request,lookup=metadata){
 if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
 const u=new URL(request.url);
 let res;
 const m=u.pathname.match(/^\/(control|square|legacy|summary|hybrid|player|test)\/(track|album|playlist)\/([A-Za-z0-9]{22})\/?$/);
 if(u.pathname==="/")res=page(index(u.origin));
 else if(!m)res=page("Not found",404);
 else{
  const [,variant,type,id]=m,item={type,id};
  if(variant==="player")res=page(playerHTML(item),200,"public, max-age=3600");
  else if(variant==="test")res=page(index(u.origin,item));
  else try{res=page(labCard(u.origin,variant,item,await lookup(item)),200,"public, max-age=300");}
  catch{res=page("Spotify metadata temporarily unavailable",503);}
 }
 return request.method==="HEAD"?new Response(null,{status:res.status,headers:res.headers}):res;
}
export default {fetch(request){return handleLab(request);}};
