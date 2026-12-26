import { BarChart3, Home, Route, Search, Target } from "lucide-react";

export const TABS = [
  { id: "Home", icon: Home, description: "What needs you now, and how the search is going" },
  { id: "Job Search", icon: Search, description: "Track applications and manage search activity" },
  { id: "Pipeline", icon: Route, description: "Follow-ups, interviews, and ghost-risk items" },
  { id: "Analytics", icon: BarChart3, description: "Performance, outcomes, and momentum trends" },
  { id: "Interview Prep", icon: Target, description: "Practise answers, look one up, or skim the cheat sheet" },
];

const slug = (id) => id.replace(/\s+/g, "-").toLowerCase();
export const tabDomId = (id) => `tab-${slug(id)}`;
export const panelDomId = (id) => `tabpanel-${slug(id)}`;
