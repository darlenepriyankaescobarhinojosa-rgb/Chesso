'use strict';
// Contact configuration: add the verified international number (digits only).
const WHATSAPP_NUMBER = '51929828271';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s,p=document)=>p.querySelector(s);
const $$ = (s,p=document)=>Array.from(p.querySelectorAll(s));
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const wrap=(x,n)=>((x+n/2)%n+n)%n-n/2;
const ease=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;

function cheeseWheel(parent){
  const wheel=document.createElement('div');wheel.className='wheel';wheel.setAttribute('aria-hidden','true');
  const face=document.createElement('div');face.className='wheel-face front';
  const back=document.createElement('div');back.className='wheel-face back';
  wheel.append(face,back);
  for(let i=0;i<60;i++){
    const side=document.createElement('span');side.className='wheel-side';side.style.setProperty('--a',i*6+'deg');side.style.setProperty('--texture-x',(i/59*100).toFixed(3)+'%');
    side.style.setProperty('--light',(0.91+0.13*Math.cos(i*Math.PI/30-.7)).toFixed(3));
    wheel.append(side);
  }
  parent.append(wheel);return wheel;
}
const stage=$('#hero-stage'),track=$('.carousel-wheels');
let target=0,display=reduced.matches?0:-2.15,phase=0,lastFrame=0,raf=0,visible=true,paused=reduced.matches;
let elapsed=0,intro=!reduced.matches,spinTime=0,spinDir=1,spinIndex=0,spinning=false,dragging=false,dragOrigin=0,dragStart=0,pointerId=null,dragMoved=false,lastX=0,lastT=0,velocity=0,wheelTimer=0,lastDrag=0;
let viewWidth=0,viewHeight=0,wheelSize=0,spacing=0;
const items=Array.from({length:5},(_,i)=>{
  const el=document.createElement('button');el.className='wheel-position';el.type='button';
  el.setAttribute('aria-label','Queso CHEESO: seleccionar y girar');
  const wheel=cheeseWheel(el);track.append(el);
  el.addEventListener('click',()=>{if(performance.now()-lastDrag>220)chooseWheel(i-2);});
  return {el,wheel,i:i-2};
});
function resizeHero(){
  viewWidth=stage.clientWidth;viewHeight=stage.clientHeight;
  wheelSize=Math.min(viewWidth<740?viewWidth*.75:viewWidth*.345,viewHeight*.77,440);
  spacing=viewWidth*(viewWidth<740?.53:.265);track.style.setProperty('--wheel-size',wheelSize+'px');
}
function renderHero(time){
  for(const {i,el,wheel} of items){
    const m=wrap(i-display,5),abs=Math.abs(m),mobile=viewWidth<740;
    const distance=clamp(abs,0,2.5);
    const isSelected=Math.abs(wrap(i-target,5))<.01;
    const activeSpin=spinning&&i===spinIndex;
    const progress=clamp(spinTime/1.36,0,1);
    const pop=activeSpin?Math.sin(Math.PI*progress):0;
    const x=m*spacing,scale=(1-distance*(mobile?.26:.225))*(1+pop*.17);
    const y=distance*(mobile?10:17)-pop*(mobile?19:29);
    const bob=paused||reduced.matches?0:Math.sin(time*.00125+i*1.15)*3.6;
    const z=-distance*165+pop*60;
    el.style.transform='translate(-50%,-50%) translate3d('+x+'px,'+(y+bob)+'px,'+z+'px) scale('+scale+')';
    el.style.opacity=String(clamp(1-(distance-1.7)*.17,.67,1));
    el.style.zIndex=String(100-Math.round(distance*20)+(activeSpin?30:0));
    const roll=intro?display*49+i*4:m*(-8);
    const spin=activeSpin?spinDir*360*ease(progress):0;
    const tilt=-14-m*25;
    wheel.style.transform='rotateZ('+(roll-3)+'deg) rotateX('+(5+distance*2)+'deg) rotateY('+(tilt+spin)+'deg)';
    el.setAttribute('aria-pressed',String(isSelected));el.tabIndex=distance>1.66?-1:0;
  }
}
function frame(now){
  raf=0;if((paused&&!dragging&&!spinning)||!visible||document.hidden)return;
  const dt=lastFrame?Math.min((now-lastFrame)/1000,.05):.016;lastFrame=now;phase+=dt*1000;
  if(intro){
    elapsed+=dt;display=-2.15*(1-ease(clamp(elapsed/1.65,0,1)));
    if(elapsed>=1.65){intro=false;display=target;}
  }else display+=(target-display)*(1-Math.exp(-(dragging?12:8.5)*dt));
  if(spinning){spinTime+=dt;if(spinTime>=1.36){spinTime=0;spinning=false;}}
  if(Math.abs(target-display)<.001)display=target;
  renderHero(phase);
  if(!paused||spinning||dragging)raf=requestAnimationFrame(frame);
}
function startHero(){if(!raf&&visible&&!document.hidden&&(!paused||dragging||spinning)){lastFrame=0;raf=requestAnimationFrame(frame);}}
function chooseWheel(index){
  const delta=wrap(index-Math.round(target),5);
  intro=false;target=Math.round(target)+delta;spinIndex=index;
  if(reduced.matches){display=target;renderHero(phase);return;}
  spinDir=delta<0?-1:1;spinTime=0;spinning=true;startHero();
}
function switchHero(dir){const next=Math.round(target)+dir;const item=items.find(it=>Math.abs(wrap(it.i-next,5))<.01);if(item)chooseWheel(item.i);}
const play=$('[data-hero=toggle]');
function updatePlay(){play.textContent=paused?'▶':'Ⅱ';play.setAttribute('aria-label',paused?'Reproducir movimiento':'Pausar movimiento');}
play.addEventListener('click',()=>{paused=!paused;intro=false;if(paused){if(raf)cancelAnimationFrame(raf);raf=0;spinning=false;display=target;renderHero(phase);}else startHero();updatePlay();});
$('[data-hero=prev]').addEventListener('click',()=>switchHero(-1));$('[data-hero=next]').addEventListener('click',()=>switchHero(1));
resizeHero();updatePlay();renderHero(0);startHero();
new ResizeObserver(()=>{resizeHero();renderHero(phase);}).observe(stage);
new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)startHero();else if(raf){cancelAnimationFrame(raf);raf=0;}},{threshold:.05}).observe(stage);
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else startHero();});
reduced.addEventListener('change',()=>{if(reduced.matches){paused=true;intro=false;spinning=false;display=target;cancelAnimationFrame(raf);raf=0;renderHero(phase);updatePlay();}});
stage.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();switchHero(e.key==='ArrowRight'?1:-1);}});
stage.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('.stage-controls'))return;pointerId=e.pointerId;dragOrigin=e.clientX;lastX=e.clientX;lastT=e.timeStamp;dragStart=target;dragMoved=false;velocity=0;});
stage.addEventListener('pointermove',e=>{if(pointerId!==e.pointerId)return;const dx=e.clientX-dragOrigin;if(!dragMoved&&Math.abs(dx)<7)return;if(!dragMoved){stage.setPointerCapture(pointerId);dragMoved=true;intro=false;spinning=false;dragging=true;stage.classList.add('dragging');}
target=dragStart-dx/spacing*1.4;velocity=.72*velocity+.28*(e.clientX-lastX)/Math.max(1,e.timeStamp-lastT);lastX=e.clientX;lastT=e.timeStamp;if(paused||reduced.matches){display=target;renderHero(phase);}else startHero();});
function release(e){if(e.pointerId!==pointerId)return;if(dragMoved){lastDrag=performance.now();target=Math.round(target-clamp(velocity,-2,2)*.36);if(stage.hasPointerCapture(pointerId))stage.releasePointerCapture(pointerId);if(paused||reduced.matches){display=target;renderHero(phase);}else startHero();}pointerId=null;dragging=false;stage.classList.remove('dragging');}
stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
stage.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)<Math.abs(e.deltaY)*1.2&&!e.shiftKey)return;e.preventDefault();const d=e.deltaX||e.deltaY;const now=performance.now();if(now-wheelTimer>180&&Math.abs(d)>5){wheelTimer=now;switchHero(d>0?1:-1);}},{passive:false});

