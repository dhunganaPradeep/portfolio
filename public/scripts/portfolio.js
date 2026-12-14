(() => {
"use strict";
const sidebar=document.querySelector("#sidebar"),toggle=document.querySelector("#sidebar-toggle"),links=[...document.querySelectorAll(".side-link")],sections=[...document.querySelectorAll(".section-anchor")],reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(sidebar&&toggle){
 let saved=false;try{saved=localStorage.getItem("portfolio-sidebar-collapsed")==="true"}catch{}
 if(saved&&innerWidth>600){sidebar.classList.add("is-collapsed");document.body.classList.add("sidebar-collapsed");toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Expand sidebar");toggle.title="Expand sidebar"}
 toggle.addEventListener("click",()=>{const collapsed=sidebar.classList.toggle("is-collapsed");document.body.classList.toggle("sidebar-collapsed",collapsed);toggle.setAttribute("aria-expanded",String(!collapsed));toggle.setAttribute("aria-label",collapsed?"Expand sidebar":"Collapse sidebar");toggle.title=collapsed?"Expand sidebar":"Collapse sidebar";try{localStorage.setItem("portfolio-sidebar-collapsed",String(collapsed))}catch{}});
}
const setActiveLink=hash=>{
 links.forEach(link=>{
  const active=link.hash===hash;
  link.classList.toggle("is-active",active);
  if(active)link.setAttribute("aria-current","location");
  else link.removeAttribute("aria-current");
 });
};
if(document.body.classList.contains("is-article")){
 setActiveLink("#writing");
}else if(sections.length){
 let activeQueued=false;
 const updateActiveLink=()=>{
  let active=sections[0];
  const marker=Math.min(260,Math.max(110,innerHeight*.32));
  for(const section of sections){
   if(section.getBoundingClientRect().top<=marker)active=section;
   else break;
  }
  setActiveLink("#"+(active.id==="top"?"profile":active.id));
  activeQueued=false;
 };
 const queueActiveUpdate=()=>{
  if(activeQueued)return;
  activeQueued=true;
  requestAnimationFrame(updateActiveLink);
 };
 addEventListener("scroll",queueActiveUpdate,{passive:true});
 addEventListener("resize",queueActiveUpdate,{passive:true});
 updateActiveLink();
}
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener("click",event=>{
 const hash=link.getAttribute("href");
 const target=hash&&hash!=="#"?document.getElementById(hash.slice(1)):null;
 if(!target)return;
 event.preventDefault();
 target.scrollIntoView({behavior:reduced?"auto":"smooth",block:"start"});
 history.replaceState(null,"","#"+target.id);
 if(sections.length)setActiveLink("#"+(target.id==="top"?"profile":target.id));
}));

const experienceItems=[...document.querySelectorAll("[data-experience-item]")];
const setExperienceOpen=(item,open)=>{
 experienceItems.forEach(other=>{
  const active=other===item&&open;
  other.classList.toggle("is-open",active);
  other.setAttribute("aria-expanded",String(active));
  const detail=other.querySelector(".timeline-popover");
  detail?.setAttribute("aria-hidden",String(!active&&!other.matches(":hover")&&!other.matches(":focus-visible")));
 });
};
experienceItems.forEach(item=>{
 item.addEventListener("click",event=>{
  if(event.target.closest("a,button,input,textarea,select"))return;
  const open=!item.classList.contains("is-open");
  setExperienceOpen(item,open);
 });
 item.addEventListener("keydown",event=>{
  if(event.key!=="Enter"&&event.key!==" ")return;
  event.preventDefault();
  setExperienceOpen(item,!item.classList.contains("is-open"));
 });
 item.addEventListener("pointerenter",event=>{
  if(event.pointerType!=="mouse")return;
  // Hovering a new role takes over the single disclosure; clear any prior click or keyboard focus.
  experienceItems.forEach(other=>{
   if(other===item)return;
   other.classList.remove("is-open");
   other.setAttribute("aria-expanded","false");
   if(other===document.activeElement)other.blur();
   other.querySelector(".timeline-popover")?.setAttribute("aria-hidden","true");
  });
 });
});

const progress=document.querySelector("#reading-progress-bar");
if(progress){let queued=false;const update=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.style.transform="scaleX("+ (max>0?Math.min(1,Math.max(0,scrollY/max)):0) +")";queued=false};const queue=()=>{if(queued)return;queued=true;requestAnimationFrame(update)};addEventListener("scroll",queue,{passive:true});addEventListener("resize",queue,{passive:true});update()}
const form=document.querySelector("#contact-form");
if(form){
 const submit=form.querySelector('button[type="submit"]'),status=document.querySelector("#form-status"),widget=document.querySelector("#turnstile-widget"),script=document.querySelector('script[src*="challenges.cloudflare.com"]'),siteKey=form.dataset.sitekey||"",successDialog=document.querySelector("#contact-success");
 let token="",widgetId=null,sending=false,successTimer=null,lastError="";
 const fields=[...form.querySelectorAll("input,select,textarea")];
 const lock=locked=>{
  sending=locked;fields.forEach(field=>field.disabled=locked);
  if(widget)widget.style.pointerEvents=locked?"none":"";
  submit.disabled=locked||!token||!siteKey;
  submit.textContent=locked?"Sending securely…":"Send message ↗";
  form.classList.toggle("is-sending",locked);
 };
 if(!siteKey){status.textContent="Secure sending is not configured. The public Turnstile site key is missing from this build.";submit.disabled=true}
 const resetChallenge=()=>{
  token="";
  if(window.turnstile&&widgetId!==null){try{window.turnstile.reset(widgetId)}catch{}}
  submit.disabled=true;
 };
 const render=()=>{
  if(!siteKey||!window.turnstile||!widget||widgetId!==null)return;
  widgetId=window.turnstile.render(widget,{
   sitekey:siteKey,action:"contact",theme:"dark",
   callback:value=>{
    token=value;
    if(!sending){submit.disabled=false;status.textContent=lastError?lastError+" A fresh security token is ready; click Send message to retry.":"Security check complete. Your message is ready to send."}
   },
   "expired-callback":()=>{resetChallenge();status.textContent="Security check expired. Please complete it again."},
   "error-callback":()=>{resetChallenge();status.textContent="Cloudflare security verification could not load. Check the Turnstile widget and try again."}
  });
 };
 if(window.turnstile)render();else if(script)script.addEventListener("load",render,{once:true});
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  if(sending)return;
  if(!form.reportValidity())return;
  if(!token||!siteKey){status.textContent="Please complete the Cloudflare security check before sending.";return}
  const data=new FormData(form),payload={
   topic:String(data.get("topic")||""),name:String(data.get("name")||""),
   email:String(data.get("email")||""),organisation:String(data.get("organisation")||""),
   message:String(data.get("message")||""),website:String(data.get("website")||""),
   turnstileToken:token
  };
  lock(true);status.textContent="Sending your message securely…";lastError="";
  try{
   const response=await fetch(form.dataset.api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.ok!==true){
    const code=result.code?(" ["+result.code+"]"):"";
    throw new Error((result.error||"The message could not be saved. Please email me directly.")+code);
   }
   form.reset();status.textContent="Message sent successfully.";lastError="";resetChallenge();
   if(successDialog){
    if(successTimer)clearTimeout(successTimer);
    if(!successDialog.open)successDialog.showModal();
    successTimer=setTimeout(()=>{if(successDialog.open)successDialog.close()},2600);
   }
  }catch(error){
   lastError=error instanceof Error?error.message:"Something went wrong while sending.";
   status.textContent=lastError+" Complete the security check again before retrying.";
   resetChallenge();
  }finally{
   lock(false);submit.disabled=!token||!siteKey;
  }
 });
 successDialog?.querySelector(".success-close")?.addEventListener("click",()=>successDialog.close());
 successDialog?.addEventListener("click",event=>{if(event.target===successDialog)successDialog.close()});
}

