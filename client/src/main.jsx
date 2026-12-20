import * as Observability from "@openuidev/observability-cloud";
import Profile from "./Profile";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Sparkles, ArrowLeft, ArrowRight, FileText,
  FolderOpen, Download, Printer, Save, SkipForward,
  Send, LoaderCircle, Trash2, Image as ImageIcon
} from "lucide-react";
import { CVPreview } from "./CVPage";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import "./style.css";

if (import.meta.env.VITE_OPENUI_CLIENT_KEY) {
  Observability.init({
    apiKey: import.meta.env.VITE_OPENUI_CLIENT_KEY,
    capture: "minimal",
    sampleRate: 1,
    debug: true
  });
}


const templates = [
  {id:"classic", name:"Classic", desc:"Traditional and ATS-friendly"},
  {id:"modern", name:"Modern", desc:"Professional with a colour accent"},
  {id:"minimal", name:"Minimal", desc:"Clean and simple"},
  {id:"graduate", name:"Graduate", desc:"Ideal for students and graduates"}
];

const common = [
  ["name","What is your full name?"],
  ["title","What role are you applying for?"],
  ["email","What is your email address?"],
  ["phone","What is your phone number?"],
  ["location","Where are you based?"],
  ["summary","Tell me briefly about yourself."],
  ["experience","Describe your work experience, employers and dates."],
  ["education","What is your educational background? Include school, qualification and dates."],
  ["skills","What skills should we include?"],
  ["certifications","Do you have any certifications or additional achievements?"],
  ["website","Do you have a portfolio or LinkedIn URL?"]
];

function questionsFor(template) {
  const byKey = Object.fromEntries(common.map(q=>[q[0],q]));

  if(template==="modern") return [
    byKey.name, byKey.title, byKey.summary,
    byKey.email, byKey.phone, byKey.location, byKey.website,
    byKey.skills,
    ["languages","Which languages do you speak? Include proficiency if you wish."],
    byKey.certifications, byKey.experience, byKey.education,
    ["interests","What professional interests or volunteering should we include?"]
  ];

  if(template==="minimal" || template==="graduate") return [
    byKey.name, byKey.title, byKey.email, byKey.phone,
    byKey.location,
    ["summary","What is your career objective?"],
    ["personal","Any additional personal details you want included? Optional."],
    ["education","List your qualifications, schools and dates."],
    ["experience","Describe your work, internships, projects or volunteering."],
    byKey.skills, byKey.certifications,
    ["languages","What languages do you speak?"],
    byKey.website,
    ["declaration","Would you like a declaration statement? Enter it or skip."]
  ];

  return common;
}

const blank = () => ({
  name:"",title:"",email:"",phone:"",location:"",
  website:"",summary:"",skills:[],experience:[],
  education:[],certifications:[]
});

function readSaved() {
  try { return JSON.parse(localStorage.getItem("cvs-library") || "[]"); }
  catch { return []; }
}

const sampleCV={
  name:"Alex Morgan",
  title:"Professional Specialist",
  email:"alex@example.com",
  phone:"",
  location:"London",
  website:"",
  summary:"Results-driven professional with strong communication, leadership and problem-solving skills.",
  skills:["Communication","Research","Teamwork"],
  experience:[{
    role:"Senior Specialist",
    company:"Professional Services",
    dates:"2021 – 2025",
    description:"Supported projects and collaborated with teams to deliver quality results."
  }],
  education:[{
    degree:"Bachelor of Arts",
    school:"University",
    dates:"2017 – 2021"
  }],
  certifications:["Professional Development"]
};

function TemplateCard({t,onClick}) {
  return <button className="template-card" onClick={onClick}>
    <div className="template-preview" aria-hidden="true">
      <div className="template-preview-inner">
        <CVPreview cv={sampleCV} template={t.id}/>
      </div>
    </div>
    <div className="template-info">
      <strong>{t.name}</strong>
      <span>{t.desc}</span>
      <b className="template-use">Use template →</b>
    </div>
  </button>;
}

