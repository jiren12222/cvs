import React from "react";
import {Renderer,createLibrary,defineComponent} from "@openuidev/react-lang";
import {z} from "zod/v4";

const list = v => Array.isArray(v) ? v : [];

function Section({title,children}) {
  return <section className="cv-section">
    <h2>{title}</h2>
    {children}
  </section>;
}


function HonourSeal({position}) {
  return <div className={"honour-seal honour-"+position}
    aria-hidden="true">
    <div className="honour-disc">
      <div className="honour-inner">
        <span className="honour-crown">♛</span>
        <strong>RESUME</strong>
        <span className="honour-stars">★ ★ ★</span>
      </div>
    </div>
  </div>;
}

function CVDocument({data,template,order}) {
  let cv;
  try { cv=JSON.parse(data); }
  catch { return <p>Unable to render CV.</p>; }

  const contact=[cv.email,cv.phone,cv.location,cv.website]
    .filter(Boolean);

  const summary=cv.summary && <Section title="Professional Profile">
    <p>{cv.summary}</p>
  </Section>;

  const skills=list(cv.skills).length>0 &&
    <Section title="Core Skills">
      <div className="cv-skills">
        {list(cv.skills).map((s,i)=><span key={i}>{s}</span>)}
      </div>
    </Section>;

  const experience=list(cv.experience).length>0 &&
    <Section title="Professional Experience">
      {list(cv.experience).map((e,i)=>
        <div className="resume-entry" key={i}>
          <strong>{e.role}</strong>
          <div className="resume-meta">
            {[e.company,e.dates].filter(Boolean).join(" · ")}
          </div>
          <p>{e.description}</p>
        </div>)}
    </Section>;

  const education=list(cv.education).length>0 &&
    <Section title="Education">
      {list(cv.education).map((e,i)=>
        <div className="resume-entry" key={i}>
          <strong>{e.degree}</strong>
          <div className="resume-meta">
            {[e.school,e.dates].filter(Boolean).join(" · ")}
          </div>
        </div>)}
    </Section>;

  const certs=list(cv.certifications).length>0 &&
    <Section title="Certifications">
      {list(cv.certifications).map((c,i)=>
        <p key={i}>{c}</p>)}
    </Section>;

  return <article className={"resume-paper template-"+template}>
    <HonourSeal position="top"/>
    <header className="resume-header">
      <h1>{cv.name || "Your Name"}</h1>
      {cv.title&&<div className="resume-role">{cv.title}</div>}
      {template!=="modern"&&
        <div className="resume-contact">{contact.join(" · ")}</div>}
    </header>


    {template==="modern"?
      <div className="cv-columns">
        <aside className="cv-sidebar">
          <Section title="Contact">
            {contact.map((c,i)=><p key={i}>{c}</p>)}
          </Section>
          {skills}{certs}
        </aside>
        <div className="cv-main">
          {orderedSections(order, {
            summary, experience, education
          })}
        </div>
      </div>
      :
      <div className="cv-main">
        {orderedSections(order, {
          summary, experience, education, skills,
          certifications:certs
        }, template==="graduate")}
      </div>
    }
  </article>;
}


function orderedSections(order, sections, graduate=false) {
  const defaults = graduate
    ? ["summary","education","experience","skills","certifications"]
    : ["summary","experience","education","skills","certifications"];

  const preferred = Array.isArray(order) ? order : [];
  const keys = [...new Set([...preferred,...defaults])]
    .filter(k => Object.prototype.hasOwnProperty.call(sections,k));

  return keys.map(k =>
    <React.Fragment key={k}>{sections[k]}</React.Fragment>
  );
}

const CVPage=defineComponent({
  name:"CVPage",
  description:"A printable professional CV document",
  props:z.object({
    data:z.string(),
    template:z.string(),
    order:z.string()
  }),
  component:({props})=>
    <CVDocument data={props.data} template={props.template} order={JSON.parse(props.order)}/>
});

export const cvLibrary=createLibrary({
  root:"CVPage",
  components:[CVPage]
});

export function CVPreview({cv,template}) {
  const response="root = CVPage("+
    JSON.stringify(JSON.stringify(cv))+", "+
    JSON.stringify(template)+", "+
    JSON.stringify(JSON.stringify(cv.sectionOrder || []))+")";

  return <Renderer library={cvLibrary} response={response}/>;
}