const lightbox=document.querySelector("#photo-lightbox");
if(lightbox){
 const lightboxImage=lightbox.querySelector("img"),caption=lightbox.querySelector(".lightbox-caption"),close=lightbox.querySelector(".lightbox-close");
 document.querySelectorAll(".article-photo-grid a[data-lightbox]").forEach(link=>link.addEventListener("click",event=>{
  event.preventDefault();const image=link.querySelector("img");if(!image)return;
  lightboxImage.src=link.href;lightboxImage.alt=image.alt;caption.textContent=link.dataset.caption||image.alt;lightbox.showModal();
 }));
 close?.addEventListener("click",()=>lightbox.close());
 lightbox.addEventListener("click",event=>{if(event.target===lightbox)lightbox.close()});
}


document.querySelectorAll(".tool-logo img,.orbit-item img").forEach(img=>{
 img.addEventListener("error",()=>{
  const fallback=img.dataset.fallback;
  if(fallback&&!img.dataset.fallbackUsed){img.dataset.fallbackUsed="1";img.src=fallback}
  else{img.closest(".tool-logo,.orbit-item")?.classList.add("logo-unavailable")}
 },{once:true});
});

const capabilityCards=[...document.querySelectorAll(".capability-card")];
if(window.matchMedia("(hover: hover) and (pointer: fine)").matches){
 capabilityCards.forEach(card=>{
  const orbit=card.querySelector(".tech-orbit");
  if(!orbit)return;
  card.addEventListener("pointermove",event=>{
   if(event.pointerType!=="mouse")return;
   if(event.target.closest(".tool-logo-row,.tool-logo")){
    card.classList.remove("is-pointer-active");
    card.style.removeProperty("--cursor-x");
    card.style.removeProperty("--cursor-y");
    return;
   }
   const rect=card.getBoundingClientRect();
   const x=event.clientX-rect.left;
   const y=event.clientY-rect.top;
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