// Finite photo gallery.
const gallery=$('.gallery'),cards=$$('.gallery-card'),dots=$('.gallery-dots');
let galleryIndex=0,galleryStart=null;
cards.forEach((card,i)=>{let dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','Ver '+card.querySelector('b').textContent);dot.addEventListener('click',()=>setGallery(i));dots.append(dot);card.addEventListener('click',()=>setGallery(i));});
function setGallery(i){galleryIndex=clamp(i,0,cards.length-1);cards.forEach((card,j)=>{const d=j-galleryIndex;card.style.transform='translateX(-50%) translateX('+d*48+'%) translateZ('+(-Math.abs(d)*125)+'px) rotateY('+(-d*29)+'deg) scale('+(1-Math.abs(d)*.075)+')';card.style.zIndex=String(9-Math.abs(d));card.style.opacity=Math.abs(d)>1?'.28':Math.abs(d)===1?'.76':'1';card.setAttribute('aria-hidden',j!==galleryIndex?'true':'false');});$$('.gallery-dots button').forEach((dot,j)=>dot.setAttribute('aria-current',j===galleryIndex?'true':'false'));$('[data-gallery="-1"]').disabled=galleryIndex===0;$('[data-gallery="1"]').disabled=galleryIndex===cards.length-1;}
$$('[data-gallery]').forEach(b=>b.addEventListener('click',()=>setGallery(galleryIndex+Number(b.dataset.gallery))));gallery.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();setGallery({ArrowLeft:galleryIndex-1,ArrowRight:galleryIndex+1,Home:0,End:cards.length-1}[e.key]);}});
gallery.addEventListener('pointerdown',e=>galleryStart=[e.clientX,e.clientY]);gallery.addEventListener('pointerup',e=>{if(!galleryStart)return;const dx=e.clientX-galleryStart[0],dy=e.clientY-galleryStart[1];if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)setGallery(galleryIndex+(dx<0?1:-1));galleryStart=null;});gallery.addEventListener('pointercancel',()=>galleryStart=null);setGallery(0);

