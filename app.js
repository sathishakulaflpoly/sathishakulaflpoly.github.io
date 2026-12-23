const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
// A directory URL serves the homepage online. Local file previews need its filename.
if(location.protocol==='file:')$$('a[href="./"]').forEach(link=>link.setAttribute('href','index.html'))
const root=document.documentElement,theme=$('.theme'),menu=$('.toggle')
const prefers=matchMedia('(prefers-color-scheme:dark)')
function color(){
 const dark=root.dataset.theme==='dark'||(!['light','dark'].includes(root.dataset.theme)&&prefers.matches)
 root.classList.toggle('dark',dark)
 theme.setAttribute('aria-label','Switch to '+(dark?'light':'dark')+' mode')
}
color()
prefers.onchange=color
theme.onclick=()=>{
 root.dataset.theme=root.classList.contains('dark')?'light':'dark'
 try{localStorage.setItem('sca.orbit.theme',root.dataset.theme)}catch{}
 color()
}
function toggle(open){
 menu.setAttribute('aria-expanded',open)
 $('#nav').classList.toggle('open',open)
}
menu.onclick=()=>{const open=!$('#nav').classList.contains('open');toggle(open);if(open)$('nav a').focus()}
document.querySelector('#nav').addEventListener('click',()=>toggle(false))
window.addEventListener('pageshow',()=>toggle(false))
document.addEventListener('click',e=>{

 if(!e.target.closest('header'))toggle(false)
})
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return

 if($('#nav').classList.contains('open')){toggle(false);menu.focus()}
})
const form=$('.filters')
if(form){
 const [input,topic,year]=form.elements
 const results=$$('.paper')
 const normalize=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
 const topics=new Map([...topic.options].map(option=>[option.value,option.textContent]))
 const index=new Map(results.map(row=>{
   const category=row.dataset.topic
   const aliases={xr:'VR AR virtual reality',ai:'artificial intelligence'}[category]||''
   const fields=[row.dataset.authors,row.querySelector('h3').textContent,row.querySelector('em').textContent,
     row.dataset.year,row.querySelector('h3 a').href,category,topics.get(category),aliases]
   return [row,normalize(fields.join(' '))]
 }))
 function matches(row,value){return normalize(value).split(' ').every(word=>index.get(row).includes(word))}
 function filter(){
  let count=0
  for(const row of results){
   row.hidden=!!((topic.value&&topic.value!==row.dataset.topic)||(year.value&&year.value!==row.dataset.year)||!matches(row, input.value))
   if(!row.hidden)count++
  }
  $('#count').textContent=count?count+' publication'+(count===1?'':'s'):'No matching publications. Try another keyword or reset the filters.'
 }
 form.oninput=filter
 form.onsubmit=e=>{e.preventDefault();filter()}
 form.onreset=()=>setTimeout(filter)
 window.addEventListener('pageshow',filter)
}
for(const button of $$('.copy'))button.onclick=async()=>{
 const pre=button.nextElementSibling
 try{await navigator.clipboard.writeText(pre.textContent);button.textContent='Copied'}
 catch{getSelection().selectAllChildren(pre);button.textContent='Selected · Press Ctrl/Cmd+C'}
 setTimeout(()=>button.textContent='Copy BibTeX',2500)
}
if($('.print'))$('.print').onclick=()=>window.print()

