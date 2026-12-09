// Music cards for X — stateless Cloudflare Worker.
// Official Spotify oEmbed and embed endpoints; no credentials or database.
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

function client(publicOrigin){
 const $=id=>document.getElementById(id);
 const input=$("url"),status=$("status"),result=$("result"),generate=$("generate");
 let card="", timer, revision=0;
 const reset=()=>{card="";result.hidden=true;$("post").removeAttribute("href");};
 function render(immediate=false){
  clearTimeout(timer);
  const seq=++revision;
  const item=parseSpotify(input.value);
  if(!item){reset();status.textContent=input.value.trim()?"Paste a valid Spotify song, album or playlist link.":"";return;}
  const next=publicOrigin+"/"+item.type+"/"+item.id;
  if(card!==next){
   card=next;
   $("art").hidden=true;$("art").removeAttribute("src");
   $("song").textContent="Spotify "+item.type;
   $("artist").textContent="Listen on Spotify";
   $("source").href="https://open.spotify.com/"+item.type+"/"+item.id;
   $("share").value=card;
   $("post").href="https://x.com/intent/post?text="+encodeURIComponent(card);
   result.hidden=false;
  }
  status.textContent="Ready to share.";
  async function enrich(){
   try{
    const res=await fetch(publicOrigin+"/api/"+item.type+"/"+item.id,{credentials:"omit"});
    if(!res.ok)return;
    const m=await res.json();
    if(seq!==revision)return;
    $("art").src=m.art;$("art").alt="Spotify artwork for "+m.title;$("art").hidden=false;
    $("song").textContent=m.title;$("artist").textContent=m.artist||"Listen on Spotify";
   }catch{/* The card URL is already usable; artwork is optional here. */}
  }
  if(immediate)void enrich();else timer=setTimeout(enrich,400);
 }
 input.addEventListener("input",()=>render());
 input.addEventListener("paste",()=>setTimeout(()=>render(),0));
 input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();render(true);}});
 generate.addEventListener("click",()=>render(true));
 $("copy").addEventListener("click",async()=>{if(!card)return;try{await navigator.clipboard.writeText(card);status.textContent="Copied!";}catch{$("share").focus();$("share").select();try{if(document.execCommand("copy")){status.textContent="Copied!";return;}}catch{}status.textContent="Link selected. Copy it manually.";}});
 $("share").addEventListener("click",()=>$("share").select());
}

function generatorHTML(origin,shareable){
 const head=shareable?tags({title:"Make a playable music card",description:"Paste a Spotify link and share a playable preview on X.",art:fallback,width:480,height:480,url:origin+"/",player:origin+"/generator?v=2",playerHeight:480}):"";
 const body=`<main><h1>Music cards for X</h1><p>Share a Spotify song, album or playlist. Let listeners play it without leaving the post.</p><div id="form"><label for="url">Spotify link</label><input id="url" required autocomplete="off" spellcheck="false" placeholder="https://open.spotify.com/track/…"><div class="actions"><button id="generate" type="button">Generate playable card</button></div></div><div id="status" role="status" aria-live="polite"></div><section id="result" hidden><div class="preview"><img id="art" alt="" hidden><div><strong id="song"></strong><small id="artist"></small><br><a id="source" target="_blank" rel="noopener noreferrer">Open in Spotify ↗</a></div></div><label for="share">Shareable link</label><input id="share" readonly><div class="actions"><a id="post" class="button" target="_blank" rel="noopener noreferrer">Post on X</a><button id="copy" class="secondary" type="button">Copy link</button></div></section><p class="trust">No account required by this tool. Playback and artwork provided by Spotify. Preview availability depends on Spotify and X. Not affiliated with either service. <a href="https://music-cards.bintcrubbs.workers.dev/" target="_blank" rel="noopener noreferrer">Open in browser ↗</a></p></main><script>${parseSpotify.toString()}\n(${client.toString()})("https://music-cards.bintcrubbs.workers.dev");</script>`;
 return documentHTML("Music cards for X",head,generatorCSS,body);
}

function htmlResponse(body,status=200,cache="no-store"){
 return new Response(body,{status,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":cache,"X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin"}});
}

function jsonResponse(body,status=200){
 return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Access-Control-Allow-Origin":"*","Cache-Control":status===200?"public, max-age=300":"no-store","X-Content-Type-Options":"nosniff"}});
}

async function handle(request,lookup=metadata){
 if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
 const u=new URL(request.url);
 let res;
 if(u.pathname==="/"||u.pathname==="/generator")res=htmlResponse(generatorHTML(u.origin,u.pathname==="/"));
 else{
  const m=u.pathname.match(/^\/(?:(api|player)\/)?(track|album|playlist)\/([A-Za-z0-9]{22})\/?$/);
  if(!m)res=htmlResponse("<!doctype html><title>Not found</title><p>Music card not found.</p><a href='/'>Create a card</a>",404);
  else{
   const [,route,type,id]=m,item={type,id};
   if(route==="player")res=htmlResponse(playerHTML(item),200,"public, max-age=3600");
   else try{
    const data=await lookup(item);
    res=route==="api"?jsonResponse(data):htmlResponse(cardHTML(u.origin,item,data),200,"public, max-age=300");
   }catch{
    res=route==="api"?jsonResponse({error:"Spotify metadata temporarily unavailable"},503):htmlResponse(`<!doctype html><title>Spotify metadata temporarily unavailable</title><p>Spotify metadata is temporarily unavailable. Please try again shortly.</p><a href="${esc(canonical(item))}">Open in Spotify</a>`,503);
   }
  }
 }
 return request.method==="HEAD"?new Response(null,{status:res.status,headers:res.headers}):res;
}

export default {fetch(request){return handle(request);}};
