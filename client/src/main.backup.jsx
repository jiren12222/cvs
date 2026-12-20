import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Sparkles, FileText, FolderOpen, Download, Printer,
  Image as ImageIcon, Save, Plus, Trash2, ArrowLeft, LoaderCircle
} from "lucide-react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { CVPreview } from "./CVPage";
import "./style.css";

const blank = () => ({
  name: "", title: "", email: "", phone: "", location: "",
  website: "", summary: "", skills: [], experience: [],
  education: [], certifications: []
});

function readCVs() {
  try { return JSON.parse(localStorage.getItem("cvs-library") || "[]"); }
  catch { return []; }
}

function App() {
  const [page, setPage] = useState("create");
  const [details, setDetails] = useState("");
  const [cv, setCv] = useState(null);
  const [template, setTemplate] = useState("classic");
  const [saved, setSaved] = useState(readCVs);
  const [id, setId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const preview = useRef(null);

  function flash(message) {
    setNotice(message);
    setTimeout(() => setNotice(""), 3500);
  }

  function persist(items) {
    try {
      localStorage.setItem("cvs-library", JSON.stringify(items));
      setSaved(items);
      return true;
    } catch {
      setError("Storage is full or unavailable. Download a copy instead.");
      return false;
    }
  }

  function newCV() {
    setCv(null); setId(null); setDetails(""); setError("");
    setTemplate("classic"); setPage("create");
  }

  async function generate() {
    if (!details.trim()) return setError("Enter your CV details first.");
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details }),
        signal: AbortSignal.timeout(90000)
      });
      const result = await response.json();
      if (!response.ok || !result.cv) throw new Error(result.error || "AI generation failed.");
      setCv({ ...blank(), ...result.cv });
      setId(null);
      setPage("editor");
    } catch (e) {
      setError(e.message || "Could not connect to AI. Check the backend and retry.");
    } finally { setBusy(false); }
  }

  function saveCV() {
    if (!cv) return;
    const key = id || crypto.randomUUID();
    const item = { id: key, cv, template, updated: new Date().toISOString() };
    if (persist([item, ...saved.filter(x => x.id !== key)])) {
      setId(key); flash("Saved to My CVs");
    }
  }

  function openCV(item) {
    setCv(item.cv); setTemplate(item.template); setId(item.id);
    setError(""); setPage("editor");
  }

  function deleteCV(key) {
    if (confirm("Delete this saved CV?")) {
      persist(saved.filter(x => x.id !== key));
      if (id === key) setId(null);
    }
  }

  function update(field, value) {
    setCv(old => ({ ...old, [field]: value }));
  }

  function updateEntry(field, index, key, value) {
    setCv(old => ({
      ...old,
      [field]: old[field].map((entry, i) => i === index ? { ...entry, [key]: value } : entry)
    }));
  }

  function addEntry(field) {
    const entry = field === "experience"
      ? { role: "", company: "", dates: "", description: "" }
      : { degree: "", school: "", dates: "" };
    update(field, [...cv[field], entry]);
  }

  async function download(type) {
    if (!preview.current) return;
    setExporting(true); setError("");
    try {
      const paper = preview.current.querySelector(".resume-paper");
      if (!paper) throw new Error("CV preview is not ready.");
      const canvas = await html2canvas(paper, {
        scale: 2, backgroundColor: "#ffffff", useCORS: true
      });
      const filename = (cv.name || "CV").replace(/[^a-z0-9_-]+/gi, "_");
      if (type === "png") {
        const a = document.createElement("a");
        a.download = filename + ".png";
        a.href = canvas.toDataURL("image/png");
        a.click();
      } else {
        const pdf = new jsPDF("p", "mm", "a4");
        const pageW = 210, pageH = 297;
        const sliceHeight = Math.floor(canvas.width * pageH / pageW);
        let offset = 0, page = 0;
        while (offset < canvas.height) {
          const height = Math.min(sliceHeight, canvas.height - offset);
          const slice = document.createElement("canvas");
          slice.width = canvas.width; slice.height = height;
          slice.getContext("2d").drawImage(canvas, 0, offset, canvas.width, height,
            0, 0, canvas.width, height);
          if (page++) pdf.addPage();
          pdf.addImage(slice.toDataURL("image/png"), "PNG", 0, 0, pageW,
            height * pageW / canvas.width);
          offset += height;
        }
        pdf.save(filename + ".pdf");
      }
      flash("Download prepared");
    } catch (e) { setError(e.message || "Export failed."); }
    finally { setExporting(false); }
  }

  return <>
    <header className="topbar">
      <button className="brand" onClick={newCV}><span className="brand-icon"><FileText size={21}/></span> CVs<span className="dot">.</span></button>
      <nav>
        <button className={page !== "library" ? "active" : ""} onClick={newCV}><Plus size={16}/> Create</button>
        <button className={page === "library" ? "active" : ""} onClick={() => {setPage("library"); setError("");}}><FolderOpen size={16}/> My CVs</button>
      </nav>
    </header>

    <main>
      {notice && <div className="notice">{notice}</div>}
      {error && <div className="error" role="alert">{error}</div>}

      {page === "create" && <div className="landing">
        <div className="eyebrow"><Sparkles size={15}/> AI RESUME BUILDER</div>
        <h1 className="hero">Your next chapter<br/><em>starts here.</em></h1>
        <p className="lead">Turn your experience into a professional CV in minutes.</p>
        <div className="panel">
          <h2>Tell us about yourself</h2>
          <p>Include your name, contact details, education, experience, skills and target role. Only include information you want in your CV.</p>
          <textarea value={details} onChange={e => setDetails(e.target.value)}
            placeholder={"Name: ...\nTarget role: ...\nExperience: ...\nEducation: ...\nSkills: ..."}
            rows={9} maxLength={15000}/>
          <button className="primary wide" onClick={generate} disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={18}/> : <Sparkles size={18}/>}
            {busy ? "Generating your CV..." : "Generate CV with AI"}
          </button>
          <button className="subtle wide" disabled={busy} onClick={() => {setCv(blank()); setPage("editor");}}>
            Start with a blank CV
          </button>
        </div>
      </div>}

      {page === "editor" && cv && <div>
        <div className="section-head">
          <div><div className="eyebrow">CV WORKSPACE</div><h1>Edit your CV</h1></div>
          <button onClick={saveCV} className="primary"><Save size={16}/> Save CV</button>
        </div>
        <div className="workspace">
          <aside className="panel editor">
            <h2>CV details</h2>
            {[
              ["name","Full name"],["title","Professional title"],
              ["email","Email"],["phone","Phone"],["location","Location"],
              ["website","Website"],["summary","Professional summary"]
            ].map(([key,label]) => <label key={key}>{label}
              {key === "summary"
                ? <textarea rows={4} value={cv[key] || ""} onChange={e => update(key,e.target.value)}/>
                : <input value={cv[key] || ""} onChange={e => update(key,e.target.value)}/>}
            </label>)}

            {["skills","certifications"].map(key => <label key={key}>
              {key === "skills" ? "Skills" : "Certifications"} (comma separated)
              <textarea rows={2} value={(cv[key] || []).join(", ")}
                onChange={e => update(key,e.target.value.split(",").map(x => x.trimStart()))}/>
            </label>)}

            {["experience","education"].map(field => <div className="edit-section" key={field}>
              <h3>{field === "experience" ? "Experience" : "Education"}</h3>
              {(cv[field] || []).map((entry,i) => <div className="entry" key={i}>
                {Object.keys(entry).map(key => <label key={key}>{key}
                  <textarea rows={key === "description" ? 3 : 1}
                    value={entry[key] || ""}
                    onChange={e => updateEntry(field,i,key,e.target.value)}/>
                </label>)}
                <button className="danger" onClick={() => update(field,cv[field].filter((_,j) => j !== i))}>
                  <Trash2 size={14}/> Remove
                </button>
              </div>)}
              <button onClick={() => addEntry(field)}><Plus size={14}/> Add entry</button>
            </div>)}
          </aside>

          <div className="preview-area">
            <div className="panel tools">
              <h2>Live preview</h2>
              <div className="templates">
                {["classic","modern","minimal"].map(t => <button key={t}
                  className={template === t ? "active" : ""}
                  onClick={() => setTemplate(t)}>{t}</button>)}
              </div>
              <div className="actions">
                <button disabled={exporting} onClick={() => download("pdf")}><Download size={15}/> PDF</button>
                <button disabled={exporting} onClick={() => download("png")}><ImageIcon size={15}/> PNG</button>
                <button onClick={() => window.print()}><Printer size={15}/> Print</button>
              </div>
            </div>
            <div className="paper-wrap" ref={preview}>
              <CVPreview cv={cv} template={template}/>
            </div>
          </div>
        </div>
      </div>}

      {page === "library" && <div>
        <div className="section-head">
          <div><div className="eyebrow">YOUR LIBRARY</div><h1>My CVs</h1></div>
          <button className="primary" onClick={newCV}><Plus size={16}/> New CV</button>
        </div>
        {saved.length === 0 ? <div className="panel empty">
          <FolderOpen size={38}/>
          <h2>No saved CVs yet</h2>
          <p>Create and save a CV to find it here later.</p>
          <button className="primary" onClick={newCV}>Create CV</button>
        </div> : <div className="library-grid">
          {saved.map(item => <div className="panel" key={item.id}>
            <FileText size={26}/>
            <h2>{item.cv.name || "Untitled CV"}</h2>
            <p>{item.cv.title || "Professional CV"} · {item.template}</p>
            <p>Saved {new Date(item.updated).toLocaleDateString()}</p>
            <div className="actions">
              <button className="primary" onClick={() => openCV(item)}>Open CV</button>
              <button className="danger" onClick={() => deleteCV(item.id)}><Trash2 size={15}/> Delete</button>
            </div>
          </div>)}
        </div>}
      </div>}
    </main>
    <footer>CVs · AI Resume Builder · OpenUI</footer>
  </>;
}

createRoot(document.getElementById("root")).render(<App/>);
