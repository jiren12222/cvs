import React from "react";
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod/v4";

function CVDocument({ data, template }) {
  let cv;
  try {
    cv = JSON.parse(data);
  } catch {
    return <p>Unable to render this CV.</p>;
  }

  const list = value => Array.isArray(value) ? value : [];
  const contact = [
    cv.email, cv.phone, cv.location, cv.website
  ].filter(Boolean).join(" · ");

  return (
    <article className={"resume-paper template-" + template}>
      <header className="resume-header">
        <h1>{cv.name || "Your name"}</h1>
        {cv.title && <div className="resume-role">{cv.title}</div>}
        {contact && <div className="resume-contact">{contact}</div>}
      </header>

      {cv.summary && <section>
        <h2>Professional Summary</h2>
        <p>{cv.summary}</p>
      </section>}

      {list(cv.experience).length > 0 && <section>
        <h2>Experience</h2>
        {cv.experience.map((item, i) => <div className="resume-entry" key={i}>
          <strong>{item.role}</strong>
          <div className="resume-meta">{[item.company, item.dates].filter(Boolean).join(" · ")}</div>
          <p>{item.description}</p>
        </div>)}
      </section>}

      {list(cv.education).length > 0 && <section>
        <h2>Education</h2>
        {cv.education.map((item, i) => <div className="resume-entry" key={i}>
          <strong>{item.degree}</strong>
          <div className="resume-meta">{[item.school, item.dates].filter(Boolean).join(" · ")}</div>
        </div>)}
      </section>}

      {list(cv.skills).length > 0 && <section>
        <h2>Skills</h2>
        <p>{cv.skills.join(" · ")}</p>
      </section>}

      {list(cv.certifications).length > 0 && <section>
        <h2>Certifications</h2>
        <p>{cv.certifications.join(" · ")}</p>
      </section>}
    </article>
  );
}

const CVPage = defineComponent({
  name: "CVPage",
  description: "A printable professional CV document",
  props: z.object({
    data: z.string(),
    template: z.string()
  }),
  component: ({ props }) => (
    <CVDocument data={props.data} template={props.template} />
  )
});

export const cvLibrary = createLibrary({
  root: "CVPage",
  components: [CVPage]
});

export function CVPreview({ cv, template }) {
  const response = "root = CVPage(" +
    JSON.stringify(JSON.stringify(cv)) + ", " +
    JSON.stringify(template) + ")";

  return <CVRenderer response={response} />;
}

import { Renderer } from "@openuidev/react-lang";

function CVRenderer({ response }) {
  return <Renderer library={cvLibrary} response={response} />;
}
