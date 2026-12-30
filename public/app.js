const $ = id => document.getElementById(id);
const KEY="handover-queue-v1";
const noteSample="Lebo will check the filters by 2027-01-06. Send the review link; no owner or date agreed.";
let tasks=[], filter="all";
function validTask(t) {
  return t && typeof t.id==="string" && typeof t.title==="string" && t.title.trim() && t.title.length<=220 &&
    [t.owner,t.dueDate,t.project,t.evidence].every(v=>typeof v==="string") &&
    [1,2,3].includes(t.priority) && typeof t.done==="boolean" && typeof t.createdAt==="string";
}
try {
  const stored=JSON.parse(localStorage.getItem(KEY)||"[]");
  if (Array.isArray(stored)) tasks=stored.filter(validTask);
} catch { $("queueStatus").textContent="Saved queue couldn't be loaded. Import a backup if available."; }
function persist(next) {
  try {localStorage.setItem(KEY,JSON.stringify(next));tasks=next;render();return true;}
  catch { $("queueStatus").textContent="Unable to save to browser storage. Export your existing queue before retrying.";return false;}
}
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
function today(){const now=new Date();return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");}
function isoDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===v;}
const due=t=>!t.done&&isoDate(t.dueDate)&&t.dueDate<=today();
const unscheduled=t=>!t.done&&!isoDate(t.dueDate);
function render(){
  const open=tasks.filter(t=>!t.done);
  $("openCount").textContent=open.length;$("dueCount").textContent=tasks.filter(due).length;
  $("unscheduledCount").textContent=tasks.filter(unscheduled).length;$("doneCount").textContent=tasks.length-open.length;
  const query=$("search").value.toLowerCase().trim();
  const shown=tasks.filter(t=>(filter==="done"?t.done:filter==="due"?due(t):filter==="unscheduled"?unscheduled(t):!t.done)
    &&[t.title,t.owner,t.project].some(s=>s.toLowerCase().includes(query)))
    .sort((a,b)=>Number(due(b))-Number(due(a))||a.priority-b.priority||(isoDate(a.dueDate)?a.dueDate:"9999").localeCompare(isoDate(b.dueDate)?b.dueDate:"9999")||b.createdAt.localeCompare(a.createdAt));
  $("tasks").replaceChildren();
  for(const t of shown){
    const el=make("article",undefined,"task");el.append(make("h3",t.title));
    const tags=make("div",undefined,"details");
    for(const [text,cls] of [[t.project||"General","tag"],[t.owner||"Unassigned","tag"],[t.dueDate?isoDate(t.dueDate)?t.dueDate:"Date to confirm: "+t.dueDate:"Unscheduled",due(t)?"tag late":"tag"],[["","High","Normal","Low"][t.priority],t.priority===1?"tag high":"tag"]])
      tags.append(make("span",text,cls));
    el.append(tags);
    const details=make("details");details.append(make("summary","Source quote"),make("blockquote",t.evidence||"Manually entered"));el.append(details);
    const buttons=make("div",undefined,"task-actions");
    const done=make("button",t.done?"Reopen":"Mark done");done.onclick=()=>persist(tasks.map(x=>x.id===t.id?{...x,done:!x.done}:x));
    const edit=make("button","Edit","secondary");edit.onclick=()=>editTask(el,t);
    const remove=make("button","Delete","secondary");remove.onclick=()=>{if(confirm("Delete this action?"))persist(tasks.filter(x=>x.id!==t.id));};
    buttons.append(done,edit,remove);el.append(buttons);$("tasks").append(el);
  }
  $("empty").hidden=shown.length>0;
  $("empty").textContent=tasks.length?"No actions match this view.":"No actions yet. Start with a note on the left.";
}
function editTask(el,t){
  const form=$("draftTemplate").content.firstElementChild.cloneNode(true);form.querySelector(".checkbox").remove();
  setFields(form,t);const save=make("button","Save changes"),cancel=make("button","Cancel","secondary");form.append(save,cancel);
  save.onclick=()=>{const fields=readFields(form);if(!fields.title){form.querySelector(".title").focus();return;}persist(tasks.map(x=>x.id===t.id?{...x,...fields}:x));};
  cancel.onclick=render;el.replaceChildren(form);
}
function setFields(el,a){
  for(const key of ["title","owner","dueDate","priority"])el.querySelector("."+key).value=a[key]??(key==="priority"?2:"");
  el.querySelector(".evidence").textContent=a.evidence||"";
}
function readFields(el){
  return Object.fromEntries(["title","owner","dueDate","priority"].map(k=>[k,k==="priority"?Number(el.querySelector("."+k).value):el.querySelector("."+k).value.trim()]));
}
function setStatus(message,error=false){$("status").textContent=message;$("status").className="status"+(error?" error":"");}
$("example").onclick=()=>{$("note").value=noteSample;$("project").value="Web project";$("note").focus();};
$("extract").onclick=async()=>{
  const note=$("note").value.trim();if(!note){setStatus("Paste notes first.",true);$("note").focus();return;}
  $("extract").disabled=true;$("save").disabled=true;$("review").hidden=true;setStatus("Reading notes with your local model…");
  try{
    const res=await fetch("/api/extract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({note})});
    const data=await res.json();if(!res.ok)throw new Error(data.error||"Extraction failed.");
    $("summary").textContent=data.summary;$("warnings").textContent=data.warnings.join(" ");
    $("drafts").replaceChildren();
    for(const a of data.actions){const el=$("draftTemplate").content.firstElementChild.cloneNode(true);setFields(el,a);el.dataset.evidence=a.evidence;$("drafts").append(el);}
    $("review").hidden=false;$("save").disabled=!data.actions.length;
    setStatus(data.actions.length?"Review "+data.actions.length+" suggestion(s) below.":"No supported outstanding actions found. Add any missed action manually.");
  }catch(error){setStatus(error.message,true);}finally{$("extract").disabled=false;}
};
$("addMissed").onclick=()=>{
  const el=$("draftTemplate").content.firstElementChild.cloneNode(true);
  setFields(el,{title:"",owner:"",dueDate:"",priority:2,evidence:"Added manually during review; verify against the pasted note."});
  el.dataset.evidence="Manually added during review";
  $("drafts").append(el);$("save").disabled=false;el.querySelector(".title").focus();
};
$("save").onclick=()=>{
  const selected=[...$("drafts").children].filter(el=>el.querySelector(".checkbox input").checked);
  if(!selected.length){setStatus("Select at least one action.",true);return;}
  if(selected.some(el=>!el.querySelector(".title").value.trim())){setStatus("Every selected action needs a title.",true);return;}
  const project=$("project").value.trim();
  const seen=new Set(tasks.map(t=>[t.title,t.owner,t.dueDate,t.project].map(s=>s.toLowerCase()).join("|")));
  const additions=[];
  for(const el of selected) {
    const fields=readFields(el);
    const key=[fields.title,fields.owner,fields.dueDate,project].map(s=>s.toLowerCase()).join("|");
    if(seen.has(key))continue;seen.add(key);
    additions.push({id:crypto.randomUUID(),...fields,project,evidence:el.dataset.evidence||"",done:false,createdAt:new Date().toISOString()});
  }
  if(persist([...tasks,...additions])){
    $("review").hidden=true;$("drafts").replaceChildren();$("note").value="";
    setStatus(additions.length+" action(s) saved; "+(selected.length-additions.length)+" exact duplicate(s) skipped.");
  }
};
document.querySelectorAll(".filter").forEach(button=>button.onclick=()=>{
  filter=button.dataset.filter;document.querySelectorAll(".filter").forEach(b=>{b.classList.toggle("current",b===button);b.setAttribute("aria-pressed",String(b===button));});render();
});
$("search").oninput=render;
$("backup").onclick=()=>{
  const blob=new Blob([JSON.stringify(tasks,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);
  const a=make("a");a.href=url;a.download="handover-queue.json";a.click();URL.revokeObjectURL(url);
};
$("import").onchange=async()=>{
  try{const file=$("import").files[0];if(!file)return;if(file.size>2_000_000)throw new Error("Backup too large.");
    const data=JSON.parse(await file.text());if(!Array.isArray(data)||!data.every(validTask))throw new Error("Invalid Handover Queue backup.");
    const ids=new Set(tasks.map(t=>t.id));const next=[...tasks];for(const t of data)if(!ids.has(t.id)){ids.add(t.id);next.push(t);}
    if(persist(next))$("queueStatus").textContent="Backup merged; existing IDs were preserved.";
  }catch(e){$("queueStatus").textContent=e.message;}finally{$("import").value="";}
};
fetch("/api/info").then(r=>r.json()).then(data=>{$("model").textContent="Local AI · "+data.model;}).catch(()=>{$("model").textContent="Local AI · unavailable";});
render();
