import React from "react";
import { careerOf } from "./career.js";
import { LinkedInLink } from "./profile-details.jsx";
import { photoURL } from "./profile-details.js";
import "./digital-resume.css";

export function CareerSections({ person }) {
  const career = careerOf(person);
  const preferences = [
    career.field,
    career.stage,
    ...(career.types || []),
    ...(career.modes || []),
    career.availability,
  ]
    .filter(Boolean)
    .join(" · ");
  return [
    ["Summary", career.summary],
    ["Preferred work", preferences],
    [
      "Education",
      [career.qualification, career.education].filter(Boolean).join("\n"),
    ],
    ["Projects", career.projects],
    ["Training & certifications", career.training],
    ["Languages", career.languages],
  ].map(([label, value]) =>
    value?.trim() ? (
      <section className="cv-section" key={label}>
        <h4>{label}</h4>
        <p>{value}</p>
      </section>
    ) : null,
  );
}

export function DigitalResume({ person, photo = photoURL(person) }) {
  return (
    <article className="digital-resume" aria-label="Digital resume">
      <header>
        {photo && <img src={photo} alt="" />}
        <div>
          <h3>{person.name || "Your name"}</h3>
          <strong>{person.role || "Your target role"}</strong>
        </div>
      </header>
      <div className="resume-contact">
        {[person.location, person.email].filter(Boolean).join(" · ")}
        <LinkedInLink value={person.linkedin} />
      </div>
      {person.skills?.trim() && (
        <section className="cv-section">
          <h4>Skills</h4>
          <p>{person.skills}</p>
        </section>
      )}
      {(person.experience || (person.years != null && person.years !== "")) && (
        <section className="cv-section">
          <h4>Experience</h4>
          {person.years != null && person.years !== "" && (
            <b>
              {person.years} {Number(person.years) === 1 ? "year" : "years"} in
              this field
            </b>
          )}
          <p>{person.experience}</p>
        </section>
      )}
      <CareerSections person={person} />
    </article>
  );
}