// Real product catalog and browser-local shopping bag; no payment is collected.
function launchWhatsApp(text){window.open('https://wa.me/'+WHATSAPP_NUMBER+'?text='+encodeURIComponent(text),'_blank','noopener,noreferrer');}
const rates={minorista:{name:'Unitario',price:21},mayorista:{name:'Por mayor',price:18}};
const money=n=>'S/ '+Number(n).toFixed(2);
const cartDialog=$('#cart-dialog'),cartItems=$('#cart-items'),cartEmpty=$('#cart-empty'),cartSummary=$('#cart-summary'),cartCheckout=$('#cart-checkout');
let bag={minorista:0,mayorista:0};
try {
  const stored = localStorage.getItem('cheeso-cart-v1');
  if (stored !== null) {
    const saved = JSON.parse(stored);
    for (const rate of Object.keys(rates)) {
      const qty = Number(saved?.[rate]);
      if (Number.isFinite(qty)) bag[rate] = clamp(Math.round(qty), 0, 999);
    }
  } else {
    const previous = JSON.parse(localStorage.getItem('chesso_cart') || 'null');
    if (Array.isArray(previous)) {
      for (const item of previous) {
        if (item?.productId === 'queso-1kg' && item.weight === '1kg' && Number.isSafeInteger(item.qty) && item.qty > 0) {
          bag.minorista = Math.min(bag.minorista + item.qty, 999);
        }
      }
      localStorage.setItem('cheeso-cart-v1', JSON.stringify(bag));
    }
  }
} catch {}
const getCount=()=>Object.values(bag).reduce((a,b)=>a+b,0);
const getTotal=()=>Object.keys(rates).reduce((sum,k)=>sum+bag[k]*rates[k].price,0);
const saveBag=()=>{try{localStorage.setItem('cheeso-cart-v1',JSON.stringify(bag));}catch(e){}};
let cartTrigger=null;
function openCart(trigger){
  if(!cartDialog.open){cartTrigger=trigger||document.activeElement;cartDialog.showModal();document.body.classList.add('cart-open');}
}
function closeCart(){if(cartDialog.open)cartDialog.close();}
cartDialog.addEventListener('close',()=>{document.body.classList.remove('cart-open');if(cartTrigger&&cartTrigger.isConnected)cartTrigger.focus({preventScroll:true});});
$$('[data-open-cart]').forEach(b=>b.addEventListener('click',()=>openCart(b)));
$('#cart-close').addEventListener('click',closeCart);$('#cart-continue').addEventListener('click',closeCart);
$('#cart-shop').addEventListener('click',()=>{closeCart();document.getElementById('productos').scrollIntoView({behavior:reduced.matches?'auto':'smooth'});});
cartDialog.addEventListener('click',e=>{if(e.target===cartDialog){const r=cartDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeCart();}});
cartCheckout.addEventListener('click', () => {
  const items = Object.keys(rates).filter(rate => bag[rate]).map(rate => ({
    productId: 'queso-1kg', rate, qty: bag[rate]
  }));
  if (!items.length) return;
  openGuestOrder(items, () => {
    bag = { minorista: 0, mayorista: 0 };
    saveBag();
    renderCart();
  });
});
let toastTimer;
function toast(message){const el=$('#cart-toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2200);}
function renderCart(){
 const count=getCount();
 $$('[data-cart-count]').forEach(e=>e.textContent=count);
 $$('[data-open-cart]').forEach(b=>b.setAttribute('aria-label','Abrir carrito de compras, '+count+' moldes'));
 $('#cart-subtitle').textContent=count?count+' molde'+(count===1?'':'s')+' seleccionado'+(count===1?'':'s'):'Tu pedido CHEESO';
 cartItems.replaceChildren();
 for(const key of Object.keys(rates)){
   const n=bag[key];if(!n)continue;
   const rate=rates[key], row=document.createElement('article');row.className='cart-row';
   row.innerHTML='<img src="assets/kilo-front.webp" alt="Queso CHEESO de 1 kg"><div class="cart-row-info"><h3>Queso de 1 kg</h3><p>'+rate.name+' · S/ '+rate.price+'/kg</p><div class="cart-row-controls"><div class="cart-quantity"><button type="button" data-cart-change="-1" aria-label="Restar molde '+rate.name+'">−</button><span aria-label="Cantidad">'+n+'</span><button type="button" data-cart-change="1" aria-label="Agregar molde '+rate.name+'">+</button></div><button type="button" data-cart-remove aria-label="Eliminar queso '+rate.name+'">Quitar</button></div></div><strong>'+money(n*rate.price)+'</strong>';
   row.querySelector('[data-cart-change="-1"]').disabled=n<=1;
   row.querySelector('[data-cart-change="1"]').disabled=n>=999;
   row.querySelectorAll('[data-cart-change]').forEach(b=>b.addEventListener('click',()=>{bag[key]=clamp(bag[key]+Number(b.dataset.cartChange),1,999);saveBag();renderCart();const next=cartItems.querySelector('[data-cart-key="'+key+'"] [data-cart-change="'+b.dataset.cartChange+'"]');if(next&&!next.disabled)next.focus({preventScroll:true});}));
   row.querySelector('[data-cart-remove]').addEventListener('click',()=>{bag[key]=0;saveBag();renderCart();$('#cart-close').focus();});
   row.dataset.cartKey=key;cartItems.append(row);
 }
 cartEmpty.hidden=count!==0;cartSummary.hidden=count===0;
 $('#cart-total').textContent=money(getTotal());
}
renderCart();
$$('.format-card').forEach(card=>{
  const input=$('input[type=number]',card), product=card.dataset.product;
  const qty=()=>clamp(Math.round(Number(input.value)||1),1,999);
  const rate=()=>$('input[type=radio]:checked',card)?.value||'minorista';
  const update=()=>{
    $('[data-step="-1"]',card).disabled=qty()===1;$('[data-step="1"]',card).disabled=qty()===999;
    if(product==='kilo')$('#kilo-price-note').textContent='Subtotal: '+money(qty()*rates[rate()].price);
    else $('#large-price-note').textContent='Peso variable · importe final según peso real a S/ '+rates[rate()].price+'/kg.';
  };
  $$('[data-step]',card).forEach(b=>b.addEventListener('click',()=>{input.value=clamp(qty()+Number(b.dataset.step),1,999);update();}));
  $$('input[type=radio]',card).forEach(b=>b.addEventListener('change',update));
  input.addEventListener('input',update);input.addEventListener('change',()=>{input.value=qty();update();});update();
  $('[data-order]',card).addEventListener('click',e=>{
    const n=qty();
    if(product==='kilo'){
      const k=rate(),old=bag[k];bag[k]=clamp(old+n,0,999);saveBag();renderCart();
      toast('Añadido al carrito');openCart(e.currentTarget);
    } else {
      openGuestOrder([{ productId: 'queso-grande', rate: rate(), qty: n }]);
    }
  });
  if (product === 'grande') {
    $('#wholesale-quote').addEventListener('click', () => {
      $('input[value="mayorista"]', card).checked = true;
      update();
      openGuestOrder([{ productId: 'queso-grande', rate: 'mayorista', qty: qty() }]);
    });
  }
});
// Real-photo lightbox keeps the floating product appearance intact.
const photoDialog=$('#product-photo-dialog'),photoImage=$('#product-photo-image'),photoTitle=$('#product-photo-title'),photoCaption=$('#product-photo-caption'),photoSelectors=$('#product-photo-selectors');
let photoSet=[],photoPosition=0,photoTrigger=null;
function renderPhoto(){
  const item=photoSet[photoPosition];if(!item)return;
  photoTitle.textContent=item.dataset.title;photoImage.src=item.dataset.photo;photoImage.alt=item.dataset.alt;
  photoCaption.textContent=item.dataset.alt;
  $$('[data-photo-step]',photoDialog).forEach(b=>b.hidden=photoSet.length<2);
  photoSelectors.replaceChildren();
  if(photoSet.length>1)photoSet.forEach((thumb,i)=>{
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Ver '+thumb.dataset.title);b.setAttribute('aria-current',String(i===photoPosition));
    const img=document.createElement('img');img.src=thumb.dataset.photo;img.alt='';b.append(img);b.addEventListener('click',()=>{photoPosition=i;renderPhoto();});photoSelectors.append(b);
  });
}
$$('.showcase-photo-list').forEach(list=>{
 const photos=$$('[data-photo]',list);
 photos.forEach((b,i)=>b.addEventListener('click',()=>{photoSet=photos;photoPosition=i;photoTrigger=b;renderPhoto();photoDialog.showModal();document.body.classList.add('photo-open');}));
});
function changePhoto(step){if(photoSet.length){photoPosition=(photoPosition+step+photoSet.length)%photoSet.length;renderPhoto();}}
$$('[data-photo-step]',photoDialog).forEach(b=>b.addEventListener('click',()=>changePhoto(Number(b.dataset.photoStep))));
$('#photo-close').addEventListener('click',()=>photoDialog.close());
photoDialog.addEventListener('close',()=>{document.body.classList.remove('photo-open');if(photoTrigger)photoTrigger.focus({preventScroll:true});});
photoDialog.addEventListener('click',e=>{if(e.target===photoDialog)photoDialog.close();});
photoDialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();changePhoto(e.key==='ArrowRight'?1:-1);}});

