import React from "react";
import {
  Building2,
  Check,
  Eye,
  UserRound,
  Mail,
  Sparkles,
  Star,
} from "lucide-react";
import "./feature-motion.css";

// Decorative loops on the home cards. Hidden when reduced motion is requested.
export function ProfileMotion() {
  return (
    <span className="fm" aria-hidden="true">
      <span className="fm-fly">
        <i>
          <UserRound />
        </i>
      </span>
      <span className="fm-file">
        <i className="fm-pdf">
          <UserRound />
        </i>
        <span className="fm-meta">
          <b>My profile</b>
          <small>
            <span>Adding skills…</span>
            <span>Skills added</span>
          </small>
          <span className="fm-bar">
            <i />
          </span>
        </span>
        <i className="fm-done">
          <Check />
        </i>
      </span>
      <span className="fm-ping fm-one">
        <i>
          <Eye />
        </i>
        Profile viewed
      </span>
      <span className="fm-ping fm-two">
        <i>
          <Mail />
        </i>
        New invitation
      </span>
    </span>
  );
}

export function WritingPill() {
  return (
    <span className="fm-ai">
      <i>
        <Sparkles />
        <Check />
      </i>
      <span>
        <b>Writing…</b>
        <b>Resume ready</b>
      </span>
    </span>
  );
}

export function ReviewMotion() {
  return (
    <span className="fm fm-co" aria-hidden="true">
      <span className="fm-rate">
        <i className="fm-logo">
          <Building2 />
        </i>
        <span className="fm-meta">
          <span className="fm-score">
            <b>4.6</b>
            <span className="fm-stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} />
              ))}
            </span>
          </span>
          <small>128 employee reviews</small>
        </span>
      </span>
      <span className="fm-ping fm-one">
        <i>
          <Star />
        </i>
        “Great team culture”
      </span>
      <span className="fm-ping fm-two">
        <i>
          <Star />
        </i>
        “Flexible hours”
      </span>
    </span>
  );
}
