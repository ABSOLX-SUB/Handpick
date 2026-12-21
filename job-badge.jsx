import React, { useState } from "react";
import {
  BriefcaseBusiness,
  CodeXml,
  HardHat,
  Hotel,
  ChefHat,
  ChartColumn,
  Wallet,
  Palette,
  HeartPulse,
  Megaphone,
  Headphones,
  Truck,
  GraduationCap,
  Users,
  Utensils,
  FlaskConical,
  ShoppingBag,
  Wrench,
} from "lucide-react";
import logos from "./employers.json";

const specialties = [
  [
    /software|frontend|back.?end|devops|web developer|programmer|cyber|information tech|cloud|full.?stack/i,
    CodeXml,
    "blue",
  ],
  [
    /accountant|bookkeep|financial|audit|finance|payroll|treasury/i,
    Wallet,
    "green",
  ],
  [/design|creative|illustrator/i, Palette, "rose"],
  [/business intelligence|analyst|data|analytics/i, ChartColumn, "blue"],
  [/human resources?|people|recruit|talent|\bhr\b/i, Users, "rose"],
  [
    /engineering|engineer|construction|architect|surveyor|infrastructure/i,
    HardHat,
    "amber",
  ],
  [/maintenance|mechanic|technician/i, Wrench, "blue"],
  [/marketing|public relations|advertis|communications/i, Megaphone, "rose"],
  [/customer service|helpdesk|support/i, Headphones, "blue"],
  [
    /supply chain|delivery|transport|logistics|warehouse|driver/i,
    Truck,
    "green",
  ],
  [/medical|nurs|health|doctor/i, HeartPulse, "rose"],
  [/chemist|research|laboratory|scientist/i, FlaskConical, "green"],
  [/training|teacher|education|instructor/i, GraduationCap, "amber"],
  [/chef|kitchen|cook|baker/i, ChefHat, "amber"],
  [/restaurant|waiter|bartender|food|beverage/i, Utensils, "rose"],
  [/front office|reception|guest|hotel|housekeep|hospitality/i, Hotel, "blue"],
  [/sales|retail|merchandis/i, ShoppingBag, "green"],
];
export function roleBadge({ title, skills }) {
  const match = (value) =>
    specialties.find(([pattern]) => pattern.test(value || ""));
  return match(title) || match(skills) || [null, BriefcaseBusiness, "rose"];
}
export function JobBadge({ job }) {
  const [failed, setFailed] = useState("");
  const board = job.sourceKey?.split(":")[0];
  const url = Object.hasOwn(logos, board) ? logos[board] : null;
  if (url && failed !== url)
    return (
      <span className="job-badge employer" aria-hidden="true">
        <img
          width="42"
          height="42"
          alt=""
          src={url}
          onError={() => setFailed(url)}
        />
      </span>
    );
  const [, Icon, tone] = roleBadge(job);
  return (
    <span className={"job-badge " + tone} aria-hidden="true">
      <Icon size={24} />
    </span>
  );
}