function App() {
  const [dark,setDark]=useState(()=>{
    try{return localStorage.getItem("cvs-theme")==="dark"}catch{return false}
  });
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?"dark":"light";
    try{localStorage.setItem("cvs-theme",dark?"dark":"light")}catch{}
  },[dark]);
  const [page,setPage]=useState("home");
  const [template,setTemplate]=useState("classic");
  const [index,setIndex]=useState(0);
  const [answers,setAnswers]=useState({});
  const [input,setInput]=useState("");
  const [cv,setCv]=useState(null);
  const [saved,setSaved]=useState(readSaved);
  const [id,setId]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [exporting,setExporting]=useState(false);
  const [online,setOnline]=useState(null);
  const preview=useRef(null);
  const bottom=useRef(null);
  const [questions,setQuestions]=useState(()=>questionsFor("classic"));
  const [thinking,setThinking]=useState(false);
  const [followCount,setFollowCount]=useState(0);

  useEffect(()=>{
    fetch("/api/health",{signal:AbortSignal.timeout(8000)})
      .then(r=>r.json()).then(d=>setOnline(d.status==="ok"))
      .catch(()=>setOnline(false));
  },[]);

  useEffect(()=>{
    if(page==="interview") bottom.current?.scrollIntoView({block:"nearest"});
  },[index,page]);

  function start(t) {
    setTemplate(t);setIndex(0);setAnswers({});setInput("");
    setQuestions(questionsFor(t));setFollowCount(0);setThinking(false);
    setCv(null);setId(null);setError("");setPage("interview");
  }


  async function reply(skip=false) {
    if(thinking || busy || index>=questions.length) return;
    if(!skip && !input.trim()) return;

    const key=questions[index][0];
    const answer=skip?"":input.trim();
    const current={...answers,[key]:answer};

    setAnswers(current);
    setInput("");

    const eligible=["experience","education","skills","summary"];

    if(!skip && eligible.includes(key) && followCount<3) {
      setThinking(true);
      try {
        const r=await fetch("/api/followup",{
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({field:key,answer,answers:current}),
          signal:AbortSignal.timeout(8500)
        });

        const data=await r.json();
        if(r.ok && typeof data.question==="string" && data.question.trim()){
          const followKey=key+"_followup_"+index;
          setQuestions(old=>[
            ...old.slice(0,index+1),
            [followKey,data.question.trim()],
            ...old.slice(index+1)
          ]);
          setFollowCount(n=>n+1);
        }
      } catch {
        // Continue the interview if AI is unavailable.
      } finally {
        setThinking(false);
      }
    }

    setIndex(i=>i+1);
  }

  async function generate() {
    if(busy || thinking) return;
    const current={...answers};
    if(index<questions.length && input.trim())
      current[questions[index][0]]=input.trim();

    if(!Object.values(current).some(Boolean)) {
      setError("Please answer at least one question first.");
      return;
    }

    setBusy(true);setError("");
    try {
      const details=Object.entries(current)
        .filter(([,v])=>v).map(([k,v])=>k+": "+v).join("\n");
      const response=await fetch("/api/generate",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({details,template}),
        signal:AbortSignal.timeout(90000)
      });
      const data=await response.json();
      if(!response.ok || !data.cv)
        throw new Error(data.error || "AI generation failed.");
      const result={...blank(),...data.cv};
      for(const k of ["skills","experience","education","certifications"])
        if(!Array.isArray(result[k])) result[k]=[];
      result.languages=current.languages || "";
      result.interests=current.interests || "";
      result.personal=current.personal || "";
      result.declaration=current.declaration || "";
      setCv(result);setId(null);setPage("editor");
      if(data.mode==="local") {
        setNotice("CV created using local formatting. AI was unavailable.");
      } else {
        setNotice("Your AI-generated CV is ready!");
      }
      setTimeout(()=>setNotice(""),6000);
      setAnswers(current);setInput("");
    } catch(e) {
      setError(e.name==="TimeoutError"
        ?"AI took too long. Your answers are preserved. Please retry."
        :e.message || "Cannot reach the AI server.");
    } finally {setBusy(false);}
  }

  function save() {
    const key=id || Date.now().toString(36)+Math.random().toString(36).slice(2);
    const item={id:key,cv,template,updated:new Date().toISOString()};
    const list=[item,...saved.filter(x=>x.id!==key)];
    try {
      localStorage.setItem("cvs-library",JSON.stringify(list));
      setSaved(list);setId(key);setNotice("Saved to My CVs");
      setTimeout(()=>setNotice(""),3000);
    } catch {setError("Unable to save. Download a copy instead.");}
  }

  function remove(key) {
    if(!confirm("Delete this saved CV?")) return;
    const list=saved.filter(x=>x.id!==key);
    try {
      localStorage.setItem("cvs-library",JSON.stringify(list));
      setSaved(list);
    } catch {setError("Unable to delete CV.");}
  }

  function open(item) {
    setCv(item.cv);setTemplate(item.template);setId(item.id);
    setError("");setPage("editor");
  }

  function update(key,value) {
    setCv(old=>({...old,[key]:value}));
  }

  async function download(type) {
    setExporting(true);setError("");
    try {
      const paper=preview.current?.querySelector(".resume-paper");
      if(!paper) throw new Error("Preview is not ready.");
      const canvas=await html2canvas(paper,{scale:2,backgroundColor:"#fff"});
      const name=(cv.name||"CV").replace(/[^a-z0-9_-]/gi,"_");
      if(type==="png") {
        const a=document.createElement("a");
        a.download=name+".png";a.href=canvas.toDataURL("image/png");a.click();
      } else {
        const pdf=new jsPDF("p","mm","a4");
        const h=Math.floor(canvas.width*297/210);
        let offset=0,p=0;
        while(offset<canvas.height) {
          const height=Math.min(h,canvas.height-offset);
          const slice=document.createElement("canvas");
          slice.width=canvas.width;slice.height=height;
          slice.getContext("2d").drawImage(canvas,0,offset,canvas.width,height,
            0,0,canvas.width,height);
          if(p++) pdf.addPage();
          pdf.addImage(slice.toDataURL("image/png"),"PNG",0,0,210,height*210/canvas.width);
          offset+=height;
        }
        pdf.save(name+".pdf");
      }
    } catch(e){setError(e.message);}
    finally{setExporting(false);}
  }

  return <>
    <header className="topbar">
      <button className="brand" onClick={()=>{setPage("home");setError("");}}>
        <span className="brand-icon"><FileText size={21}/></span> CVs<span className="dot">.</span>
      </button>
      <nav>
        <button className="theme-switch" onClick={()=>setDark(!dark)}
          aria-label="Toggle dark mode">{dark?"☀ Light":"☾ Dark"}</button>
        <button onClick={()=>{setPage("home");setError("");}}>Templates</button>
        <button onClick={()=>{setPage("library");setError("");}}><FolderOpen size={16}/> My CVs</button>
      </nav>
      <Profile/>
    </header>
    <main>
      {error&&<div className="error" role="alert">{error}</div>}
      {notice&&<div className="notice">{notice}</div>}

      {page==="home"&&<div className="premium-dashboard">
        <div className="dashboard-top">
          <div className="dashboard-intro">
            <div className="eyebrow"><Sparkles size={16}/> AI CV BUILDER</div>
            <h1 className="hero">Your career.<br/><em>Beautifully presented.</em></h1>
            <p className="lead">Choose a template. Let AI guide you through the rest.</p>

            <div className="section-head"><h2>Choose your template</h2></div>
            <div className="template-grid">
              {templates.map(t=><TemplateCard key={t.id} t={t}
                onClick={()=>start(t.id)}/>)}
            </div>
          </div>

          <div className="dashboard-preview">
            <div className="dashboard-preview-head">
              <strong><Sparkles size={16}/> Preview · {templates.find(t=>t.id===template)?.name}</strong>
              <select value={template} onChange={e=>setTemplate(e.target.value)}>
                {templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="dashboard-paper">
              <CVPreview cv={sampleCV} template={template}/>
            </div>
            <button className="primary wide" onClick={()=>start(template)}>
              <Sparkles size={17}/> Create this CV
            </button>
          </div>
        </div>

        <div className="dashboard-bottom">
          <div className="panel">
            <div className="eyebrow"><Sparkles size={16}/> AI ASSISTANT</div>
            <h2>Build your CV with AI</h2>
            <p>Answer guided questions, skip any question, and generate whenever you're ready.</p>
            <button className="primary" onClick={()=>start(template)}>Start interview →</button>
          </div>
          <div className="panel">
            <div className="eyebrow"><FileText size={16}/> WORKSPACE</div>
            <h2>Edit and download</h2>
            <p>Personalise your resume and export it as PDF or PNG.</p>
            <button onClick={()=>setPage("library")}><FolderOpen size={16}/> My CVs</button>
          </div>
          <div className="panel">
            <div className="eyebrow"><FolderOpen size={16}/> LIBRARY</div>
            <h2>Saved CVs</h2>
            <p>{saved.length} CVs saved on this device.</p>
            <button onClick={()=>setPage("library")}>Open library →</button>
          </div>
        </div>
      </div>}

      {page==="interview"&&<div className="interview">
        <button className="back" disabled={busy||thinking} onClick={()=>{setPage("home");setError("");}}>
          <ArrowLeft size={16}/> Templates
        </button>
        <div className="panel chat">
          <div className="chat-head">
            <span className="brand-icon"><Sparkles size={20}/></span>
            <div><strong>CVs AI Assistant</strong>
              <div className="muted">{templates.find(t=>t.id===template)?.name} template</div>
            </div>
          </div>
          <div className="progress"><div style={{width:(index/questions.length*100)+"%"}}/></div>
          <div className="muted">Question {Math.min(index+1,questions.length)} of {questions.length}</div>
          <div className="messages">
            <div className="bubble ai">Let's build your CV. You can skip any question or generate your CV early.</div>
            {questions.slice(0,index).map(([key,q],i)=><React.Fragment key={key}>
              <div className="bubble ai">{q}</div>
              <div className="bubble user">{answers[key]||"Skipped"}</div>
            </React.Fragment>)}
            {index<questions.length
              ?<div className="bubble ai">{questions[index][1]}</div>
              :<div className="bubble ai">You're ready! Generate your CV below.</div>}
            <div ref={bottom}/>
          </div>
          {index<questions.length&&<>
            <textarea value={input} onChange={e=>setInput(e.target.value)}
              placeholder="Type your answer..." rows={3} maxLength={3000} disabled={busy||thinking}/>
            <div className="actions">
              <button className="primary" disabled={busy||thinking||!input.trim()} onClick={()=>reply(false)}>
                <Send size={16}/> Send answer
              </button>
              <button disabled={busy||thinking} onClick={()=>reply(true)}><SkipForward size={16}/> Skip</button>
            </div>
          </>}
          <button className="primary wide" disabled={busy||thinking} onClick={generate}>
            {busy?<LoaderCircle className="spin" size={18}/>:<Sparkles size={18}/>}
            {busy?"Generating CV...":"Generate CV now"}
          </button>
          {thinking&&<p className="muted">AI is preparing a follow-up question...</p>}
          <p className="muted">Answers are kept if generation fails. You can retry.</p>
        </div>
      </div>}

      {page==="editor"&&cv&&<div>
        <div className="section-head">
          <div><div className="eyebrow">CV WORKSPACE</div><h1>Edit your CV</h1></div>
          <button className="primary" onClick={save}><Save size={16}/> Save CV</button>
        </div>
        <div className="workspace">
          <aside className="panel editor">
            <h2>Edit details</h2>
            {[["name","Full name"],["title","Professional title"],["email","Email"],
              ["phone","Phone"],["location","Location"],["website","Website"],
              ["summary","Summary"],["languages","Languages"],
              ["interests","Interests"],["personal","Personal information"],
              ["declaration","Declaration"]].map(([key,label])=><label key={key}>{label}
              <textarea rows={key==="summary"?4:1} value={cv[key]||""}
                onChange={e=>update(key,e.target.value)}/>
            </label>)}
            {["skills","certifications"].map(key=><label key={key}>{key} (comma separated)
              <textarea rows={2} value={(cv[key]||[]).join(",")}
                onChange={e=>update(key,e.target.value.split(","))}/>
            </label>)}
            {["experience","education"].map(field=><div className="edit-section" key={field}>
              <h3>{field}</h3>
              {(cv[field]||[]).map((entry,i)=><div className="entry" key={i}>
                {Object.keys(entry).map(key=><label key={key}>{key}
                  <textarea value={entry[key]||""} onChange={e=>
                    update(field,cv[field].map((v,j)=>j===i?{...v,[key]:e.target.value}:v))}/>
                </label>)}
                <button className="danger" onClick={()=>update(field,cv[field].filter((_,j)=>i!==j))}>Remove</button>
              </div>)}
              <button onClick={()=>update(field,[...cv[field],field==="experience"
                ?{role:"",company:"",dates:"",description:""}
                :{degree:"",school:"",dates:""}])}>Add entry</button>
            </div>)}
          </aside>
          <div className="preview-area">
            <div className="panel tools">
              <h2>Live preview</h2>
              <div className="templates">
                {templates.map(t=><button key={t.id} className={template===t.id?"active":""}
                  onClick={()=>setTemplate(t.id)}>{t.name}</button>)}
              </div>
              <div className="actions">
                <button disabled={exporting} onClick={()=>download("pdf")}><Download size={16}/> PDF</button>
                <button disabled={exporting} onClick={()=>download("png")}><ImageIcon size={16}/> PNG</button>
                <button onClick={()=>window.print()}><Printer size={16}/> Print</button>
              </div>
            </div>
            <div className="paper-wrap" ref={preview}>
              <CVPreview cv={cv} template={template}/>
            </div>
          </div>
        </div>
      </div>}

      {page==="library"&&<div>
        <div className="section-head"><h1>My CVs</h1>
          <button className="primary" onClick={()=>setPage("home")}>Create CV</button>
        </div>
        {!saved.length?<div className="panel empty"><FolderOpen size={36}/>
          <h2>No saved CVs yet</h2><p>Your saved CVs will appear here.</p>
        </div>:<div className="library-grid">
          {saved.map(item=><div className="panel" key={item.id}>
            <FileText size={25}/><h2>{item.cv.name||"Untitled CV"}</h2>
            <p>{item.cv.title||"Professional CV"} · {item.template}</p>
            <div className="actions">
              <button className="primary" onClick={()=>open(item)}>Open CV</button>
              <button className="danger" onClick={()=>remove(item.id)}><Trash2 size={15}/> Delete</button>
            </div>
          </div>)}
        </div>}
      </div>}
    </main>
    <footer>CVs · AI Resume Builder · OpenUI</footer>
  </>;
}

createRoot(document.getElementById("root")).render(<App/>);