$$('[data-whatsapp]').forEach(b=>b.addEventListener('click',()=>launchWhatsApp('¡Hola, CHEESO! Me gustaría consultar por sus quesos.')));
$('#contact-form').addEventListener('submit', async event => {
  event.preventDefault();
  const message = '¡Hola, CHEESO! Soy ' + $('#customer').value.trim() +
    '. Me interesa: ' + $('#interest').value + '.\n' + $('#message').value.trim();
  const copy = navigator.clipboard?.writeText(message);
  launchWhatsApp('¡Hola, CHEESO! Quisiera hacer una consulta.');
  try {
    if (!copy) throw new Error('Clipboard unavailable');
    await copy;
    $('#form-feedback').textContent = 'Copiamos tu consulta. Pégala en el chat de WhatsApp.';
  } catch {
    $('#message').focus();
    $('#message').select();
    $('#form-feedback').textContent = 'Copia tu mensaje y pégalo en el chat de WhatsApp.';
  }
});

// Local FAQ chatbot: no backend, no false promises of a live agent.
const chatPanel=$('#chat-panel'), chatToggle=$('#chat-toggle'), messages=$('#chat-messages');
function toggleChat(force){const open=typeof force==='boolean'?force:chatPanel.hidden;chatPanel.hidden=!open;chatToggle.setAttribute('aria-expanded',String(open));if(open)$('#chat-input').focus();}
chatToggle.addEventListener('click',()=>toggleChat());$('#chat-close').addEventListener('click',()=>{toggleChat(false);chatToggle.focus();});
function appendChat(value,type){const p=document.createElement('p');p.className=type;p.textContent=value;messages.append(p);messages.scrollTop=messages.scrollHeight;}
function reply(text){const t=text.trim();if(!t)return;appendChat(t,'user');const normalized=t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');let a='Puedo orientarte sobre nuestros dos formatos, precios de referencia y entregas. Para una consulta específica, visita Contacto y prepara un mensaje para CHEESO.';
if(/precio|costo|cuanto|soles|mayorista/.test(normalized))a='El precio unitario es S/ 21 por kg y por mayor S/ 18 por kg, sin mínimo. El peso y el importe final del molde grande se confirman con CHEESO.';
else if(/formato|molde|producto|queso|kilo/.test(normalized))a='Tenemos el queso de 1 kg (nuestro queso bandera) y el molde grande para compras de mayor volumen. El peso del molde grande se confirma al cotizar.';
else if(/entrega|delivery|envio|lima|canete|recojo/.test(normalized))a='Producimos en San Luis, Cañete. Coordinamos pedidos, recojos y entregas en Cañete y consultas para Lima, según disponibilidad y cantidad.';
else if(/pedido|compr|whatsapp|contacto|cotiz/.test(normalized))a='En Nuestros quesos selecciona la modalidad y cantidad del queso de 1 kg, añádelo al carrito y envía el pedido por WhatsApp. Para el molde grande, solicita una cotización directamente.';
else if(/leche|pasteur|vacio|ingrediente/.test(normalized))a='CHEESO elabora queso fresco pasteurizado con leche de vaca y lo ofrece envasado al vacío.';
appendChat(a,'bot');}
$$('[data-chat]').forEach(b=>b.addEventListener('click',()=>reply(b.dataset.chat)));$('#chat-form').addEventListener('submit',e=>{e.preventDefault();const input=$('#chat-input');reply(input.value);input.value='';});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!chatPanel.hidden){toggleChat(false);chatToggle.focus();}});
const menu=$('.menu-button'),nav=$('.nav');menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.textContent=open?'×':'☰';});
$$('.nav a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.textContent='☰';$$('.nav a').forEach(n=>n.classList.toggle('active',n===a));}));
$('#year').textContent=new Date().getFullYear();

// Use the original product photo until the enhanced texture and clean logo are available.
const faceTexture=new Image();faceTexture.onload=()=>$$('.wheel-face').forEach(el=>el.classList.add('enhanced'));faceTexture.src='assets/cheese-front-texture.webp';
const logo=new Image();logo.onload=()=>$$('.brand-crop').forEach(el=>{el.classList.add('clean');el.style.backgroundImage='url("assets/logo-clean.webp")';});logo.src='assets/logo-clean.webp';
