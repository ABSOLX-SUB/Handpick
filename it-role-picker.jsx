import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, ArrowUpRight, Check, X, ChevronRight } from "lucide-react";
import {
  itSpecialties,
  quickRoles,
  resolveITRole,
  roleCount,
  searchITRoles,
} from "./it-roles.js";

function Directory({ selected, initialQuery, choose, close, Modal }) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState("");
  const input = useRef(null);
  const results = searchITRoles(query, category);
  useEffect(() => {
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  function reset() {
    setQuery("");
    setCategory("");
    input.current?.focus();
  }
  return createPortal(
    <Modal close={close}>
      <section className="it-directory" aria-label="IT role directory">
        <h2>Browse IT roles</h2>
        <div className="it-filters">
          <div className="it-search">
            <Search size={17} />
            <input
              ref={input}
              aria-label="Search IT roles"
              placeholder="Search titles or keywords"
              value={query}
              maxLength={120}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results.length === 1) {
                  e.preventDefault();
                  choose(results[0].title);
                }
              }}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  input.current.focus();
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <select
            aria-label="IT specialty"
            onChange={(e) => setCategory(e.target.value)}
            value={category}
          >
            <option value="">All specialties</option>
            {itSpecialties.map((group) => (
              <option key={group.name}>{group.name}</option>
            ))}
          </select>
        </div>
        <div className="it-count">
          <span role="status">
            {results.length} {results.length === 1 ? "role" : "roles"}
            {!category && !query
              ? " across " + itSpecialties.length + " specialties"
              : ""}
          </span>
          {(query || category) && (
            <button type="button" onClick={reset}>
              Reset filters
            </button>
          )}
        </div>
        <div className="it-results" key={category + "|" + query}>
          {results.length === 0 && (
            <div className="it-empty">
              <b>No matching roles</b>
              <p>Try a different keyword or clear the specialty filter.</p>
            </div>
          )}
          {results.map(({ title, specialty }) => {
            const current = selected === title;
            return (
              <button
                type="button"
                key={title}
                aria-label={title}
                aria-pressed={current}
                onClick={() => choose(title)}
              >
                <span>
                  {title}
                  <small>{specialty}</small>
                </span>
                {current ? <Check size={17} /> : <ChevronRight size={16} />}
              </button>
            );
          })}
        </div>
        <div className="it-footer">
          {query.trim() &&
          !results.some(
            (x) => x.title.toLowerCase() === query.trim().toLowerCase(),
          ) ? (
            <button type="button" onClick={() => choose(query.trim())}>
              Use “{query.trim()}” as my title
            </button>
          ) : (
            "You can also type your own title in the profile."
          )}
        </div>
      </section>
    </Modal>,
    document.body,
  );
}

export function ITRolePicker({ value, onSelect, Modal }) {
  const [browsing, open] = useState(false);
  const [typing, edit] = useState(false);
  const input = useRef(null);
  const matches = typing && value.trim() ? searchITRoles(value) : null;
  const selected = resolveITRole(value);
  let options = quickRoles;
  if (matches) options = matches.slice(0, 8).map((x) => x.title);
  else if (selected?.title === value && !quickRoles.includes(value)) {
    const related = selected.group.roles
      .map((r) => r.title)
      .filter((r) => r !== value);
    options = [value, ...related.slice(0, 4)];
  }
  function choose(title) {
    onSelect(title);
    edit(false);
    open(false);
  }
  return (
    <div className="full it-picker">
      <div className="it-title">
        <label htmlFor="it-target">Target job title</label>
        <button
          type="button"
          className="it-browse"
          aria-haspopup="dialog"
          onClick={() => open("all")}
        >
          Browse all {roleCount} roles <ArrowUpRight size={15} />
        </button>
      </div>
      <div className="it-search">
        <Search size={18} />
        <input
          id="it-target"
          ref={input}
          name="role"
          required
          autoComplete="off"
          placeholder="Search roles or type your own"
          maxLength={120}
          value={value}
          onChange={(e) => {
            edit(true);
            onSelect(e.target.value);
          }}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear job title"
            onClick={() => {
              choose("");
              input.current?.focus();
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div className="rf-chips" role="group" aria-label="Suggested IT roles">
        {options.map((title) => (
          <button
            type="button"
            aria-pressed={value === title}
            key={title}
            onClick={() => choose(title)}
          >
            {title}
          </button>
        ))}
      </div>
      {matches && (
        <div className="it-more" role="status">
          {!matches.length ? (
            "No matching titles. You can continue with your own."
          ) : matches.length > options.length ? (
            <button type="button" onClick={() => open("matches")}>
              See all {matches.length} matches <ChevronRight size={14} />
            </button>
          ) : null}
        </div>
      )}
      {browsing && (
        <Directory
          initialQuery={browsing === "matches" ? value : ""}
          selected={value}
          choose={choose}
          close={() => open(false)}
          Modal={Modal}
        />
      )}
    </div>
  );
}
