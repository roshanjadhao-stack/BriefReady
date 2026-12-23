import React, {useMemo, useState} from "react";
import {createRoot} from "react-dom/client";
import {Check, CircleHelp, ClipboardList, Copy, FileText, LoaderCircle, Plus, RefreshCw, ShieldCheck, Sparkles, Trash2, Download, WandSparkles} from "lucide-react";
import "./style.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const sample = "Build a modern e-commerce website for my clothing brand and finish quickly.";
const empty = {source:"",mode:"",items:[],questions:[],checklist:[],warnings:[]};

function App(){
 const [input,setInput]=useState(sample), [data,setData]=useState(empty), [busy,setBusy]=useState(false), [error,setError]=useState("");
 const [tab,setTab]=useState("ledger"), [notice,setNotice]=useState("");
 const [editing,setEditing]=useState(null), [newTitle,setNewTitle]=useState("");
 const [health,setHealth]=useState("Checking API…");
 React.useEffect(()=>{fetch(API+"/api/health").then(r=>r.json()).then(x=>setHealth(x.ai_enabled?"API online · AI enabled":"API online · rules mode")).catch(()=>setHealth("API offline · start backend"));},[]);
 const counts=useMemo(()=>({confirmed:data.items.filter(x=>x.category==="confirmed").length,unclear:data.items.filter(x=>x.category==="unclear").length,missing:data.items.filter(x=>x.category==="missing").length}),[data]);
 async function analyze(){
  if(input.trim().length<10){setError("Please enter a project request with at least 10 characters.");return;}
  setBusy(true);setError("");setNotice("");
  try{const res=await fetch(API+"/api/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:input})});
   if(!res.ok){const e=await res.json();throw new Error(e.detail||"Analysis failed");}
   setData(await res.json());setTab("ledger");
  }catch(e){setError("Could not reach the BriefReady API. Start the backend first. "+e.message);}
  finally{setBusy(false);}
 }
 function update(id,patch){setData(d=>({...d,items:d.items.map(x=>x.id===id?{...x,...patch}:x)}));}
 function remove(id){setData(d=>({...d,items:d.items.filter(x=>x.id!==id)}));}
 function add(){if(!newTitle.trim())return;const id="manual-"+Date.now();setData(d=>({...d,items:[...d.items,{id,title:newTitle.trim(),category:"unclear",evidence_state:"Undecided",quote:"",note:"Manually added. Confirm with the client.",approved:false,priority:2}]}));setNewTitle("");}
 const confirmed=data.items.filter(x=>x.category==="confirmed");
 const questions=data.items.filter(x=>x.category!=="confirmed");
 const brief=`BRIEFREADY — PROJECT BRIEF\n\nSOURCE REQUEST\n${data.source}\n\nCONFIRMED REQUIREMENTS\n${confirmed.map(x=>"- "+x.title+(x.quote?` [Source: “${x.quote}”]`:"")).join("\n")||"- None approved"}\n\nOPEN ITEMS\n${questions.map(x=>`- ${x.category.toUpperCase()}: ${x.title} — ${x.note}`).join("\n")||"- None"}\n\nCLARIFICATION QUESTIONS\n${data.questions.map(x=>"- "+x).join("\n")||"- No questions generated"}\n\nHuman review required before agreement.`;
 async function copy(text){try{await navigator.clipboard.writeText(text);setNotice("Copied to clipboard");}catch{setNotice("Clipboard permission unavailable — select and copy manually.");}}
 function print(){window.print();}
 function approveAll(){setData(d=>({...d,items:d.items.map(x=>x.category==="confirmed"?{...x,approved:true,evidence_state:"Approved"}:x)}));}
 return <div className="shell">
  <header><div className="brand"><div className="logo"><ShieldCheck size={23}/></div><div><b>BriefReady</b><small>From vague ideas to verified requirements</small></div></div><div className="status"><span className="dot"/>{health}</div></header>
  <main>
   <section className="hero"><div><div className="eyebrow"><Sparkles size={14}/> REQUIREMENT CLARITY WORKSPACE</div><h1>Turn conversations into<br/><em>clear project briefs.</em></h1><p>Capture what was said, surface what is unclear, and identify what still needs a decision.</p></div><div className="hero-card"><div className="hero-icon"><WandSparkles size={25}/></div><b>Evidence-first workflow</b><span>AI proposes. Checks validate. You decide.</span></div></section>
   <section className="input-card"><div className="section-head"><div><label>01 / PROJECT REQUEST</label><h2>Paste the client message</h2></div><button className="ghost" onClick={()=>setInput(sample)}>Load sample</button></div><textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="Paste a client message, email, or project idea…"/><div className="input-foot"><span>{input.length} characters · Processed on request</span><button className="primary" onClick={analyze} disabled={busy}>{busy?<><LoaderCircle className="spin" size={17}/> Analysing…</>:<><Sparkles size={17}/> Analyse request</>}</button></div>{error&&<div className="error">{error}</div>}</section>
   {data.items.length>0&&<><section className="metrics">
    <div className="metric"><span>CONFIRMED</span><b className="green">{counts.confirmed}</b><small>Source-linked items</small></div>
    <div className="metric"><span>UNCLEAR</span><b className="amber">{counts.unclear}</b><small>Need definition</small></div>
    <div className="metric"><span>MISSING</span><b className="red">{counts.missing}</b><small>Not established</small></div>
    <div className="metric"><span>REVIEW STATUS</span><b className="review">{data.items.every(x=>x.approved||x.category!=="confirmed")?"In review":"Pending"}</b><small>Human approval required</small></div>
   </section>
   <section className="workspace"><div className="section-head"><div><label>02 / ANALYSIS RESULTS</label><h2>Evidence Ledger</h2></div><span className="mode">{data.mode}</span></div>
    <nav className="tabs">{[["ledger","Evidence Ledger"],["brief","Project brief"],["questions","Questions & checklist"]].map(([v,t])=><button className={tab===v?"active":""} onClick={()=>setTab(v)} key={v}>{t}</button>)}</nav>
    {tab==="ledger"&&<><div className="ledger-grid">{["confirmed","unclear","missing"].map(cat=><div className={"lane "+cat} key={cat}><div className="lane-head"><div><span className="lane-dot"/><b>{cat==="confirmed"?"Confirmed":cat==="unclear"?"Unclear":"Missing"}</b></div><span>{data.items.filter(x=>x.category===cat).length} ITEMS</span></div>
      {data.items.filter(x=>x.category===cat).map(x=><article className="item" key={x.id}><div className="item-title">{x.title}</div>{x.quote&&<blockquote>“{x.quote}”</blockquote>}<p>{x.note}</p><div className="item-actions"><select aria-label="Classification" value={x.category} onChange={e=>update(x.id,{category:e.target.value,approved:false})}><option value="confirmed">Confirmed</option><option value="unclear">Unclear</option><option value="missing">Missing</option></select><button title="Edit title" onClick={()=>setEditing(x)}><FileText size={14}/> Edit</button>{cat==="confirmed"&&<button className={x.approved?"approved":""} onClick={()=>update(x.id,{approved:!x.approved,evidence_state:x.approved?"Stated":"Approved"})}><Check size={14}/>{x.approved?"Approved":"Approve"}</button>}<button title="Remove" onClick={()=>remove(x.id)}><Trash2 size={14}/></button></div></article>)}
      {data.items.filter(x=>x.category===cat).length===0&&<div className="empty">Nothing in this category.</div>}</div>)}</div>
     <div className="add-row"><input value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="Add a requirement or decision…"/><button className="secondary" onClick={add}><Plus size={16}/> Add item</button><button className="secondary" onClick={approveAll}>Approve confirmed</button></div></>}
    {tab==="brief"&&<div className="brief-view"><div className="brief-top"><div><h3>Project brief</h3><p>Generated from the reviewed Evidence Ledger</p></div><button className="secondary" onClick={()=>copy(brief)}><Copy size={15}/> Copy brief</button></div><pre>{brief}</pre><button className="primary" onClick={print}><Download size={16}/> Print / Save as PDF</button></div>}
    {tab==="questions"&&<div className="q-layout"><div><h3>Prioritised clarification questions</h3>{data.questions.map((q,i)=><div className="question" key={i}><span>P{i+1}</span>{q.replace(/^\[P\d\]\s*/,"")}</div>)}{!data.questions.length&&<p className="empty">No open questions generated.</p>}</div><div><h3>Deliverables checklist</h3>{data.checklist.map((c,i)=><div className="checkline" key={i}><Check size={16}/>{c}</div>)}{!data.checklist.length&&<p className="empty">No confirmed deliverables yet.</p>}</div><button className="secondary" onClick={()=>copy(data.questions.join("\n"))}><Copy size={15}/> Copy questions</button></div>}
    <div className="trust"><CircleHelp size={17}/><div><b>Review before sharing</b><p>{data.warnings.join(" ")}</p></div></div>
   </section></>}
   {editing&&<div className="modal-backdrop" onClick={()=>setEditing(null)}><div className="modal" onClick={e=>e.stopPropagation()}><h3>Edit requirement</h3><input id="edit-title" defaultValue={editing.title}/><textarea id="edit-note" defaultValue={editing.note}/><div className="modal-actions"><button className="ghost" onClick={()=>setEditing(null)}>Cancel</button><button className="primary" onClick={()=>{update(editing.id,{title:document.getElementById("edit-title").value,note:document.getElementById("edit-note").value,approved:false});setEditing(null)}}>Save changes</button></div></div></div>}
   {notice&&<div className="toast" onClick={()=>setNotice("")}>{notice} · dismiss</div>}
  </main><footer><span>BriefReady · Evidence-backed requirement clarification</span><span>Human review stays in control</span></footer>
 </div>
}
createRoot(document.getElementById("root")).render(<App/>);
