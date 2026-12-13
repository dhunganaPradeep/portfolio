(() => {
"use strict";
const sidebar=document.querySelector("#sidebar"),toggle=document.querySelector("#sidebar-toggle"),links=[...document.querySelectorAll(".side-link")],sections=[...document.querySelectorAll(".section-anchor")],reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
let frame=0;
if(sidebar&&toggle){
 let saved=false;try{saved=localStorage.getItem("portfolio-sidebar-collapsed")==="true"}catch{}
 if(saved&&innerWidth>600){sidebar.classList.add("is-collapsed");document.body.classList.add("sidebar-collapsed");toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Expand sidebar");toggle.title="Expand sidebar"}
 toggle.addEventListener("click",()=>{const collapsed=sidebar.classList.toggle("is-collapsed");document.body.classList.toggle("sidebar-collapsed",collapsed);toggle.setAttribute("aria-expanded",String(!collapsed));toggle.setAttribute("aria-label",collapsed?"Expand sidebar":"Collapse sidebar");toggle.title=collapsed?"Expand sidebar":"Collapse sidebar";try{localStorage.setItem("portfolio-sidebar-collapsed",String(collapsed))}catch{}});
}
const stopScroll=()=>{if(frame)cancelAnimationFrame(frame);frame=0};
function scrollToTarget(target){
 if(reduced){target.scrollIntoView({behavior:"auto",block:"start"});return}
 stopScroll();const start=window.scrollY,dest=Math.max(0,target.getBoundingClientRect().top+start-16),distance=dest-start,duration=Math.min(1350,Math.max(650,Math.abs(distance)*.42));let began=0;
 const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
 const step=now=>{if(!began)began=now;const p=Math.min(1,(now-began)/duration);window.scrollTo(0,start+distance*ease(p));if(p<1)frame=requestAnimationFrame(step);else frame=0};
 frame=requestAnimationFrame(step);
 window.addEventListener("wheel",stopScroll,{passive:true,once:true});window.addEventListener("touchstart",stopScroll,{passive:true,once:true});
}
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener("click",event=>{const hash=link.getAttribute("href"),target=hash&&document.querySelector(hash);if(!target)return;event.preventDefault();scrollToTarget(target);if(target.id)history.replaceState(null,"","#"+target.id)}));
if("IntersectionObserver"in window){const observer=new IntersectionObserver(entries=>{const active=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(!active)return;links.forEach(link=>{const current=link.hash==="#"+active.target.id;link.classList.toggle("is-active",current);if(current)link.setAttribute("aria-current","location");else link.removeAttribute("aria-current")})},{rootMargin:"-18% 0px -62% 0px",threshold:[0,.15,.35,.6]});sections.forEach(s=>observer.observe(s))}
const progress=document.querySelector("#reading-progress-bar");
if(progress){let queued=false;const update=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.style.transform="scaleX("+ (max>0?Math.min(1,Math.max(0,scrollY/max)):0) +")";queued=false};const queue=()=>{if(queued)return;queued=true;requestAnimationFrame(update)};addEventListener("scroll",queue,{passive:true});addEventListener("resize",queue,{passive:true});update()}
const form=document.querySelector("#contact-form");
if(form){
 const submit=form.querySelector('button[type="submit"]'),status=document.querySelector("#form-status"),widget=document.querySelector("#turnstile-widget"),script=document.querySelector('script[src*="challenges.cloudflare.com"]'),siteKey=form.dataset.sitekey||"";let token="",widgetId=null;
 if(!siteKey)status.textContent="The Cloudflare Worker is connected. Add the public Turnstile site key (PUBLIC_TURNSTILE_SITE_KEY) to enable secure sending.";
 const render=()=>{if(!siteKey||!window.turnstile||!widget||widgetId!==null)return;widgetId=window.turnstile.render(widget,{sitekey:siteKey,action:"contact",theme:"dark",callback:value=>{token=value;submit.disabled=false;status.textContent="Verification complete. Your message is ready to send."},"expired-callback":()=>{token="";submit.disabled=true;status.textContent="Verification expired. Complete the check again."},"error-callback":()=>{token="";submit.disabled=true;status.textContent="Security verification is unavailable. Please try again."}})};
 if(window.turnstile)render();else script?.addEventListener("load",render,{once:true});
 form.addEventListener("submit",async event=>{event.preventDefault();if(!token||!siteKey){status.textContent="Complete the Cloudflare security check before sending.";return}const data=new FormData(form),payload={topic:String(data.get("topic")||""),name:String(data.get("name")||""),email:String(data.get("email")||""),organisation:String(data.get("organisation")||""),message:String(data.get("message")||""),website:String(data.get("website")||""),turnstileToken:token};submit.disabled=true;status.textContent="Sending securely…";try{const response=await fetch(form.dataset.api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}),result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||"Message could not be saved. Please email me directly.");form.reset();status.textContent="Message received. Thank you — I’ll get back to you."}catch(error){status.textContent=error instanceof Error?error.message:"Something went wrong. Please email me directly."}finally{token="";if(window.turnstile&&widgetId!==null)window.turnstile.reset(widgetId);submit.disabled=true}});
}

const capabilityCards=[...document.querySelectorAll(".capability-card")];
if(window.matchMedia("(hover: hover) and (pointer: fine)").matches){
 capabilityCards.forEach(card=>{
  const orbit=card.querySelector(".tech-orbit");
  if(!orbit)return;
  card.addEventListener("pointermove",event=>{
   const rect=card.getBoundingClientRect();
   const radius=68;
   const x=Math.max(radius,Math.min(rect.width-radius,event.clientX-rect.left));
   const y=Math.max(radius,Math.min(rect.height-radius,event.clientY-rect.top));
   card.style.setProperty("--cursor-x",x+"px");
   card.style.setProperty("--cursor-y",y+"px");
   card.classList.add("is-pointer-active");
  },{passive:true});
  card.addEventListener("pointerleave",()=>{
   card.classList.remove("is-pointer-active");
   card.style.removeProperty("--cursor-x");
   card.style.removeProperty("--cursor-y");
  });
 });
}
})();