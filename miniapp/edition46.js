"use strict";
(() => {
  const tabs={tasks:"Задания",summon:"Призыв",workshop:"Мастерская",bank:"Банк"};
  const el=(name,cls="",...children)=>{
    const node=document.createElement(name);
    if(cls) node.className=cls;
    node.append(...children);
    return node;
  };
  // Static Lucide artwork from Malfoid-v45-46.html.
  const glyphs={
  "calendar-days": `<path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>`,




  "check": "<path d=\"M20 6 9 17l-5-5\" />",

  "circle-check": "<circle cx=\"12\" cy=\"12\" r=\"10\" />  <path d=\"m16 9-5.5 5.5L8 12\" />",


  "calendar-range": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" />  <path d=\"M16 2v3\" />  <path d=\"M3 9h18\" />  <path d=\"M8 2v3\" />  <path d=\"M17 13h-6\" />  <path d=\"M13 17H7\" />  <path d=\"M7 13h.01\" />  <path d=\"M17 17h.01\" />",



  "layout-dashboard": "<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\" />  <rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\" />  <rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\" />  <rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\" />",
  "piggy-bank": "<path d=\"M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z\" />  <path d=\"M16 10h.01\" />  <path d=\"M2 8v1a2 2 0 0 0 2 2h1\" />",
  "hand-coins": "<path d=\"M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17\" />  <path d=\"m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9\" />  <path d=\"m2 16 6 6\" />  <circle cx=\"16\" cy=\"9\" r=\"2.9\" />  <circle cx=\"6\" cy=\"5\" r=\"3\" />",
  "gauge": "<path d=\"m12 14 4-4\" />  <path d=\"M3.34 19a10 10 0 1 1 17.32 0\" />",
  "scroll-text": "<path d=\"M15 12h-5\" />  <path d=\"M15 8h-5\" />  <path d=\"M19 17V5a2 2 0 0 0-2-2H4\" />  <path d=\"M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3\" />",
  "building-2": "<path d=\"M10 12h4\" />  <path d=\"M10 8h4\" />  <path d=\"M14 21v-3a2 2 0 0 0-4 0v3\" />  <path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\" />  <path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\" />",
  "landmark": "<path d=\"M10 18v-7\" />  <path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\" />  <path d=\"M14 18v-7\" />  <path d=\"M18 18v-7\" />  <path d=\"M3 22h18\" />  <path d=\"M6 18v-7\" />",
  "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" />  <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" />  <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" />  <circle cx=\"9\" cy=\"7\" r=\"4\" />",
  "chart-no-axes-combined": "<path d=\"M12 16v5\" />  <path d=\"M16 14.639V21\" />  <path d=\"M20 10.656V21\" />  <path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\" />  <path d=\"M4 18.463V21\" />  <path d=\"M8 14.656V21\" />",
  "calculator": "<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\" />  <line x1=\"8\" x2=\"16\" y1=\"6\" y2=\"6\" />  <line x1=\"16\" x2=\"16\" y1=\"14\" y2=\"18\" />  <path d=\"M16 10h.01\" />  <path d=\"M12 10h.01\" />  <path d=\"M8 10h.01\" />  <path d=\"M12 14h.01\" />  <path d=\"M8 14h.01\" />  <path d=\"M12 18h.01\" />  <path d=\"M8 18h.01\" />",
  "trending-up": "<path d=\"M16 7h6v6\" />  <path d=\"m22 7-8.5 8.5-5-5L2 17\" />",
  "history": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\" />  <path d=\"M3 3v5h5\" />  <path d=\"M12 7v5l4 2\" />"
};
  glyphs["bell"]="<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"></path>\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["user-round"]="<circle cx=\"12\" cy=\"8\" r=\"5\"></circle>\n  <path d=\"M20 21a8 8 0 0 0-16 0\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["wand-sparkles"]="<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"></path>\n  <path d=\"m14 7 3 3\"></path>\n  <path d=\"M5 6v4\"></path>\n  <path d=\"M19 14v4\"></path>\n  <path d=\"M10 2v2\"></path>\n  <path d=\"M7 8H3\"></path>\n  <path d=\"M21 16h-4\"></path>\n  <path d=\"M11 3H9\"></path>";
  glyphs["book-open"]="<path d=\"M12 5v16\"></path>\n  <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"></path>";
  glyphs["key-round"]="<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"></path>\n  <circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"></circle>";
  glyphs["sparkles"]="<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path>\n  <path d=\"M20 2v4\"></path>\n  <path d=\"M22 4h-4\"></path>\n  <circle cx=\"4\" cy=\"20\" r=\"2\"></circle>";
  glyphs["play"]="<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"></path>";
  glyphs["bell"]="<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"></path>\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["user-round"]="<circle cx=\"12\" cy=\"8\" r=\"5\"></circle>\n  <path d=\"M20 21a8 8 0 0 0-16 0\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["wand-sparkles"]="<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"></path>\n  <path d=\"m14 7 3 3\"></path>\n  <path d=\"M5 6v4\"></path>\n  <path d=\"M19 14v4\"></path>\n  <path d=\"M10 2v2\"></path>\n  <path d=\"M7 8H3\"></path>\n  <path d=\"M21 16h-4\"></path>\n  <path d=\"M11 3H9\"></path>";
  glyphs["book-open"]="<path d=\"M12 5v16\"></path>\n  <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"></path>";
  glyphs["key-round"]="<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"></path>\n  <circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"></circle>";
  glyphs["sparkles"]="<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path>\n  <path d=\"M20 2v4\"></path>\n  <path d=\"M22 4h-4\"></path>\n  <circle cx=\"4\" cy=\"20\" r=\"2\"></circle>";
  glyphs["sparkles"]="<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path>\n  <path d=\"M20 2v4\"></path>\n  <path d=\"M22 4h-4\"></path>\n  <circle cx=\"4\" cy=\"20\" r=\"2\"></circle>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["moon"]="<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["play"]="<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"></path>";
  glyphs["bell"]="<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"></path>\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["user-round"]="<circle cx=\"12\" cy=\"8\" r=\"5\"></circle>\n  <path d=\"M20 21a8 8 0 0 0-16 0\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["wand-sparkles"]="<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"></path>\n  <path d=\"m14 7 3 3\"></path>\n  <path d=\"M5 6v4\"></path>\n  <path d=\"M19 14v4\"></path>\n  <path d=\"M10 2v2\"></path>\n  <path d=\"M7 8H3\"></path>\n  <path d=\"M21 16h-4\"></path>\n  <path d=\"M11 3H9\"></path>";
  glyphs["book-open"]="<path d=\"M12 5v16\"></path>\n  <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"></path>";
  glyphs["key-round"]="<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"></path>\n  <circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"></circle>";
  glyphs["sparkles"]="<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path>\n  <path d=\"M20 2v4\"></path>\n  <path d=\"M22 4h-4\"></path>\n  <circle cx=\"4\" cy=\"20\" r=\"2\"></circle>";
  glyphs["play"]="<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"></path>";
  glyphs["bell"]="<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"></path>\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["user-round"]="<circle cx=\"12\" cy=\"8\" r=\"5\"></circle>\n  <path d=\"M20 21a8 8 0 0 0-16 0\"></path>";
  glyphs["orbit"]="<path d=\"M20.341 6.484A10 10 0 0 1 10.266 21.85\"></path>\n  <path d=\"M3.659 17.516A10 10 0 0 1 13.74 2.152\"></path>\n  <circle cx=\"12\" cy=\"12\" r=\"3\"></circle>\n  <circle cx=\"19\" cy=\"5\" r=\"2\"></circle>\n  <circle cx=\"5\" cy=\"19\" r=\"2\"></circle>";
  glyphs["wand-sparkles"]="<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"></path>\n  <path d=\"m14 7 3 3\"></path>\n  <path d=\"M5 6v4\"></path>\n  <path d=\"M19 14v4\"></path>\n  <path d=\"M10 2v2\"></path>\n  <path d=\"M7 8H3\"></path>\n  <path d=\"M21 16h-4\"></path>\n  <path d=\"M11 3H9\"></path>";
  glyphs["book-open"]="<path d=\"M12 5v16\"></path>\n  <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"></path>";
  glyphs["key-round"]="<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"></path>\n  <circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"></circle>";
  glyphs["sparkles"]="<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path>\n  <path d=\"M20 2v4\"></path>\n  <path d=\"M22 4h-4\"></path>\n  <circle cx=\"4\" cy=\"20\" r=\"2\"></circle>";
  glyphs["play"]="<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"></path>";
  glyphs["bell"]="<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"></path>\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"></path>";
  glyphs["sun"]="<circle cx=\"12\" cy=\"12\" r=\"4\"></circle>\n  <path d=\"M12 2v2\"></path>\n  <path d=\"M12 20v2\"></path>\n  <path d=\"m4.93 4.93 1.41 1.41\"></path>\n  <path d=\"m17.66 17.66 1.41 1.41\"></path>\n  <path d=\"M2 12h2\"></path>\n  <path d=\"M20 12h2\"></path>\n  <path d=\"m6.34 17.66-1.41 1.41\"></path>\n  <path d=\"m19.07 4.93-1.41 1.41\"></path>";
  glyphs["target"]="<circle cx=\"12\" cy=\"12\" r=\"10\"></circle>\n  <circle cx=\"12\" cy=\"12\" r=\"6\"></circle>\n  <circle cx=\"12\" cy=\"12\" r=\"2\"></circle>";
  glyphs["gamepad-2"]="<line x1=\"6\" x2=\"10\" y1=\"11\" y2=\"11\"></line>\n  <line x1=\"8\" x2=\"8\" y1=\"9\" y2=\"13\"></line>\n  <line x1=\"15\" x2=\"15.01\" y1=\"12\" y2=\"12\"></line>\n  <line x1=\"18\" x2=\"18.01\" y1=\"10\" y2=\"10\"></line>\n  <path d=\"M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5\"></path>";
  glyphs["compass"]="<circle cx=\"12\" cy=\"12\" r=\"10\"></circle>\n  <path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"></path>";
  glyphs["gamepad-2"]="<line x1=\"6\" x2=\"10\" y1=\"11\" y2=\"11\"></line>\n  <line x1=\"8\" x2=\"8\" y1=\"9\" y2=\"13\"></line>\n  <line x1=\"15\" x2=\"15.01\" y1=\"12\" y2=\"12\"></line>\n  <line x1=\"18\" x2=\"18.01\" y1=\"10\" y2=\"10\"></line>\n  <path d=\"M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5\"></path>";
  glyphs["sparkles"]="<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path>\n  <path d=\"M20 2v4\"></path>\n  <path d=\"M22 4h-4\"></path>\n  <circle cx=\"4\" cy=\"20\" r=\"2\"></circle>";
  glyphs["gift"]="<path d=\"M12 7v14\"></path>\n  <path d=\"M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\"></path>\n  <path d=\"M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5\"></path>\n  <rect x=\"3\" y=\"7\" width=\"18\" height=\"4\" rx=\"1\"></rect>";
  glyphs["briefcase"]="<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"></path>\n  <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"></rect>";
  glyphs["flag"]="<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["bell"]="<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"></path>\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"></path>";
  glyphs["feather"]="<path d=\"M14.086 18.412A2 2 0 0 1 12.67 19H5v-7.672a2 2 0 0 1 .586-1.414L11.75 3.75a6 6 0 1 1 8.49 8.49z\"></path>\n  <path d=\"M16 8 2 22\"></path>\n  <path d=\"M17.488 15H9\"></path>";
  glyphs["gift"]="<path d=\"M12 7v14\"></path>\n  <path d=\"M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\"></path>\n  <path d=\"M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5\"></path>\n  <rect x=\"3\" y=\"7\" width=\"18\" height=\"4\" rx=\"1\"></rect>";
  glyphs["briefcase"]="<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"></path>\n  <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"></rect>";
  glyphs["flag"]="<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["lock"]="<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"></path>";
  glyphs["info"]='<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>';
  glyphs["shopping-bag"]='<path d="M6 3h12l3 5v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8zM3 8h18M16 12a4 4 0 0 1-8 0"/>';
  glyphs["clock-3"]="<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 6v6h4\" />";
  glyphs["scan"]="<path d=\"M3 7V5a2 2 0 0 1 2-2h2\" /><path d=\"M17 3h2a2 2 0 0 1 2 2v2\" /><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\" /><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\" />";
  // Bank overview icons from the original Lucide demo sprite.
  Object.assign(glyphs,{"chart-pie": "<path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\" />\n  <path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\" />", "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\" />\n  <path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\" />", "chevron-right": "<path d=\"m9 18 6-6-6-6\" />", "arrow-up-right": "<path d=\"M7 7h10v10\" />\n  <path d=\"M7 17 17 7\" />"});
  glyphs["award"]="<path d=\"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526\" />\n  <circle cx=\"12\" cy=\"8\" r=\"6\" />";
  // Exact Lucide wallet entry glyphs from the original demo.
  Object.assign(glyphs,{"arrow-down-left": "<path d=\"M17 7 7 17\" />\n  <path d=\"M17 17H7V7\" />", "arrow-up-right": "<path d=\"M7 7h10v10\" />\n  <path d=\"M7 17 17 7\" />", "inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\" />\n  <path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11\" />"});
  function icon46(name,size=16){
    const wrapper=el("span","icon46");
    wrapper.setAttribute("aria-hidden","true");
    wrapper.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" width="'+size+'" height="'+size+'">'+glyphs[name]+'</svg>';
    return wrapper;
  }
  const economyTabs={economy:"Сводка",treasury:"Казна",taxes:"Налоги",forecast:"Прогноз цен",operations:"Операции"};
  const box=(...items)=>el("div","m46box",...items);
  const stack=(...items)=>el("div","m46stack",...items);
  const row=(...items)=>el("div","m46row",...items);
  const grid=(...items)=>el("div","m46grid",...items);
  const h=t=>el("h3","",t);
  const sub=t=>el("small","",t);
  const fmt=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:4});
  const coin=n=>fmt(n)+" мон.";
  const spark=n=>"✦ "+fmt(n);
    function decorateCurrency46(container){
      if(!document.createTreeWalker)return;
      const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT),texts=[];
      while(walker.nextNode())if(/✦\s*[+−-]?\d/.test(walker.currentNode.nodeValue||""))texts.push(walker.currentNode);
      for(const txt of texts){
        if(txt.parentElement?.closest(".sparkRef46,svg"))continue;
        const parts=txt.nodeValue.split(/(✦)(?=\s*[+−-]?\d)/g),frag=document.createDocumentFragment();
        parts.forEach((v,i)=>{if(i%2){const icon=el("i","sparkRef46","✦");icon.setAttribute("aria-label","Искры");frag.append(icon)}else frag.append(v)});txt.replaceWith(frag);
      }
    }
  const date=n=>new Date(n*1000).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  function btn(label,onClick,disabled=false,cls=""){
    const b=el("button",cls,label);
    b.type="button"; b.disabled=disabled;
    b.addEventListener("click",onClick);
    return b;
  }
  function bar(n,max){
    const p=el("progress");
    p.max=max;p.value=n;p.setAttribute("aria-label",fmt(n)+" из "+fmt(max));return p;
  }
  function field(label, min, max, step=1){
    const i=el("input");
    i.placeholder=label; i.setAttribute("aria-label",label);
    if(min!=null)Object.assign(i,{type:"number",min,max,step,inputMode:"numeric"});
    else i.maxLength=40;
    i.required=true;
    return i;
  }
  window.mountEdition46=(lobby,api,playerName,onNavigate,profile)=>{
    if(!lobby.querySelector(".arc-feature")||window.editionPages46)return;
    const panel=el("main","m46 page46"),header=el("header"),section=el("section","m46body");
    const info=el("div","m46alert"), balance=el("div","m46balance");
    info.setAttribute("role","status");
    panel.setAttribute("aria-label","Разделы Malfoid");
    const close=()=>{if(!busy&&!forced){if(active==="workshop"&&!panel.hidden){if(workshopReturnTop46===null)workshopTop46=panel.scrollTop||0;else workshopTop46=workshopReturnTop46;workshopReturnTop46=null;settleWorkshopMotion46()}window.MalfoidPages?.leave()}};
    const avatar=el("span","m46avatar46",(playerName||"M").slice(0,1).toUpperCase());
    const profileButton=btn(avatar,()=>{if(busy||forced)return;close();lobby.library?.openProfile(()=>lobby.library.journal?.())},false,"m46profile46");profileButton.title="Профиль игрока";profileButton.append(el("span","m46profileName46",playerName||"M"));profileButton.setAttribute("aria-label","Профиль игрока");
    const bell=btn(icon46("bell",18),()=>{if(busy||forced)return;lobby.querySelector(".arc-alerts")?.click()},false,"m46alerts46");bell.setAttribute("aria-label","Уведомления");
    const toolbar=el("div","winterSlot46");
    if(profile?.avatar)Promise.resolve(profile.avatar()).then(blob=>{if(blob){const img=el("img");img.alt="";img.src=URL.createObjectURL(blob);avatar.replaceChildren(img);addEventListener("unload",()=>URL.revokeObjectURL(img.src),{once:true})}}).catch(()=>{});
    header.append(toolbar,profileButton,balance,bell,btn("×",close,false,"m46close"));
    header.lastChild.setAttribute("aria-label","Закрыть");
    const workshopButton=btn("Мастерская",()=>open("workshop"),false,"m46workshop");
    workshopButton.title="Мастерская";
    document.querySelector("#cases-upgrade")?.before(workshopButton);
    const taskBadge=el("small","m46badge");
    const rail=btn("Задания",()=>{onNavigate?.();open("tasks")},false,"m46rail");
    rail.title="Задания";rail.prepend(el("span","","✓"));rail.append(taskBadge);
    document.querySelector('#game-switch [data-game="lobby"]')?.after(rail);
    panel.append(header,info,section);
    panel.hidden=true;
    (document.querySelector("#activity-content")||document.body).append(panel);
    let active="",banner="character",busy=false,forced=false,last,previous=null,mode="daily",bankPage="overview",operationFilter46="all";
    // Retain the actual workshop scene while refreshing its authoritative inventory.
    // A revisit with identical state must not recreate the DOM, restart its animations,
    // reset a filter/selection, or repeat any previous game operation.
    let workshopCache46=null,workshopTop46=0,workshopReturnTop46=null;
    const workshopKey46=s=>JSON.stringify([workshopTab,s.sparks,s.meter,s.used,s.owned,s.list,s.auto,s.history]);
    function settleWorkshopMotion46(){
      const node=workshopCache46?.node;if(!node)return;
      // A finite transition is already logically applied; finish it before parking
      // the scene, rather than letting a canceled CSS animation restart on show.
      for(const animation of node.getAnimations?.({subtree:true})||[]){
        const timing=animation.effect?.getComputedTiming?.();if(timing&&Number.isFinite(timing.endTime))try{animation.finish()}catch{}
      }
      for(const mark of node.querySelectorAll?.(".slidingMark46")||[])mark.classList.remove("slidingMark46");
    }
    panel.addEventListener("scroll",()=>{if(active==="workshop"&&!panel.hidden&&workshopReturnTop46===null)workshopTop46=panel.scrollTop||0});
    let taskClockOffset46=0;
    let bankArchiveOrigin46="savings";
    let folio="",folioLine=0,summonTab="";
    // A slow read may finish after another section has already opened.
    let readEpoch=0;
    const caption=el("h2","pageTitle46");
    const title46=(...items)=>{
      const reopen=caption.querySelector?.("#desktop-menu-reopen46");
      if(reopen)caption.replaceChildren(reopen,...items);
      else caption.replaceChildren(...items);
    };
    let focusTab46=false;
    header.prepend(caption);
    window.editionPages46={open,locked:()=>forced||busy,rail,panel};
    let cardIndex=0,skip=false,timer;
    panel.addEventListener("close",()=>{if(panel.hidden){if(active==="workshop")settleWorkshopMotion46();readEpoch++;stopReveal();forced=false;section.inert=false;panel.removeAttribute("aria-busy")}});
    function open(key,view=""){
      if(active==="workshop"&&!panel.hidden){if(workshopReturnTop46===null)workshopTop46=panel.scrollTop||0;if(key!=="workshop"){workshopReturnTop46=null;settleWorkshopMotion46()}}
      const route=view==="marketLedger"?"economy":view==="fund"&&key==="bank"?"bank":view||key;
      if(window.MalfoidPages){
        if(busy||forced)return;
        window.MalfoidPages.present(panel,route);
      }
      if(busy||forced)return;
      panel.hidden=false;
      active=key;study="";summonTab="";folio=view==="characters"?"portrait":"";
      if(key==="bank"){bankPage=view==="marketLedger"?"operations":view==="economy"?"economy":view==="fund"?"fund":"overview";operationFilter46=view==="marketLedger"?"market":"all";}
      panel.dataset.route=route;
      if(key==="workshop"){panel.dataset.currency46="spark";balance.replaceChildren(el("b","sparkBalance46",workshopCache46?spark(workshopCache46.sparks):"—"));decorateCurrency46(balance);}
      title46(tabs[key]);
      focusTab46=false;
      panel.dataset.folio="";
      if(key==="workshop"){
        const cached=workshopCache46&&(!previous||previous.section===key)?workshopCache46.node:null;
        if(cached){workshopReturnTop46=workshopTop46;if(section.children[0]!==cached)section.replaceChildren(cached);panel.scrollTop=workshopReturnTop46;}
        else{workshopReturnTop46=null;section.replaceChildren(el("div","workshopPage46 m46stack",workshopNav46(),sub("Загружаем…")));panel.scrollTop=0;}
        syncCollectionGutter46();
      }else{workshopReturnTop46=null;section.replaceChildren(sub("Загружаем…"));panel.scrollTop=0;}
      send("state");
    }
    function fail(t){info.textContent=t}
    function confirmAction(t,action){
      if(active==="summon"&&folio){const dialog=el("dialog","folioConfirm46"),cancel=btn("Отмена",()=>dialog.close()),yes=btn("Подтвердить",()=>{dialog.close();action()},false,"major");dialog.append(h("Подтверждение"),sub(t),row(cancel,yes));document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();cancel.focus();return;}
      info.replaceChildren(row(t,btn("Отмена",()=>fail("")),btn("Подтвердить",action,false,"major")));
      panel.scrollTop=0;
      info.querySelector("button")?.focus();
    }
    async function send(action,fields={},retry=null,refreshNotice=""){
      let refreshTaskClaim=false;
      if(busy)return;
      const body=retry||{section:active,action,...(active==="summon"?{banner}:{}),...fields};
      if(previous && !retry){
        if(previous.section!==active||action!=="state")return showRetry();
      }
      if(!retry&&action!=="state")body.request_id=crypto.randomUUID();
      const epoch=++readEpoch;
      busy=body.action!=="state"; info.replaceChildren(); section.inert=true;
      panel.setAttribute("aria-busy","true");
      try{
        const response=await api("api/edition46",body);
        if(epoch!==readEpoch||panel.hidden)return;
        const beforeCollect=body.action==="collect"&&body.section==="summon"?last:null;
        last=response;
        if(body.section==="tasks"&&Number.isFinite(last.server_now))taskClockOffset46=last.server_now-Date.now()/1000;
        if(refreshNotice)info.textContent=refreshNotice;
        if(retry) previous=null;
        const discoveries=(last.discoveries||[]).map(d=>"Первая находка · "+d.name+"  +"+coin(d.coins)+"  +"+fmt(d.xp)+" XP");
        const notices=last.notices||[];
        const taskReward=body.section==="tasks"&&["work","daily"].includes(body.action);
        if(body.banner)banner=body.banner;
        // A task claim may also settle achievements or first discoveries. All
        // successful claim messages belong in ONE bottom toast, never the header.
        if(taskReward){
          const detail=[...new Set([...discoveries,...notices])];
          if(last.earned||detail.length)showCollected46(last.earned?(body.action==="daily"?"+":"")+coin(last.earned):"",last.earned?(body.action==="daily"?"Бонус дня · ":"За работу получено "):"Награды получены",detail);
        }else{
          if(discoveries.length)info.append(el("div","m46notice",discoveries.join("  /  ")));
          for(const text of notices)info.append(el("div","m46notice",text));
        }
        if(notices.length||discoveries.length){
          balance.classList.remove("rewarded");void balance.offsetWidth;balance.classList.add("rewarded");
        }
        if(beforeCollect){
          const addedCoins=Number(last.coins)-Number(beforeCollect.coins),addedSparks=Number(last.sparks)-Number(beforeCollect.sparks);
          const amounts=[];
          if(addedCoins>0)amounts.push(el("span","collectedCoinValue46",coin(addedCoins)));
          if(addedCoins>0&&addedSparks>0)amounts.push(" и ");
          if(addedSparks>0){const icon=el("i","sparkRef46","✦");icon.setAttribute("aria-label","Искры");amounts.push(el("span","collectedSpark46",icon,el("span","collectedSparkValue46",fmt(addedSparks))))}
          if(amounts.length)showCollected46(el("span","collectedCurrency46",...amounts));
        }
        if(active==="tasks"&&last.list){
          const pending=last.list.some(x=>!x.done)||(last.special?.active&&!last.special?.done);
          rail.dataset.attention46=String(!!pending);
          taskBadge.hidden=true;taskBadge.textContent="";
        }
        balance.replaceChildren(el("b","coinBalance46",fmt(last.coins)),el("b","sparkBalance46",spark(last.sparks)));decorateCurrency46(balance);
        if(last.draws?.length)beginBatch();
        else render();
        if(previous)showRetry();
        if(body.action!=="state"||last.notices?.length||last.discoveries?.length)void lobby.library?.player?.sync?.();
      }catch(error){
        if(epoch!==readEpoch)return;
        if(body.section==="workshop"&&body.action==="state")workshopReturnTop46=null;
        if(body.action!=="state"&&(!error.status||error.status>=500)){
          previous=body; showRetry();
        }else{
          if(retry)previous=null;
          fail(error.message);
          // The slash command and miniapp share one entitlement. A concurrent claim can
          // leave this card stale; fetch the server result rather than retrying a payment.
          if(body.section==="tasks"&&["daily","work"].includes(body.action)&&error.status===409){
            refreshTaskClaim=true;refreshNotice=error.message;
          }else if(action==="state"||retry)section.replaceChildren(btn("Обновить",()=>send("state")));
        }
      }finally{
        if(epoch===readEpoch){
          busy=false; section.inert=false;
          panel.removeAttribute("aria-busy");
        }
      }
      if(refreshTaskClaim&&epoch===readEpoch&&active==="tasks"&&!panel.hidden)await send("state",{},null,refreshNotice);
    }
    function showRetry(){
      info.replaceChildren(row("Операция в разделе «"+tabs[previous.section]+"» ещё не подтверждена.",
        btn("Проверить операцию",()=>{
          active=previous.section;
          send(previous.action,{},previous);
        })));
    }
    function render(){
      const fn={tasks,bank,summon,workshop}[active];
      const inFolio=active==="summon"&&!!folio;
      const previousRoute=panel.dataset.route;
      const previousFolio=panel.dataset.folio||"";
      const tabSelector=".taskTabs46,.financeTabs46";
      const oldTabs=section.querySelector?.(tabSelector),oldSelection=oldTabs?.getBoundingClientRect?selection46(oldTabs):null;
      const oldFocus=oldTabs?.contains?.(document.activeElement)||focusTab46;
      focusTab46=false;
      const previousTop=panel.scrollTop||0;
      panel.dataset.folio=inFolio?folio:"";
      const route=inFolio?"characters":active==="bank"&&Object.hasOwn(economyTabs,bankPage)?"economy":active;
      const sameView=previousRoute===route&&previousFolio===panel.dataset.folio;
      if(inFolio)title46(icon46("orbit",22),folio==="wand"?"Палочка Малфоид":"Малфоид");
      else title46(route==="economy"?"Экономика":active==="bank"?"Банк":active==="tasks"&&mode==="special"?"Поручение":({summon:"Призыв"})[route]||tabs[active]);
      panel.dataset.route=route;
      panel.dataset.currency46=["tasks","summon","workshop"].includes(route)&&!inFolio?"spark":inFolio?"both":"coin";
      balance.replaceChildren(el("b","coinBalance46",fmt(last.coins)),el("b","sparkBalance46",spark(last.sparks)));decorateCurrency46(balance);
      window.MalfoidPages?.highlight(route);
      if(active==="workshop"){
        const key=workshopKey46(last);
        // Only reuse the scene after a successful matching server read. If eligibility,
        // balance, meter, history, or settings changed, redraw from the fresh response.
        if(!workshopCache46||workshopCache46.key!==key){
          const node=workshop(last);workshopCache46={key,node,sparks:last.sparks};
        }
        if(section.children[0]!==workshopCache46.node){section.replaceChildren(workshopCache46.node);decorateCurrency46(section);}
      }else{section.replaceChildren(inFolio?folioContent(last):fn(last));decorateCurrency46(section);}
      // Workshop shares the collection rail with the document-scrolling zoo.
      // Compensate a classic OS scrollbar inside this fixed pane, not on phones
      // with overlay scrollbars (where the measured gutter is zero).
      syncCollectionGutter46();
      if(active==="workshop"&&workshopReturnTop46!==null){
        const top=workshopReturnTop46;panel.scrollTop=top;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          if(active!=="workshop"||panel.hidden||workshopReturnTop46!==top)return;
          panel.scrollTop=top;workshopTop46=panel.scrollTop||0;workshopReturnTop46=null;
        }));
      }else panel.scrollTop=sameView?previousTop:0;
      // Keep the shared chrome still. After a tab state change animate the selected
      // pill and only the newly rendered body, using the same-family reference fade.
      const nextTabs=section.querySelector?.(tabSelector);
      if(!nextTabs)return;
      if(sameView&&oldSelection)nextTabs.scrollLeft=oldSelection.scroll;
      const chosen=nextTabs.querySelector(".current,.sel");
      if(chosen&&nextTabs.scrollWidth>nextTabs.clientWidth+1&&chosen.getBoundingClientRect){
        const frame=nextTabs.getBoundingClientRect(),selected=chosen.getBoundingClientRect();
        if(selected.left<frame.left+3||selected.right>frame.right-3)nextTabs.scrollLeft+=selected.left-frame.left-(nextTabs.clientWidth-selected.width)/2;
      }
      if(sameView&&oldSelection){
        const dir=glide(nextTabs,oldSelection);
        if(dir&&!motionOff46()){
          const anchor=nextTabs.closest?.(".summonNav46")||nextTabs;
          for(let content=anchor.nextElementSibling;content;content=content.nextElementSibling){
            if(content.matches?.(".actions,.note,.strip"))continue;
            content.animate?.([{opacity:.78},{opacity:1}],{duration:155,easing:"cubic-bezier(.19,.85,.25,1)"});
          }
        }
      }
      if(oldFocus&&chosen){
        if(section.inert)requestAnimationFrame(()=>{if(chosen.isConnected&&!section.inert)chosen.focus?.({preventScroll:true})});
        else chosen.focus?.({preventScroll:true});
      }
    }
    function syncCollectionGutter46(){
      if(panel.dataset.route!=="workshop"||panel.hidden||!panel.style?.setProperty)return;
      const gap=Math.max(0,(panel.offsetWidth||0)-(panel.clientWidth||0));
      panel.style.setProperty("--collectionScrollGap46",gap+"px");
    }
    if(typeof window.addEventListener==="function")window.addEventListener("resize",syncCollectionGutter46);
    const motionOff46=()=>!!window.gameReduced||matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Studio/motion46.js — same selection measurements and pill easing.
function selection46(parent){
 if(!parent)return null
 const active=parent.querySelector('.sel,.current')
 if(!active)return null
 const frame=parent.getBoundingClientRect(),pill=active.getBoundingClientRect()
 return {index:Array.from(parent.children).indexOf(active),x:pill.left-frame.left,y:pill.top-frame.top,width:pill.width,height:pill.height,scroll:parent.scrollLeft}
}
 function glide(host,past){
  const reduce=motionOff46()
  const next=selection46(host)
  if(!next||!past||next.index===past.index||!past.width||!next.width)return 0
  if(!reduce){
   const el=host.querySelector('.sel,.current')
   const dx=Math.round(past.x-next.x),dy=Math.round(past.y-next.y)
   el.style.setProperty('--from46','translate('+dx+'px,'+dy+'px) scale('+(past.width/next.width)+','+(past.height/next.height)+')')
   el.classList.add('slidingMark46')
   el.addEventListener('animationend',e=>{if(e.animationName==='slideMark46')el.classList.remove('slidingMark46')})
  }
  return Math.sign(next.index-past.index)
 }
    function switching(entries,key,set){
      const finance=active==="bank";
      const icons={overview:"layout-dashboard",goals:"target",savings:"piggy-bank",credit:"hand-coins",score:"gauge",bonds:"scroll-text",fund:"building-2",policy:"landmark",ranks:"users",economy:"chart-no-axes-combined",treasury:"landmark",taxes:"calculator",archive:"history",forecast:"trending-up",operations:"history"};
      const tabs=el("div",finance?"financeTabs46":"taskTabs46");
      for(const [v,n] of Object.entries(entries)){
        const b=btn(n,()=>{
          if(key===v)return;
          focusTab46=true;
          fail("");set(v);render();
        },false,"bt"+(key===v?" current":""));
        if(finance)b.prepend(icon46(icons[v]));
        b.setAttribute("aria-pressed",String(key===v));
        tabs.append(b);
      }
      return tabs;
    }
    let study="",pick="",workshopTab="recycle";
    const moscow46=t=>Number.isFinite(t)?new Date(t*1000).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Moscow"})+" МСК":"—";
        function readLibraryStory46(allowed,page=0){
          if(!allowed)return;
           const stories=[
  ['Второй почерк','После полуночи на полях учебника проступила поправка. Малфоид обмакнула перо и приписала снизу, что автору стоило бы повторить третью главу.','Утром её ждал ответ. «Я как раз её пишу». Под строчкой стояла дата двухсотлетней давности. Малфоид заказала у библиотекаря чистую тетрадь. В оглавлении следующего издания ей хотелось увидеть и свою фамилию.'],
  ['Где зимуют закладки','В первый снег из старых книг вылетели разноцветные ласточки. К утру они свили гнездо из читательских билетов прямо на люстре. Дежурный предложил лестницу. Малфоид велела принести самый скучный справочник в академии.','Она читала вслух сорок минут. Когда последняя ласточка уснула между страницами, Малфоид осторожно прикрыла переплёт. Весной она оставила справочник на открытом окне.'],
  ['Терновник','У серебряной змеи на рукояти палочки была одна дурная привычка. Стоило хозяйке соврать, как змея поворачивала голову и тихонько звякала о камень.','«Я просто забыла здесь перчатки», — сказала Малфоид первокурснику, который один сидел над пересдачей. Раздался звон. Малфоид вздохнула, села рядом и раскрыла учебник. «Ладно. Показывай, где застрял».']
 ]
          const [title,a,b]=stories[page],dialog=financeDialog46("Читальный зал",[el("div","libraryScene46",icon46("book-open",22),el("b","","Рассказ "+(page+1)+" из 3")),el("div","libraryStory46",h(title),el("p","",a),el("p","",b)),row(btn("Назад",()=>{dialog.close();readLibraryStory46(allowed,page-1)},page===0,"bt"),btn(page===2?"К первой истории":"Следующий рассказ",()=>{dialog.close();readLibraryStory46(allowed,page===2?0:page+1)},false,"major"))]);
        }
    function financeDialog46(title,contents,label,commit){
      const dialog=el("dialog","financeDialog46"),form=el("form","m46stack");
      dialog.setAttribute("aria-label",title);
      const dismiss=()=>{dialog.close?.();dialog.remove()};
      const submit=()=>{
        if(!form.reportValidity?.()&&form.reportValidity)return;
        if(commit?.()!==false)dismiss();
      };
      form.onsubmit=e=>{e.preventDefault();submit()};
      form.append(h(title),...contents,row(btn(commit?"Отмена":"Закрыть",dismiss),commit?btn(label,submit,false,"major"):""));
      dialog.onclose=()=>dialog.remove();
      dialog.append(form);section.append(dialog);dialog.showModal();
      return dialog;
    }
    function taskRoute(r,lessonOnly=false){
      const destination={look:"shop",period:"exchange",species:"cases",words:"words",poker:"poker",summon:"summon"}[r.route];
      if(destination&&!lessonOnly){
        const target=document.querySelector('.ready46 [data-route46="'+destination+'"]')||document.querySelector('#game-switch [data-game="'+destination+'"]');
        if(target){close();target.click()}
        else if(destination==="summon")open("summon");
        else fail("Раздел сейчас недоступен.");
        return;
      }
      if(r.route==="bonus"&&!last.bonus)return send("daily");
      mode=r.route==="weekly"?"week":"daily";
      study=["look","period","species"].includes(r.route)?r.route:"";
      pick="";render();
    }
    function lesson(s){
      const kind=study,seen=s.seen[kind]||[],goal=s.list.find(r=>!r.weekly&&r.route===kind);
      if(!goal){study="";return tasks(s)}
      const choices=kind==="species"?s.catalog.map(p=>[p.key,p.name,p]):
        kind==="period"?s.periods.map(p=>[String(p.days),p.days+" дней",p]):
        [["night","Полярная ночь"],["library","Читальный зал"],["campus","Академия"]];
      const select=item=>{pick=item;if(seen.includes(item)||goal.done)render();else send("view",{period:goal.period,kind,item})};
      const current=choices.find(([id])=>id===pick);
      const part=stack(row(btn("‹  К заданиям",()=>{study="";render()}),goal.done?"✓ Искры начислены":goal.n+" / "+goal.target),h(goal.title),bar(goal.n,goal.target));
      const preview=box(sub("Выбери "+({look:"баннер для примерки",species:"питомца, чтобы узнать его доход",period:"период для сравнения"})[kind]));
      if(current){
        const [id,name,obj]=current;
        if(kind==="period")preview.replaceChildren(h("За "+name),row("Поступления",coin(obj.plus)),row("Расходы",coin(obj.minus)),sub("По записям разделов обновления в игровых монетах."));
        else if(kind==="species"){
          const pet=el("img","m46pet");pet.src="static/pets/"+id+".webp";pet.alt=name;
          preview.replaceChildren(row(stack(h(name),sub("Уровень 1"),coin(obj.income)+" в час"),pet));
        }else{
          preview.className="m46hero library";
          preview.style.setProperty("--art",'url("static/'+(id==="night"?"stills":id+"46")+'.webp")');
          preview.style.setProperty("--slice",id==="campus"?"0%":"33.333%");
          preview.replaceChildren(h(playerName||"Мой профиль"),sub("Примерка · "+name));
        }
      }
      part.append(preview,el("div","m46options",...choices.map(([id,n])=>btn((seen.includes(id)?"✓ ":"")+n,()=>select(id),false,pick===id?"chosen":""))));
      return part;
    }
    function tasks(s){
      if(study)return lesson(s);
      const weekly=mode==="week",special=mode==="special";
      const items=s.list.filter(r=>r.weekly===weekly);
      const left=Math.max(0,s.limit-items.filter(r=>r.swapped).length);
      const count=items.filter(r=>r.done).length;
      const ready=Number.isFinite(s.work)&&s.work<=Date.now()/1000+taskClockOffset46;
      const a=s.special;
      const head=special?(a.done?"Поручение выполнено":a.active?"Поручение Малфоид":"Следующее поручение"):weekly?"Задания недели":"Задания дня";
      const n=special?a.n:count,max=special?a.target:items.length;
      const div=(cls,...content)=>el("div",cls,...content);
      const dial=div("taskDial46",div("dialCore46",icon46(special?"feather":weekly?"calendar-range":"sun",22),el("b","",n+" / "+max)));
      dial.style.setProperty("--fill",100*Math.min(n/(max||1),1)+"%");
      const reward= special?coin(a.coins)+" · +"+fmt(a.xp)+" XP":
        spark(items.reduce((sum,r)=>sum+(r.done?r.reward:0),0))+" / "+fmt(items.reduce((sum,r)=>sum+r.reward,0));
      const stamp=special&&!a.active?"Следующее поручение · "+moscow46(a.next):special?"Активно до понедельника · "+moscow46(a.until):weekly?"Обновление в понедельник в 00:00 МСК":"Обновление в 00:00 МСК";
      const main=div("taskMain46",div("taskHero46",dial,div("taskSummary46",sub(stamp),el("h2","",head),el("b","",reward))));
      if(special){
        const face=el("img","face");
        face.src="static/smirk46.webp";face.alt="Малфоид";
        main.append(div("assignment46",face,stack(sub("Раз в две недели"),h(a.title||head),bar(a.n,a.target),
          sub(a.done?"Монеты и опыт начислены.":a.active?"Выполни цель за первую неделю. Награда поступит автоматически.":"Следующее поручение · "+moscow46(a.next)),
          row("Выполнено поручений",el("b","",fmt(a.total))),sub("За четыре поручения открывается титул «Поверенный Малфоид»."),
          btn(a.active&&!a.done?"Перейти к заданию":"К ежедневным заданиям",()=>taskRoute({route:a.active&&!a.done?a.route:"daily"}),false,"major"))));
      }else{
        const list=div("taskList46",row(sub("Искры начисляются автоматически"),sub("Осталось замен · "+left)));
        for(const r of items){
          const params={slot:r.slot,period:r.period,task:r.task},more=r.next;
          const actions=div("taskActions46");
          if(r.done)actions.append(el("b","green","✓ Начислено"));
          else{
            actions.append(btn("↻ Заменить",()=>financeDialog46("Заменить задание?",[
              sub("Вместо «"+r.title+"»"),el("b","",more.title),bar(Math.min(more.n,more.target),more.target),
              sub(Math.min(more.n,more.target)+" / "+more.target),sub("Награда останется прежней.")],
              "Заменить",()=>send("swap",params)),r.swapped||!left||!more,"bt swapTask46"));
            if(!weekly&&["look","period","species"].includes(r.route))
              actions.append(btn("Выполнить",()=>taskRoute(r,true)));
            if(r.route==="words"&&!weekly)actions.append(btn("К покеру",()=>taskRoute({route:"poker"})));
            actions.append(btn(({words:"К слову",poker:"К покеру",look:"В магазин",period:"На биржу",species:"В зверушник",today:"К заданиям",bonus:s.bonus?"К заданиям":"Забрать бонус"})[r.route]||"Перейти",()=>taskRoute(r),false,"major"));
          }
          const label=(weekly?["Регулярность","Игра","Разнообразие"]:["Основное","Практика","Исследование"])[r.slot];
          const value=r.done?r.target:Math.min(r.n,r.target);
          list.append(div("taskRow46"+(r.done?" taskDone46":""),div("taskIcon46",icon46(r.done?"check":["target","gamepad-2","compass"][r.slot],23)),
            div("taskText46",sub(label),el("b","",r.title),div("taskProgress46",bar(value,r.target),sub(value+" / "+r.target))),
            div("taskAmount46","✦ +"+fmt(r.reward)),actions));
        }
        const quick=(icon,label,route)=>{const b=btn(label,()=>taskRoute({route}),false,"bt mini");b.prepend(icon46(icon));return b};
        list.append(div("taskLinks46",quick("gamepad-2","Тренировка","poker"),quick("sparkles","К призывам","summon")));
        main.append(list);
      }
      const milestones=div("milestones46",row(h("Полные дни"),el("b","milestoneCount46",fmt(s.full))),sub("Выполни все три задания дня. Пропуски не обнуляют счётчик."));
      const next=s.milestones.find(([days])=>s.full<days);
      for(const [days,amount,style] of s.milestones){
        const reached=s.full>=days,upcoming=days===next?.[0];
        milestones.append(div("milestone46"+(reached?" reached46":upcoming?" upcoming46":""),icon46(reached?"circle-check":upcoming?"flag":"lock"),
          div("goalName46",el("b","",days+" "+(days%100>=11&&days%100<=14?"дней":days%10===1?"день":days%10>=2&&days%10<=4?"дня":"дней")),style?sub(({Рассвет:"Рамка «Рассвет»","Полярная ночь":"Баннер «Полярная ночь»",Безупречный:"Титул «Безупречный»"})[style]||style):""),el("b","milestoneReward46",el("i","bankCoin46"),fmt(amount))));
      }
      const dailyBase=Number.isFinite(s.daily_base)?fmt(s.daily_base):null;
      const workRange=Array.isArray(s.work_range)?s.work_range.map(fmt).join("–"):null;
      const remainingWork=()=>Number.isFinite(s.work)?Math.max(0,Math.ceil(s.work-Date.now()/1000-taskClockOffset46)):null;
      const workLabel=()=>{const sec=remainingWork();return sec===null?"Подработка недоступна":sec?"Через "+[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,"0")).join(":"):"Забрать /work"};
      const workButton=btn(workLabel(),()=>send("work"),!ready,"bt ok major workClaim46");
      if(!ready&&Number.isFinite(s.work)){
        const tick=()=>{
          if(!workButton.isConnected||panel.hidden||active!=="tasks")return;
          const sec=remainingWork();workButton.textContent=workLabel();
          workButton.disabled=sec!==0||busy;
          if(sec||busy)setTimeout(tick,1000);
        };
        setTimeout(tick,1000);
      }
      const workMoney=el("b","workMoney46",el("i","bankCoin46"),workRange||"—");
      const bonusText=Number.isFinite(s.work_bonus)?"+"+fmt(s.work_bonus)+" за активность":"Бонус рассчитывается сервером";
      const workHeader=row(icon46("briefcase",23),stack(h("Подработка · /work"),sub(Number.isFinite(s.work_cooldown)?"Раз в "+fmt(s.work_cooldown/3600)+" часов":"Общий таймер с /work")));
      const slip=s.work_last&&typeof s.work_last.job==="string"&&Number.isFinite(s.work_last.total)?div("workSlip46",sub(s.work_last.job),el("b","", "+"+fmt(s.work_last.total))):null;
      const rail=div("taskRail46",
        div("dailyBonus46",row(icon46("gift",24),stack(h("Бонус дня"),sub("Общий с командой /daily"))),btn(s.bonus===true?"Бонус получен":s.bonus!==false?"Обновить":dailyBase?"Забрать · "+dailyBase+" базовых монет":"Забрать бонус",()=>send(s.bonus===false?"daily":"state"),s.bonus===true,"bt ok major")),
        div("dailyBonus46 workCard46",workHeader,div("workRate46",workMoney,el("b","green",bonusText)),
          sub("За каждые 140 монет от сбора дохода и продажи питомцев за 7 дней даётся ещё 1 монета. Максимум +100."),
          ...(slip?[slip]:[]),workButton),milestones);
      return div("tasksPage46 m46stack",switching({daily:"На сегодня",week:"На неделю",special:"Поручение"},mode,v=>mode=v),div("taskLayout46",main,rail));
    }
    function workshopNav46(){
      return el("nav","collectionNav46",...[ ["Кейсы","cases-home"],["Склад","cases-warehouse-tab"],["Альбом","cases-album-tab"],["Мастерская",null],["Апгрейдер","cases-upgrade"],["Контракт","cases-contract"] ].map(([label,id])=>{
        const b=btn(label,()=>{if(!id)return;close();document.querySelector('[data-route46="cases"]')?.click();document.getElementById(id)?.click()},false,id?"":"chosen");
        if(!id)b.setAttribute("aria-current","page");return b;
      }));
    }
    function workshop(s){
      // Keep the same real navigation DOM during loading and subsequent refreshes.
      const nav=section.querySelector?.(".collectionNav46")||workshopNav46();
      const tabs=switching({recycle:"Разбор",history:"История"},workshopTab,v=>workshopTab=v);
      tabs.classList.add("workshopTabs46");
      const rarityNames={common:"Обычный",rare:"Редкий",epic:"Эпический",legendary:"Легендарный",mythic:"Мифический",secret:"Секретный",beyond:"Запредельный"};
      const rarityFor=p=>p.rarity||Object.keys(rarityNames)[[1,3,8,25,100,1000,5000].indexOf(p.gain)]||"common";
      const titleFor=p=>p.title.charAt(0).toLocaleUpperCase("ru-RU")+p.title.slice(1);
      function help(){
        const dialog=el("dialog","workshopHelp46",box(row(h("Как получить Искры"),btn("Закрыть",()=>dialog.close())),sub("Искры начисляются за задания, разбор доступных копий и доход персонажа. Каждые 100% шкалы дают одну Искру; остаток сохраняется."),sub("Обычная · 1%, редкая · 3%, эпическая · 8%, легендарная · 25%, мифическая · 100%, секретная · 1000%, запредельная · 5000%. Лимит — 60 Искр в неделю.")));
        document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();
      }
      const spend=btn(row(icon46("shopping-bag"),"Потратить Искры"),()=>{close();lobby.library?.openProfile(()=>lobby.library.journal?.(),3,5)});
      const how=btn(row(icon46("info"),"Как получить"),help);how.setAttribute("aria-label","Как получить");
      const auto=btn("Авторазбор",()=>{
        const cfg=s.auto||{rarities:[],keep:1,keeps:{}};
        const picks=["common","rare","epic"].map(key=>{
          const input=el("input");input.type="checkbox";input.checked=cfg.rarities.includes(key);input.value=key;
          return {input,label:el("label","m46row",input,rarityNames[key])};
        });
        const keep=field("Оставлять копий каждого вида",1,10);keep.value=cfg.keep||1;
        const dialog=el("dialog","workshopHelp46 workshopAuto46");
        dialog.append(box(row(h("Авторазбор"),btn("Закрыть",()=>dialog.close())),sub("После открытия кейса лишние новые копии выбранных редкостей разбираются автоматически. Избранные, активные, занятые и последние экземпляры защищены."),...picks.map(p=>p.label),el("label","m46stack",sub("Сохранять экземпляров каждого вида"),keep),btn("Сохранить",()=>{if(!keep.reportValidity())return;dialog.close();send("auto",{auto:{rarities:picks.filter(p=>p.input.checked).map(p=>p.input.value),keep:keep.valueAsNumber,keeps:cfg.keeps||{}}})},false,"major")));
        document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();
      },!s.auto);auto.setAttribute("aria-pressed",String(Boolean(s.auto?.rarities?.length)));
      const meter=el("div","m46box workshopMeter46",
        el("div","m46row workshopMeterHead46",row(el("i","sparkRef46","✦"),el("strong","workshopBalance46",fmt(s.sparks)),el("b","","Искры")),el("div","workshopMeterActions46",spend,how,auto)),
        row(el("b","",s.used>=60?"Лимит недели исчерпан":"Шкала Искры"),el("b","",fmt(s.meter)+" / 100%")),bar(s.meter,100),row(sub(s.used>=60?"Лимит обновится в понедельник в 00:00 МСК.":"Ещё "+(100-s.meter)+"% до следующей Искры. Остаток сохранится."),el("b","","За неделю · "+s.used+" / 60")));
      if(workshopTab==="history"){
        const rows=(s.history||[]).map(r=>row(stack(h(r.title+" · Ур. "+r.level),
          sub(date(r.at)+" · Шкала "+r.prior+"% → "+((r.prior+r.gain)%100)+"%")),
          el("b","",r.paid?spark("+"+r.paid):"+"+r.gain+"%")));
        return el("div","m46stack workshopPage46",nav,tabs,meter,box(h("История мастерской"),...(rows.length?rows:[sub("Пока нет записей о разборе.")])));
      }
      const list=s.list||[],selected=new Set();let sorting=false;
      const rarity=el("select"),level=el("select"),species=el("select"),cards=el("div","workshopGrid46"),selection=el("div","m46box workshopSelection46");
      rarity.setAttribute("aria-label","Редкость питомца");rarity.add(new Option("Все редкости",""));
      for(const [key,name] of Object.entries(rarityNames))rarity.add(new Option(name,key));
      level.setAttribute("aria-label","Уровень питомца");level.add(new Option("Любой уровень",""));
      for(const value of [...new Set(list.map(p=>p.level))].sort((a,b)=>a-b))level.add(new Option("Уровень "+value,String(value)));
      species.setAttribute("aria-label","Вид питомца");species.add(new Option("Все виды",""));
      for(const p of [...new Map(list.map(p=>[p.key,p])).values()].sort((a,b)=>titleFor(a).localeCompare(titleFor(b),"ru")))species.add(new Option(titleFor(p),p.key));
      const sort=btn("По выходу",()=>{sorting=!sorting;sort.setAttribute("aria-pressed",String(sorting));draw()});sort.setAttribute("aria-pressed","false");
      const visible=()=>list.filter(p=>(!rarity.value||rarityFor(p)===rarity.value)&&(!level.value||String(p.level)===level.value)&&(!species.value||p.key===species.value)).sort((a,b)=>sorting?b.gain-a.gain:0);
      const picked=()=>visible().filter(p=>selected.has(p.id));
      function choose(p){
        const had=selected.has(p.id);
        if(p.gain>=1000||picked().some(x=>x.gain>=1000))selected.clear();
        if(had)selected.delete(p.id);else selected.add(p.id);
        draw();
      }
      function suggest(){
        // Bounded knapsack over no more than 100 points: minimum potential income lost.
        const need=100-s.meter;if(s.used>=60){fail("Недельный лимит исчерпан.");return;}
        const best=new Map([[0,{cost:0,ids:[]}]]);
        for(const p of visible().filter(p=>p.level===1&&p.gain<=25&&Number.isFinite(p.income))){
          for(const [gain,state] of [...best]){
            const next=Math.min(need,gain+p.gain),cost=state.cost+p.income;
            if(!best.has(next)||cost<best.get(next).cost)best.set(next,{cost,ids:[...state.ids,p.id]});
          }
        }
        if(!best.has(need)){fail("Недостаточно свободных копий 1-го уровня до легендарной включительно.");return;}
        selected.clear();for(const id of best.get(need).ids)selected.add(id);fail("");draw();
      }
      const recommend=btn("Подобрать на Искру",suggest),all=btn("Выбрать все",()=>{selected.clear();for(const p of visible().filter(p=>p.gain<1000))selected.add(p.id);draw()});
      function draw(){
        const shown=visible();for(const id of [...selected])if(!shown.some(p=>p.id===id))selected.delete(id);
        cards.replaceChildren(...shown.map(p=>{
          const desc="Ур. "+p.level+" · "+(p.gain<100?"+"+p.gain+"% шкалы":p.gain/100+" Искр");
          const art=window.MalfoidRelic46?.isRare(p.key)?window.MalfoidRelic46.art(p.key,{size:80}):null;
          const img=art||el("img","workshopPetArt46");
          if(!art){img.alt="";if(/^[a-z0-9_]+$/.test(p.key))img.src="static/pets/"+p.key+".webp";img.onerror=()=>img.hidden=true;}
          const b=btn(el("div","workshopCardContent46",img,el("b","",titleFor(p)),sub(desc)),()=>choose(p),false,"workshopPet46"+(selected.has(p.id)?" chosen":""));
          b.setAttribute("aria-label",titleFor(p)+", "+desc);b.setAttribute("aria-pressed",String(selected.has(p.id)));return b;
        }));
        if(!shown.length)cards.append(box(s.list?.length?"Нет подходящих копий":"На складе нет доступных копий.",sub("Доступны только неактивные дубликаты без ограничений на передачу.")));
        const picks=picked(),gain=picks.reduce((n,p)=>n+p.gain,0),earned=Math.floor((s.meter+gain)/100),limit=s.used+earned>60;
        const lost=picks.reduce((n,p)=>n+(p.income||0),0),sale=picks.reduce((n,p)=>n+(p.value||0),0),remaining=Number.isFinite(s.owned)?fmt(s.owned-picks.length):"—";
        const label=limit?"Выше недельного лимита":!gain?"Разобрать":earned?"Разобрать · "+earned+" Искр":"Заполнить шкалу · +"+gain+"%";
        const check=btn(label,()=>confirmAction("Разобрать копии ("+picks.length+")? Отменить нельзя. "+earned+" Искр, остаток шкалы "+((s.meter+gain)%100)+"%.",()=>send("recycle_batch",{items:picks.map(({id,key,level})=>({id,key,level}))})),!gain||limit||picks.length>100,"major");
        selection.replaceChildren(row(h("Выбрано · "+picks.length),el("b","",gain?"+"+gain+"% шкалы · "+earned+" Искр":"")),sub("Останется "+remaining+" · Потеря "+fmt(lost)+"/ч · Продажа вместо разбора "+fmt(sale)),check);
      }
      rarity.onchange=level.onchange=species.onchange=draw;draw();
      return el("div","m46stack workshopPage46",nav,tabs,meter,el("div","workshopFilters46",rarity,level,species,sort,recommend,all),sub("Последние экземпляры, избранные, активные и занятые защищены. Секретные и выше — строго по одному."),cards,selection);
    }
    const percent=n=>fmt(n/100)+"%";
    function schedule(rows){
      return el("div","m46plan",...rows.map((r,i)=>row(stack(sub("Платёж "+(i+1)),el("b","",moscow46(r.due))),
        stack(el("b","",coin(r.n)),sub(fmt(r.base)+" долг + "+fmt(r.int)+" проценты")))));
    }
    function credit(s){
      const c=s.credit, l=c.loan, q=s.quote;
      const body=stack();
      const metric=(t,v,n)=>box(sub(t),h(v),sub(n));
      if(l){
        body.append(grid(metric(l.title,coin(l.payoff),"К закрытию сегодня · "+percent(l.rate)+" за 30 дней"),
          metric(l.late?"Платёж просрочен":"Следующий платёж",coin(l.plan[0].n),moscow46(l.plan[0].due))),
          box(h("График платежей"),schedule(l.plan),
            row(sub(l.auto?"Включён автоплатёж из кошелька":"Погашение вручную"),
              btn(l.auto?"Отключить автоплатёж":"Подключить автоплатёж",()=>{
                const enabled=!l.auto;
                confirmAction(enabled?"В каждую дату платежа банк спишет из кошелька сумму по графику. При нехватке спишутся доступные монеты. Остаток нужно внести вручную. Включить?":"Отключить автоплатёж по этому кредиту?",()=>send("auto",{id:l.id,enabled}));
              }))));
        const amount=field("Сколько внести",1,Math.min(l.payoff,s.coins));
        const method=el("select");method.setAttribute("aria-label","Досрочное погашение");
        method.add(new Option("Сократить срок","short"));method.add(new Option("Уменьшить платежи","lower"));
        const pay=amount=>confirmAction("Списать "+coin(amount)+" из кошелька для погашения кредита?",()=>send("pay",{amount,id:l.id,lower:method.value==="lower",base:l.rest,remaining:l.payoff}));
        body.append(box(h("Внести платёж"),sub("Сначала погашаются начисленные проценты и просроченные платежи. За досрочное погашение комиссии нет."),
          row(amount,method),row(btn("Погасить полностью",()=>pay(l.payoff),s.coins<l.payoff),
            btn("Внести",()=>{if(amount.reportValidity())pay(amount.valueAsNumber)},s.coins<1,"major"))));
        if(l.can_extend)body.append(box(h("Изменить график"),sub("Перенос доступен один раз. Ставка сохранится. Накопленные проценты войдут в первый платёж и не увеличат основной долг."),
          row(...(l.custom?[7,14,28]:[28]).map(days=>btn(days+" дн.",()=>confirmAction("Распределить долг на "+days+" дн. с еженедельной оплатой?",()=>send("extend",{id:l.id,days})))))));
      }else{
        const title=(glyph,label)=>el("div","bankCreditHead46",icon46(glyph,19),h(label));
        const offer=el("div","finBoard46 creditOffer46",title("hand-coins","Целевой кредит"),sub("Банк оплачивает покупку напрямую. До погашения питомец недоступен для передачи и разбора."));
        const plan=el("div","finBoard46 creditPlan46",title("calendar-days","График платежей"));
        const limits=el("div","bankCreditLimits46",sub("Лимит платежа · "+(Number.isFinite(c.max_payment)?fmt(c.max_payment):"—")+". Заём нельзя потратить на игры и кейсы."),sub("Лимит на 28 дней · "+(Number.isFinite(c.limits?.[28])?fmt(c.limits[28]):"—")));
        const empty=(heading,detail)=>el("div","finEmpty46",icon46("calendar-days",30),el("b","",heading),sub(detail));
        const quoteSchedule=rows=>el("div","bankQuotePlan46",...rows.map(r=>{const when=el("b","",new Date(r.due*1000).toLocaleDateString("ru-RU",{day:"numeric",month:"short",timeZone:"Europe/Moscow"}));when.title=moscow46(r.due);return row(stack(when,sub("Долг "+fmt(r.base)+" · проценты "+fmt(r.int))),el("b","",fmt(r.n)))}));
        if(c.reasons?.length){offer.append(h("Условия для выдачи"),...c.reasons.map(sub));plan.append(empty("Пока недоступно","График появится, когда кредит станет доступен."),limits)}
        else{
          const item=el("select","bankProductSelect46"),terms=el("div","creditTerms46 bankProductTerms46"),amount=el("b","","—"),rate=el("b","",Number.isFinite(c.rate)?percent(c.rate):"—"),total=el("b","","—"),status=el("small","bankCreditStatus46"),scheduleBox=el("div","bankCreditSchedule46");status.setAttribute("role","status");
          item.setAttribute("aria-label","Покупка");let days=[7,14,28].includes(q?.days)?q.days:[14,28,7].find(d=>(c.limits?.[d]??0)>0)||14,quote=null,timer=0,request=0,expires=0;
          const applyQuote=async()=>{const product=item.value,term=days,serial=++request;if(!product||!offer.isConnected)return;try{
            const id=crypto.randomUUID(),response=await api("api/edition46",{section:"bank",action:"quote",days:term,product,request_id:id}),candidate=response?.quote;
            if(serial!==request||!offer.isConnected||item.value!==product||days!==term)return;
            if(!candidate||candidate.product!==product||candidate.days!==term||typeof candidate.token!=="string"||!Number.isFinite(candidate.total)||!Number.isFinite(candidate.until)||!Array.isArray(candidate.plan)||!candidate.plan.length)throw Error(response?.error||"Расчёт не получен");
            quote=candidate;expires=Date.now()+Math.max(0,(candidate.until-(response.server_now??candidate.until-300))*1000);total.textContent=fmt(candidate.total);rate.textContent=percent(candidate.rate);amount.replaceChildren(el("i","bankCoin46"),fmt(candidate.n));status.textContent="";submit.textContent="Оформить кредит";submit.disabled=false;scheduleBox.replaceChildren(quoteSchedule(candidate.plan));
          }catch(error){if(serial!==request||!offer.isConnected)return;quote=null;total.textContent="—";status.textContent=error?.message||"Не удалось получить расчёт";submit.textContent="Повторить расчёт";submit.disabled=false;scheduleBox.replaceChildren(empty("Расчёт недоступен","Попробуй запросить новый график."));}};
          const submit=btn("Получить расчёт",()=>{if(!quote||Date.now()>=expires){refresh();return}const q=quote;financeDialog46("Оформить кредит?",[el("b","",q.title),row("Сумма",coin(q.n)),row("Срок",q.days+" дн."),row("Ставка · 30 дней",percent(q.rate)),schedule(q.plan),row("Всего к возврату",el("b","",coin(q.total))),sub("Банк оплатит покупку напрямую. Автоплатёж выключен.")],"Подтвердить",()=>send("borrow",{token:q.token,product:q.product,days:q.days}))},true,"major");
          const refresh=()=>{clearTimeout(timer);request++;quote=null;total.textContent="—";const product=(c.products||[]).find(p=>p.product===item.value);amount.replaceChildren(...(product?[el("i","bankCoin46"),fmt(product.n)]:["—"]));rate.textContent=Number.isFinite(c.rate)?percent(c.rate):"—";submit.disabled=true;status.textContent="";if(product){submit.textContent="Получаем расчёт…";scheduleBox.replaceChildren(empty("Получаем график","Банк проверяет актуальную ставку и лимит."));timer=setTimeout(applyQuote,150)}else{submit.textContent="Выше доступного лимита";scheduleBox.replaceChildren(empty("Нет доступных покупок","Выбери другой срок или вернись позже."));}};
          const durations=[7,14,28].map(d=>{const b=btn(d+" дней",()=>{days=d;update()},!(c.limits?.[d]>0),"bt");terms.append(b);return b});
          function update(){const previous=item.value;item.replaceChildren();for(const p of c.products||[])if(p.n<=c.limits?.[days])item.add(new Option(p.title+" · "+coin(p.n),p.product));if([...item.options].some(o=>o.value===previous))item.value=previous;if(!item.value)item.add(new Option("Нет покупок в пределах лимита",""));durations.forEach((b,i)=>{const selected=[7,14,28][i]===days;b.setAttribute("aria-pressed",String(selected));b.classList.toggle("current",selected)});refresh()}
          item.onchange=refresh;offer.append(item,terms,row(sub("Сумма"),amount),row(sub("Ставка · 30 дней"),rate),row(sub("К возврату"),total),status,submit);plan.append(scheduleBox,limits);update();
        }
        body.append(el("div","creditGrid46",offer,plan));
      }
      const history=el("details","m46box",el("summary","","Платежи по кредитам"));
      if(!c.payments.length)history.append(row(sub("Платежей ещё нет.")));
      for(const p of c.payments)history.append(row(stack(el("b","",p.title),sub(p.status+" · "+moscow46(p.at)+" · срок "+moscow46(p.due)),sub("Рейтинг "+(p.score>0?"+":"")+p.score)),
        stack(coin(p.base+p.int),sub("Из них проценты "+coin(p.int)),sub("Остаток долга "+coin(p.rest)))));
      if(c.payments.length||l)body.append(history);
      body.classList.add("bankCredit46");return body;
    }
    function creditRating(s){
      const c=s.credit;
      const events=box(h("Изменения рейтинга"));
      for(const e of c.events)events.append(row(stack(e.reason,sub(moscow46(e.at))),el("b","",(e.n>0?"+":"")+e.n+"  →  "+e.total)));
      if(!c.events.length)events.append(el("div","finEmpty46",icon46("history",29),h("Здесь пока пусто"),sub("Ты начинаешь с 600 баллов. Здесь будут видны все изменения.")));
      const marker=el("i");
      marker.style.left=Math.max(0,Math.min(100,(c.rating-300)/6))+"%";
      const score=el("div","m46box creditScore46",h("Кредитный рейтинг"),el("div","finScore46",el("b","finNumber46",fmt(c.rating)),sub("из 900")),el("div","finGauge46",marker),row(sub("300"),sub("900")),row(stack(sub("Лимит"),h(coin(c.max))),stack(sub("Ставка · 30 дней"),h(c.rate?percent(c.rate):"—"))),
        sub("Платёж в срок даёт 5 баллов, закрытие без просрочек ещё 10. За кредиты можно получить до 30 баллов за 30 дней. Неделя с доходом без просрочек даёт ещё 2."),
        sub("За задержку свыше суток снимается 15 баллов. Через 7 дней штраф вырастет до 40, через 30 дней до 80. Штрафы за один платёж не складываются."),
        btn("Открыть кредит ›",()=>{bankPage="credit";render()},false,"creditOpen46"));
      const income=el("details","m46box",el("summary","","Доход за последние 14 дней"),h(c.income_days+" дн. с доходом"),sub("В среднем за неделю · "+coin(c.weekly_income)),sub("Учитываются работа и сборы питомцев."));
      return stack(el("div","creditGrid46",score,events),income);
    }
    // Bank state comes from rust/src/bank46/mod.rs and report.rs. A partial/corrupt
    // response must not enable mutations or leave the old tab visible after navigation.
    function bankStateReady46(s,key){
      const x=s.extra,c=s.credit,finite=(...v)=>v.every(Number.isFinite),arrays=(...v)=>v.every(Array.isArray);
      switch(key){
        case "overview":return !!x&&!!c&&finite(s.coins,s.rate,x.assets,x.net,x.portfolio,x.skin,c.rating,c.max)&&arrays(x.skins,s.goals,s.accounts);
        case "goals":return Number.isInteger(s.cap)&&s.cap>=0&&arrays(s.goals);
        case "savings":case "bonds":return finite(s.rate,s.reserve,s.coins)&&arrays(s.accounts);
        case "fund":return finite(s.raised,s.until,s.coins)&&s.raised>=0&&typeof s.can_claim==="boolean";
        case "policy":return finite(s.rate,s.policy?.next,s.free,c?.available)&&arrays(s.policy?.history);
        case "archive":return arrays(x?.archive);
        case "ranks":return !!x?.ranks&&typeof x.ranks==="object";
        case "credit":return !!c&&arrays(c.payments)&&(c.loan?arrays(c.loan.plan)&&c.loan.plan.length>0:s.quote?arrays(s.quote.plan):arrays(c.reasons));
        case "score":return !!c&&finite(c.rating,c.max,c.income_days,c.weekly_income)&&arrays(c.events);
        case "economy":return finite(x?.mass)&&arrays(x?.weeks)&&(!x.weeks.length||!!x.treasury);
        case "treasury":return !!x?.treasury&&arrays(x.fees,x.expenses);
        case "taxes":return finite(x?.earned)&&arrays(x?.rates,x?.receipts);
        case "forecast":return arrays(x?.weeks);
        default:return true;
      }
    }
    function bankStateUnavailable46(){
      return box(h("Данные раздела не получены"),sub("Ответ сервера неполный. Обнови раздел, чтобы загрузить актуальные данные. До обновления операции недоступны."),btn("Обновить данные",()=>send("state"),false,"major"));
    }
    function rateTrend46(history){
      const rates=history.slice(0,8).reverse().map(x=>x.rate).filter(Number.isFinite);
      if(rates.length<2)return sub("График появится после двух решений ЦБ.");
      const min=Math.min(...rates),span=Math.max(1,Math.max(...rates)-min),points=rates.map((v,i)=>[i*500/Math.max(1,rates.length-1),132-(v-min)*114/span].join(",")).join(" ");
      const plot=el("div","finTrend46");plot.innerHTML='<svg class="plot" viewBox="0 0 500 145" role="img" aria-label="История ключевой ставки"><path d="M0 25H500M0 75H500M0 125H500" stroke="#40504a" stroke-dasharray="4 5"/><polygon points="0,145 '+points+' 500,145" fill="#9cdfbe19"/><polyline points="'+points+'" fill="none" stroke="#9cdfbe" stroke-width="3"/></svg>';
      plot.append(row(sub("Первое решение · "+percent(rates[0])),sub("Последнее · "+percent(rates.at(-1)))));return plot;
    }
    function bank(s){
      const overview=window.BankExtra46;
      if(!overview&&bankPage==="overview")bankPage="goals";
      const go=v=>{if(v==="archive")bankArchiveOrigin46=bankPage==="bonds"?"bonds":"savings";bankPage=v;fail("");panel.scrollTop=0;render()};
      const pages=overview?.pages||{};
      const choices=switching(Object.hasOwn(economyTabs,bankPage)?economyTabs:{...(overview?{overview:pages.overview}:{}),goals:"Цели",savings:"Вклады",credit:"Кредит",score:"Рейтинг",bonds:"Облигации",fund:"Сбор",policy:"ЦБ",...(overview?{ranks:pages.ranks}:{})},bankPage==="archive"?bankArchiveOrigin46:bankPage,v=>bankPage=v);
      const div=(cls,...content)=>el("div",cls,...content);
      const body=div("financeBody46");
      if(!bankStateReady46(s,bankPage)){body.append(bankStateUnavailable46());return div("bankPage46",div("finance46",choices,body))}
      try{
      if(bankPage==="operations"){
        const list=div("m46stack ecoLedger46",sub("Загружаем…"));
        const load=async()=>{
          try{
            const data=await api("api/edition46",{section:"bank",action:"state",operations:true});
            const rows=Array.isArray(data.history)?data.history:[];
            const limit=Number.isInteger(data.limit)&&data.limit>0?data.limit:null;
            const filters=[["all","Все"],["bank","Банк"],["plus","Поступления"],["minus","Расходы"],["market","Рынок"]];
            const tabs=div("ecoLedgerTabs46"),entries=div("finEntries46"),buttons=[];
            tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Фильтр операций кошелька");
            const title=row(row(icon46("history",19),h("Операции кошелька")),limit?el("span","walletLedgerCap46","До "+limit+" записей"):"");
            title.className="m46row walletLedgerHead46";
            const board=div("finBoard46 walletLedgerBoard46",title,entries);
            const dateFormat=new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",timeZone:"Europe/Moscow"});
            const clockFormat=new Intl.DateTimeFormat("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Moscow"});
            const drawEntry=([at,n,total,category,reason])=>{
              const tone=n>0?"#9ce4bf":n<0?"#f2a390":"#aeafff";
              const symbol=div("finIcon46 walletDirection46",icon46(n>0?"arrow-down-left":n<0?"arrow-up-right":"history",18));symbol.style.setProperty("--tint",tone);
              const stamp=new Date(at*1000),valid=Number.isFinite(stamp.getTime());
              const time=el("time","",valid?dateFormat.format(stamp)+" · "+clockFormat.format(stamp):"—");
              if(valid){time.dateTime=stamp.toISOString();time.title="Московское время";}
              const name=reason||(n>0?"Начисление":n<0?"Списание":"Операция");
              const desc=div("walletEntryText46",el("b","",name),time);
              const amount=el("b","finDelta46"+(n>0?" plus46":n<0?" minus46":""),(n>0?"+":"")+fmt(n));
              const entry=div("finEntry46 walletEntry46",symbol,desc,amount);
              if(Number.isFinite(total))entry.title="Баланс после операции · "+coin(total);
              return entry;
            };
            const filter=key=>{
              operationFilter46=key;
              buttons.forEach(([id,b])=>b.setAttribute("aria-pressed",String(id===key)));
              const visible=rows.filter(([,n,,category])=>key==="all"||key==="plus"&&n>0||key==="minus"&&n<0||category===key);
              entries.replaceChildren(...(visible.length?visible.map(drawEntry):[div("finEmpty46",icon46("inbox",29),el("b","","Здесь пока пусто"),sub("Новые операции появятся в этом списке."))]));
            };
            for(const [id,name] of filters){const b=btn(name,()=>filter(id),false,"bt");buttons.push([id,b]);tabs.append(b)}
            list.replaceChildren(tabs,board);filter(operationFilter46);
          }catch{list.replaceChildren(sub("Не удалось получить операции."),btn("Повторить",load))}
        };
        body.append(list);void load();
      }else if(bankPage==="forecast"){
        if(overview.pages.forecast)body.append(overview.render(s,(action,args)=>send(action,args),"forecast",go,{playerName}));
        else {const [current,previous]=s.extra?.weeks||[],delta=current&&previous?current.demand-previous.demand:null;body.append(box(h("Цены на оформление"),el("b","finNumber46",delta===null?"Недостаточно данных":delta>0?"Спрос вырос":delta<0?"Спрос снизился":"Спрос без изменений"),sub(current?"Прогноз цен оформления · "+fmt(current.rate)+"%":"Пока нет завершённых недель.")));}
      }else if(pages[bankPage]){
        const content=overview.render(s,(action,args)=>send(action,args),bankPage,go,{playerName,loadPlayers:()=>api("api/cases/leaderboard"),openSelf:()=>profileButton.click(),openPeer:id=>lobby.library?.openPublicProfile?.(String(id)),avatarFor:id=>typeof loadActivityImage==="function"?loadActivityImage("api/cases/leaderboard/avatar/"+encodeURIComponent(id)+".png"):null});
        if(bankPage==="overview"){
          const x=s.extra, panel=content.children[0];
          const [card,skins,assets,portfolio,...settings]=panel.children;
          panel.replaceChildren(...settings);
          const amounts=[s.coins,Math.max(0,x.assets-s.coins-x.portfolio),x.portfolio];
          const ratio=n=>100*n/(x.assets||1)+"%";
          const ring=div("finRing46",div("finRingCore46",icon46("wallet",26)));
          ring.style.setProperty("--a",ratio(s.coins));
          ring.style.setProperty("--b",ratio(s.coins+amounts[1]));
          ring.style.setProperty("--rest",x.assets?"#edc281":"#313e36");
          const palette=["#9ce4bf","#aeafff","#edc281"];
          const legend=div("finLegend46",...["Кошелёк","В банке","На бирже"].map((t,i)=>{
            const dot=el("i","finPoint46");dot.style.background=palette[i];
            return row(el("span","finLegendLabel46",dot,sub(t)),el("b","",fmt(amounts[i])));
          }));
          const jump=(v,t,cls="bt",...icons)=>{const button=btn(t,()=>go(v),false,cls);button.append(...icons);return button};
          const action=(v,t,icon,primary=false)=>{const b=jump(v,t,"bt"+(primary?" major":""));b.prepend(icon46(icon,17));return b};
          const money=n=>{const gold=el("i","bankCoin46");gold.setAttribute("aria-label","Монеты");return el("b","finNet46",gold,fmt(n))};
          const c=s.credit,payment=c.loan?.plan?.[0];
          const summary=div("finBoard46 finOverview46",row(el("span","finOverviewHead46",icon46("chart-pie",19),h("Мои активы")),jump("ranks","Участники","bt mini finLink46",icon46("chevron-right",15))),div("finAssets46",ring,legend),
            ...(Number.isFinite(c.loan?.rest)?[row("Остаток долга",el("b","",fmt(c.loan.rest)))]:[]),
            row("Чистое состояние",money(x.net)),div("finActions46",action("savings","Вклад","piggy-bank",true),action("goals","Цель","target"),action("credit","Кредит","hand-coins")));
          const fast=(v,t,value,icon,accent)=>{
            const glyph=div("finIcon46",icon46(icon,18));glyph.style.setProperty("--tint",palette[accent]);
            const arrow=icon46("chevron-right",16);arrow.classList.add("finChevron46");
            const b=jump(v,div("finFastText46",sub(t),el("b","",value)),"finFast46 bt edgeSnow46",arrow);b.prepend(glyph);return b
          };
          const operations=btn("Операции банка в экономике",()=>{operationFilter46="bank";go("operations")},false,"bankOps46 bt");
          operations.prepend(icon46("history",16));operations.append(icon46("arrow-up-right",15));
          body.append(div("bankTop",div("plasticDesk",card,skins),summary),div("finJumps46",
            fast("score","Кредитный рейтинг",c.rating+" из 900","gauge",0),fast("policy","Ключевая ставка",percent(s.rate)+" за 30 дней","landmark",1),
            fast("credit",payment?"Платёж до "+date(payment.due):"Лимит по рейтингу",coin(payment?.n??c.max),"hand-coins",2)),operations);
        }
        if(bankPage==="archive")body.append(btn("Назад",()=>go(bankArchiveOrigin46),false,"bt"));
        body.append(content);
      }
      else if(bankPage==="credit")body.append(credit(s));
      else if(bankPage==="score")body.append(creditRating(s));
      else if(bankPage==="policy"){
        // Same two-board layout and chart as the HTML demo; all rates and reasons are actual API values.
        const main=div("finBoard46",row(row(icon46("landmark",20),h("Ключевая ставка")),sub("30 дней")),el("b","finNumber46",percent(s.rate)),rateTrend46(s.policy.history),
          row(sub("Свободный резерв"),el("b","",coin(s.free))),row(sub("Для новых кредитов"),el("b","",coin(s.credit.available))),row(sub("Следующий пересмотр"),el("b","",date(s.policy.next))),row(sub("Диапазон"),el("b","","0,5–2%")),
          sub("По понедельникам Центральный банк пересматривает ставку по ценам и спросу за две полные недели. Договоры сохраняют ставку, действовавшую в момент оформления."),btn("Открыть экономику",()=>go("economy"),false,"bt"));
        const history=div("finBoard46",row(icon46("history",20),h("Решения ЦБ")));
        if(!s.policy.history.length)history.append(div("finEmpty46",icon46("history",29),el("b","","Здесь пока пусто"),sub("Новые решения появятся в этом списке.")));
        for(const e of s.policy.history)history.append(div("finEntry46",icon46("history",20),stack(el("b","",percent(e.rate)),sub(date(e.at)),sub(e.why||"")),el("b","finDelta46",e.change?(e.change>0?"+":"")+fmt(e.change/100)+" п. п.":"")));
        body.append(div("financePanels46",main,history));
      }
      else if(bankPage==="fund"){
        const paid=s.reading_room===true||s.raised>=100000,deadline=new Date(s.until*1000).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Moscow"});
        const pledge=Number.isFinite(s.pledge)?s.pledge:null,remaining=Math.max(0,100000-s.raised);
        const money=n=>el("b","finNet46",el("i","bankCoin46"),fmt(n));
        const fund=div("finBoard46",row(row(icon46("building-2",20),h("Расширение библиотеки")),el("span","finChip46",paid?"Завершён":"7 дней")),
          div("finProject46",sub("Собрано из 100 000"),el("b","finNumber46",fmt(s.raised)),bar(Math.min(s.raised,100000),100000)),
          ...(pledge!==null?[row(sub("Другие читатели"),money(Math.max(0,s.raised-pledge))),row(sub("Твой взнос"),money(pledge))]:[]),
          paid?el("b","green","Цель достигнута · библиотека открыта"):row(sub("Осталось"),money(remaining)));
        if(!paid)fund.append(sub("До "+deadline+" МСК. Если не успеем, взносы вернутся и начнётся новый сбор."),btn("Внести 5 000",()=>financeDialog46("Поддержать библиотеку?",[row("Твой взнос",money(5000)),sub("Если цель достигнута, взнос останется в библиотеке. При недоборе монеты вернутся.")],"Внести 5 000",()=>send("donate")),s.coins<5000,"major"));
        const unlocked=s.reading_room===true;
        const styleLimit=s.cap===10?5:1;
        const bonus=div("finBoard46",row(row(icon46("book-open",20),h("Читальный зал"))),div("libraryScene46",icon46(paid?"book-open":"lock",24),el("b","",paid?"Три истории Малфоид":"Откроется при сборе 100 000")),
          sub(unlocked?"Три рассказа доступны, добавлено постоянное место для образа.":"После открытия в истории Малфоид появятся три рассказа, а в «Моих стилях» добавится одно постоянное место для образа."),
          row(sub("Места для образов"),el("b","",unlocked?String(styleLimit+1):styleLimit+" → "+(styleLimit+1))),
          ...(unlocked?[row(btn("Читать истории",()=>readLibraryStory46(unlocked),false,"major"),btn("Мои стили",()=>{close();lobby.library?.openProfile(()=>lobby.library.journal?.(),3,null,"styles46")},false,"bt"))]:[]),
          div("libraryPrize46",icon46("award",23),stack(el("b","","Меценат академии"),sub("За взнос в успешный сбор · титул, 1 000 монет, 500 XP и 15 Искр"))));
        if(s.can_claim)bonus.append(btn("Забрать награду",()=>send("patron"),false,"major"));
        body.append(div("libraryGrid46",fund,bonus));
      }else if(bankPage==="goals"){
        const allocated=s.goals.reduce((sum,g)=>sum+g.pct,0);
        const input=(title,node)=>el("label","financeField46",sub(title),node);
        function create(){
          const name=field("Название цели"),amount=field("Сколько накопить",1,1000000000),pct=field("Автопополнение, %",0,100-allocated);
          name.placeholder="Например, на оформление";name.pattern=".*\\S.*";amount.value=100000;pct.value=0;
          financeDialog46("Новая цель",[input("Название",name),input("Сумма",amount),input("Автопополнение, %",pct),sub("Доступная доля дохода · "+(100-allocated)+"%")],"Создать",
            ()=>send("goal",{name:name.value.trim(),amount:amount.valueAsNumber,pct:pct.valueAsNumber}));
        }
        const add=btn("Создать цель",create,s.goals.length>=s.cap,"major");add.prepend(icon46("plus"));
        const list=div("finGoals46");
        for(const g of s.goals){
          const change=withdraw=>{
            const max=withdraw?g.saved:Math.min(g.target-g.saved,s.coins);
            const amount=field("Сумма",1,max);amount.value=Math.min(1000,max);
            financeDialog46(withdraw?"Снять":"Пополнить",[h(g.name),input("Сумма",amount),sub("Доступно · "+coin(max))],"Подтвердить",
              ()=>send(withdraw?"withdraw_partial":"save",{id:g.id,amount:amount.valueAsNumber}));
          };
          const auto=()=>{
            const pct=field("Доля дохода, %",0,100-allocated+g.pct);pct.value=g.pct;
            financeDialog46("Автопополнение",[input("Доля дохода, %",pct),sub("Доступно до "+pct.max+"%")],"Сохранить",
              ()=>send("allocate",{id:g.id,pct:pct.valueAsNumber,color:s.premium?g.color:0}));
          };
          list.append(div("finContract46",row(h(g.name),sub(Math.floor(g.saved*100/g.target)+"%")),bar(g.saved,g.target),
            row(el("b","",coin(g.saved)),sub("из "+fmt(g.target))),
            row(btn("Пополнить",()=>change(false),g.saved>=g.target||s.coins<1),btn("Снять",()=>change(true),!g.saved),btn("Авто · "+g.pct+"%",auto)),
            btn("Закрыть цель",()=>financeDialog46("Закрыть цель?",[h(g.name),sub("В кошелёк вернётся "+coin(g.saved)+".")],"Закрыть цель",()=>send("withdraw",{id:g.id})))));
        }
        body.append(div("finBoard46",row(row(icon46("target",19),h("Накопления")),add),
          s.goals.length?list:div("finEmpty46",icon46("target",30),el("b","","На что копим?"),sub("Выбери сумму и процент дохода, который будет автоматически пополнять цель.")),
          sub("Доступно целей · "+s.goals.length+" / "+s.cap)));
      }else{
        const bond=bankPage==="bonds",limit=bond?500000:5000000;
        const accounts=s.accounts.filter(a=>!!a.bond===bond),used=accounts.reduce((n,a)=>n+a.n,0);
        const cashAvailable=Math.max(0,Math.min(s.coins,limit-used));
        const label=bond?"Количество бумаг":"Сумма в монетах";
        const amount=field(label,bond?1:10000,bond?50:limit);
        amount.value=bond?1:10000;
        const rate=el("span","bankProductChip46"),maturity=sub(""),total=el("strong","finNumber46"),income=el("b","green"),hint=sub(""),availableText=sub("");
        const money=n=>el("b","bankProductMoney46",el("i","bankCoin46"),fmt(n));
        const dateOnly=t=>Number.isFinite(t)?new Date(t*1000).toLocaleDateString("ru-RU",{day:"numeric",month:"short",timeZone:"Europe/Moscow"}):"—";
        hint.id="finHint46";hint.setAttribute("role","status");total.setAttribute("aria-live","polite");
        let days=bond?30:7;
        const terms=[7,14,30].map(d=>btn(d+" дней",()=>{days=d;update()},false,"bt"));
        const maxPrincipal=()=>{const factor=bond?80:({7:10,14:25,30:60})[days],unit=bond?10000:1;if((bond&&s.credit?.loan)||(!bond&&accounts.length>=3))return 0;let n=Math.floor(cashAvailable/unit)*unit;if(Math.floor(n*factor*s.rate/1000000)>s.reserve&&factor*s.rate>0)n=Math.floor((Math.min(n,Math.floor(((s.reserve+1)*1000000-1)/(factor*s.rate))))/unit)*unit;return n};
        const maximum=btn("Максимум",()=>{amount.value=maxPrincipal()/(bond?10000:1);update()},false,"bankProductMax46 bt mini");
        const buy=btn(bond?"Купить облигации":"Открыть вклад",()=>{
          const {n,interest}=update();
          if(buy.disabled||!amount.reportValidity())return;
          const fields={amount:n,days,rate:s.rate};
          financeDialog46(bond?"Покупка облигаций":"Подтвердить вклад",[
            row("Сумма",el("b","",coin(n))),row("Срок",el("b","",days+" дн.")),row("Проценты",el("b","green","+"+coin(interest))),
            row("Итого до налогов",el("b","",coin(n+interest)))],"Подтвердить",()=>send(bond?"bond":"deposit",fields));
        },true,"major");
        function update(){
          const factor=bond?80:({7:10,14:25,30:60})[days],n=amount.valueAsNumber*(bond?10000:1);
          const interest=Math.floor(n*factor*s.rate/1000000);
          const invalid=!Number.isSafeInteger(n)||n<10000||!Number.isInteger(amount.valueAsNumber);
          const issue=invalid?(bond?"Минимум одна целая облигация":"Минимум 10 000 монет"):
            !bond&&accounts.length>=3?"Уже открыто три вклада":used+n>limit?"Превышен лимит размещения":
            n>s.coins?"Не хватает монет":bond&&s.credit?.loan?"Сначала погаси кредит":
            interest>s.reserve?"В казне пока недостаточно средств для процентов.":"";
          buy.disabled=!!issue;hint.textContent=issue;
          rate.textContent=fmt(factor*s.rate/10000)+"% за срок";
          maturity.textContent="К выплате "+dateOnly((Number.isFinite(s.server_now)?s.server_now:Date.now()/1000)+days*86400)+" до налогов";
          total.textContent=issue?"—":fmt(n+interest);income.textContent=issue?"—":"+"+fmt(interest);
          availableText.textContent="Доступно · "+fmt(maxPrincipal());maximum.disabled=maxPrincipal()<10000;
          terms.forEach((b,i)=>{const selected=days===[7,14,30][i];b.setAttribute("aria-pressed",String(selected));b.classList.toggle("current",selected)});
          return {n,interest};
        }
        amount.oninput=update;update();
        const form=div("finBoard46 bankProductForm46",row(row(icon46(bond?"scroll-text":"piggy-bank",19),h(bond?"Malfoid Bonds №001":"Срочный вклад")),rate),
          bond?sub("10 000 монет за бумагу. Срок 30 дней, максимум 50 бумаг."):div("creditTerms46 bankProductTerms46",...terms),
          el("label","financeField46",sub(label),amount),
          row(availableText,maximum),
          div("finQuote46",maturity,total,row(sub("Процентный доход"),income)),hint,buy);
        const list=div("finBoard46 bankProductHoldings46",row(row(icon46("wallet",19),h(bond?"Мои облигации":"Мои вклады")),el("span","bankProductChip46",bond?used/10000+" / 50":accounts.length+" / 3")),
          row(sub("Размещено"),money(used)),bar(used,limit));
        if(!accounts.length)list.append(div("finEmpty46",icon46(bond?"scroll-text":"piggy-bank",30),
          el("b","",bond?"Облигаций пока нет":"Вкладов пока нет"),sub(bond?"После покупки здесь появятся сумма и дата погашения.":"Здесь можно будет следить за начислениями и включить автопродление.")));
        for(const a of accounts){
          const card=div("finContract46",row(h(coin(a.n)),el("b","green","+"+coin(a.interest))),sub("Выплата "+moscow46(a.due)+" · "+fmt(a.days)+" дн."));
          if(!bond)card.append(row(btn("Автопродление "+(a.renew?"✓":"—"),()=>send("renew",{id:a.id,enabled:!a.renew})),
            btn("Закрыть досрочно",()=>financeDialog46("Вернуть без процентов?",[h(coin(a.n)),sub("Проценты за срок будут потеряны.")],"Вернуть",()=>send("close",{id:a.id})))));
          list.append(card);
        }
        list.append(sub(bond?"Досрочный выкуп недоступен.":"До трёх вкладов на общую сумму 5 млн. Продление по новой ставке. При досрочном закрытии проценты не начисляются."));
        body.append(div("financePanels46 bankProduct46",form,list));
      }
      }catch(error){globalThis.console?.error?.("Bank section could not render",bankPage,error);body.replaceChildren(bankStateUnavailable46())}
      return div("bankPage46",div("finance46",choices,body));
    }
    // The illustrations and light paths use the same 1774 × 887 coordinate space.
    const artLights46=[
     {paths:['M750 607C720 501 902 526 956 465C1018 395 859 416 909 320Q933 277 995 295','M1379 288C1451 367 1515 355 1565 321S1647 375 1586 409S1482 398 1458 381','M658 688Q799 739 875 618C910 568 850 503 977 421Q1022 350 1093 385'],
      stars:[[972,286,.42],[1151,226,.24],[1179,490,.36],[1533,349,.32],[1224,558,.2]]},
     {paths:['M476 771C289 765 347 569 574 568C804 567 955 740 1084 544C1200 368 881 284 836 425C780 601 1181 571 1322 363C1425 211 1166 224 1347 137C1453 86 1561 71 1618 113'],stars:[[1618,113,.75],[519,635,.35],[1016,392,.25]]}
    ]
    function artOverlay46(weapon,portrait=false){
     const light=artLights46[+weapon],key=portrait?'folioHalo46':'bannerHalo46'
     const strand=(d,j)=>'<g fill="none" stroke="#fff4cc" stroke-linecap="round"><path class="thornTrail46" style="animation-delay:-'+j*1.7+'s" d="'+d+'" stroke-width="3" stroke-dasharray="1 17 2 34"/><path class="rayWalk46" style="animation-delay:-'+j*2.35+'s" d="'+d+'" pathLength="300" stroke-width="2" stroke-dasharray="33 267"/></g>'
     const glint=([x,y,s],j)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><g class="facet46" style="animation-delay:-'+j*1.3+'s"><circle r="105" fill="url(#'+key+')"/><path fill="#fffbe7" d="M-78 0Q-4 -1 0 -81Q2 -2 80 0Q3 1 0 81Q-2 2 -78 0"/></g></g>'
     return '<svg class="artGlow46" aria-hidden="true" viewBox="0 0 1774 887" preserveAspectRatio="'+(weapon?'none':'xMidYMin slice')+'"><defs><radialGradient id="'+key+'"><stop stop-color="#fff"/><stop offset=".18" stop-color="#ffebba" stop-opacity=".85"/><stop offset="1" stop-color="#d5efdc" stop-opacity="0"/></radialGradient></defs>'+light.paths.map(strand).join('')+light.stars.map(glint).join('')+'</svg>'
    }
    const thornContour46='M400 717L420 685L433 681Q439 651 447 658Q444 630 486 600Q500 523 626 560L641 558Q665 518 717 532Q730 514 752 515Q754 474 812 488L969 418Q982 393 1019 391L1618 113L1046 427Q1037 458 995 458L881 517Q867 548 843 540Q831 562 788 568Q775 604 743 602Q723 630 681 624Q664 650 635 651Q609 702 542 704L545 708L535 706Q507 732 470 712L465 717L457 709L446 712L441 718L435 714Z'
    function thornStage46(){
     const wand="static/thorn46.png",edge=thornContour46
     const glint=(x,y,n)=>'<g transform="translate('+x+' '+y+') scale('+n+')"><g class="facet46"><circle r="92" fill="url(#thornRay46)"/><path d="M-78 0Q-4 -1 0 -81Q2 -2 80 0Q3 1 0 81Q-2 2 -78 0" fill="#ffffef"/></g></g>'
     const ribbon=artLights46[1].paths[0]
     const ticks=Array.from({length:72},(_,i)=>'<path transform="rotate('+i*5+' 550 560)" d="M550 119v'+(i%6?6:23)+'"/>').join('')
     return ('<svg viewBox="0 0 1100 1120" role="img" aria-label="Серебряный терновник, палочка Малфоид" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><clipPath id="thornCut46"><path d="'+edge+'"/></clipPath><radialGradient id="thornRay46"><stop stop-color="#fff"/><stop offset=".18" stop-color="#ffebba" stop-opacity=".85"/><stop offset="1" stop-color="#d5efdc" stop-opacity="0"/></radialGradient></defs>'+
      '<g fill="none" stroke="#f5dea2" stroke-width="1.5" opacity=".29"><circle cx="550" cy="560" r="446"/><circle cx="550" cy="560" r="409" stroke-dasharray="2 12"/>'+ticks+
      '<ellipse cx="550" cy="560" rx="412" ry="185" transform="rotate(-42 550 560)"/><ellipse cx="550" cy="560" rx="411" ry="184" transform="rotate(48 550 560)"/></g>'+
      '<g transform="translate(550 560) rotate(-17) translate(-1009 -415)">'+
      '<path d="'+ribbon+'" fill="none" stroke="#d7fada" stroke-width="1.85" opacity=".52"/>'+
      '<path class="thornTrail46" d="'+ribbon+'" stroke-dasharray="1 17 2 34" stroke-width="3" stroke-linecap="round" fill="none" stroke="#ffe0a5"/>'+
      '<g class="thornSteel46"><image href="'+wand+'" width="1774" height="887" clip-path="url(#thornCut46)"/><path d="'+edge+'" fill="none" stroke="#fbeac5" stroke-width="1.5" opacity=".76"/></g>'+
      artLights46[1].stars.map(s=>glint(...s)).join('')+'</g></svg>')
    }
    const marks46=[['Первый свет','Зов стаи','Мастерство','Алхимия','Долгая ночь','Владычица академии'],['Сердцевина','Искра','Память','Гравировка','Переплетение','Истинная связь']];
    const gifts46=[['Открывает Малфоид и её доход в монетах и Искрах.','+5% к монетам питомцев.','+10% к опыту профиля.','Скидка 5% на улучшение питомцев.','+2 часа накопления монет питомцев и +5% к ежедневному бонусу.','Ещё +5% к монетам питомцев и комплект «Владычица академии».'],['+10% к доходу Малфоид в монетах.','Ещё 1 Искра в сутки.','+5% к опыту профиля.','Скидка 3% на улучшение питомцев.','Ещё час накопления для питомцев и +10% к доходу Малфоид.','+20% к монетам Малфоид и 1 Искра в сутки. Совместная анимация при обеих VI.']];
    const nodes46=[[192,76],[332,128],[329,233],[149,282],[119,398],[261,417]];
    function illustrated(k,mode){
      const art=el("div","m46picture "+mode);
      art.setAttribute("aria-hidden","true");
      // All SVG geometry is fixed artwork. Player data is rendered via text nodes.
      if(mode==="wand") art.innerHTML=thornStage46();
      else {
        const light=el("div","m46sparkles");
        light.innerHTML=artOverlay46(k,mode==="portrait");
        art.append(light);
      }
      return art;
    }
    function chartOfStars(n,chosen,select){
      const map=el("div","m46serpent");
      const focus=nodes46[chosen]||nodes46[0];
      const glints=nodes46.map(([x,y],i)=>i<n||i===chosen?'<g transform="translate('+x+' '+y+')" opacity="'+(i===chosen?.94:.55)+'"><circle r="55" fill="url(#glowNode46)"/><path d="M-52 0L-6 -2 0 -43 3 -3 49 0 3 2 0 41 -3 3Z" fill="#ffffdd"/></g>':'').join('');
      const diagram='<defs><radialGradient id="glowNode46"><stop stop-color="#fff5c8"/><stop offset=".24" stop-color="#50ffe4" stop-opacity=".48"/><stop offset="1" stop-color="#3bfff0" stop-opacity="0"/></radialGradient></defs>'+glints+'<g fill="none" stroke="#75e8cc" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity=".54"><path d="M128 95Q161 44 227 57L267 23 265 70Q414 96 367 217C333 301 113 257 98 352C79 454 290 478 334 380Q342 341 297 328Q390 323 374 399C342 512 46 502 45 355C44 231 277 253 309 182Q337 104 220 124L193 145 127 119 95 120Z M176 74 208 81 184 90Z M107 122Q77 148 58 125M79 136 56 151 M258 71 224 123M280 77 259 122 M297 84 288 125M314 92 306 137 M324 101 317 146 M92 393Q89 452 194 476"/></g><g stroke="#c6ffdd" fill="none" stroke-linecap="round">'+nodes46.slice(1).map(([x,y],i)=>'<path d="M'+nodes46[i].join(' ')+'L'+x+' '+y+'" stroke-width="'+(i+1<n?2.6:1.45)+'" opacity="'+(i+1<n?1:.45)+'" stroke-dasharray="'+(i+1<n?'none':'5 6')+'"/>').join('')+'</g><circle class="atlasFocusRing46" cx="'+focus[0]+'" cy="'+focus[1]+'" r="26" fill="none" stroke="#ffe199" stroke-dasharray="2 4"/>';
      map.innerHTML='<svg viewBox="0 0 440 510" aria-hidden="true">'+diagram+'</svg>';
      nodes46.forEach(([x,y],j)=>{
        const node=btn(el("span","", "✦"),()=>select(j),false,j<n?"lit":"");
        node.style.left=x/4.4+"%";node.style.top=y/5.1+"%";
        node.setAttribute("aria-label",marks46[0][j]);
        node.setAttribute("aria-pressed",String(chosen===j));map.append(node);
      });
      return map;
    }
    const selected=[null,null];
    function folioPage(page){
      if(busy||forced||previous||page===folio)return;
      fail("");folio=page;
      if(!page){banner=last.lines[folioLine].banner;open("summon");}else {
        render();
        if(matchMedia("(min-width: 851px) and (prefers-reduced-motion: no-preference)").matches)
          section.querySelector('.m46leaves button[aria-pressed="true"]')?.animate?.([{translate:"0px 0px"},{translate:"7px 0px"}],{duration:140,easing:"ease-out"});
      }
    }
    function showCollected46(amount,prefix="Получено · ",details=[]){
      document.querySelector(".folioCollected46")?.remove();
      const toast=el("div","folioCollected46",el("div","collectedHeadline46",prefix,amount));toast.setAttribute("role","status");toast.setAttribute("aria-live","polite");
      if(details.length)toast.append(el("div","collectedDetails46",...details.map(text=>el("div","",text))));
      document.body.append(toast);decorateCurrency46(toast);
      setTimeout(()=>toast.remove(),details.length?4200:2700);
    }
    const folioMoney=n=>el("b","folioMoney46",el("i","folioCoin46"),fmt(n));
    const folioSpark=n=>el("b","folioSpark46",el("i","sparkRef46","✦"),fmt(n));
    function folioUpgrade(s,k){
      const v=s.lines[k],price=v.cost;
      if(!v.copies)return k?btn("К призыву палочки",()=>folioPage(""),false,"folioUpgrade46"):sub("Нужна первая копия.");
      if(!price||v.level>=10)return el("small","folioMax46","Максимальный уровень");
      const label="Улучшить · "+fmt(price)+(k?" монет":"");
      const upgrade=btn(label,()=>confirmAction("Поднять уровень до "+(v.level+1)+" за "+coin(price)+"?",()=>send("level",{banner:v.banner,price})),price>s.coins,"major folioUpgrade46");
      if(price>s.coins)upgrade.title="Не хватает "+coin(price-s.coins);
      return upgrade;
    }
    function portraitGrowth(s){
      const v=s.lines[0];
      const stat=[row(el("b","","Уровень "+v.level+" / 10"),sub(v.copies+" / 6")),bar(v.level,10),
        row(sub("Монеты в час"),folioMoney(s.rates[0])),row(sub("Искры в сутки"),folioSpark(s.rates[1])),folioUpgrade(s,0)];
      if(v.copies)stat.push(el("div","folioEarned46",sub("Накоплено · до 24 ч и 7 суток"),row(folioMoney(s.due[0]),folioSpark(s.due[1])),btn("Собрать",()=>send("collect"),!s.due.some(Boolean),"major folioCollect46")));
      return stat;
    }
    function wandGrowth(s){
      const v=s.lines[1];
      const meter=el("div","rankRail46",...Array.from({length:10},(_,i)=>el("i",i<v.level?"lit":"")));
      meter.setAttribute("role","progressbar");meter.setAttribute("aria-label","Уровень палочки");meter.setAttribute("aria-valuemin","0");meter.setAttribute("aria-valuemax","10");meter.setAttribute("aria-valuenow",String(v.level||0));
      const growth=el("div","thornDetails46",row(el("b","",v.copies?"Уровень "+v.level+" / 10":"Палочка не получена"),folioMoney(s.coins)),meter,
        sub(v.copies?"Уровни палочки дают +"+Math.max(0,v.level-1)+"% к базовому доходу Малфоид.":"Прокачка откроется после первого призыва палочки."));
      if(v.copies)growth.append(row(sub("Доход Малфоид с бонусами"),s.lines[0].copies?el("b","",fmt(s.rates[0])+" монет/ч"):sub("Нужна Малфоид")));
      growth.append(folioUpgrade(s,1));return growth;
    }
    const summonSecretKey46=id=>({2:"stellochka",3:"onyx"})[id];
    const summonDiscovered46=(s,key)=>Array.isArray(s.discovered_pets)&&s.discovered_pets.includes(key);
    function summonName46(s,id,confirmed=false){
      const key=summonSecretKey46(id);
      return key&&!confirmed&&!summonDiscovered46(s,key)?"?":s.names[id];
    }
    function summonRelic46(s,id,size,confirmed=false,framed=false){
      const key=summonSecretKey46(id);
      if(!key)return null;
      const discovered=confirmed||summonDiscovered46(s,key);
      // A sprite may be supplied on the reward response even before inventory delivery.
      // Never pass that sprite into a pre-discovery icon; only the silhouette is used.
      const source=discovered?(key==="onyx"?"static/summon-onyx46.png":typeof s.sprite==="string"&&s.sprite?"data:image/webp;base64,"+s.sprite:undefined):undefined;
      const hidden=!discovered||(key==="stellochka"&&!source);
      const options={hidden,size,framed};
      if(source&&!hidden)options.source=source;
      const shell=el("span","summonRelicArt46");
      shell.style.setProperty("--summon-relic-size",size+"px");
      const relic=window.MalfoidRelic46?.art?.(key,options);
      if(relic)shell.append(relic);
      else{
        // If the shared animation module is unavailable, the fail-closed fallback
        // still never exposes a locked sprite, even when the response contains one.
        const fallback=el("img","summonRelicFallback46"+(hidden?" hiddenRelic46":""));fallback.alt="";
        fallback.src=hidden?(key==="stellochka"?"static/secret-pet-silhouette.webp":"static/shadow21.png"):(source||"static/summon-onyx46.png");
        shell.append(fallback);
      }
      return shell;
    }
    // Demo iconFor / sample / rewardArt. Keep the four ring designs in this document:
    // the shop's matching ringArt lives in its own iframe.
    glyphs.inbox='<polyline points="22 12 16 12 14 15 10 15 8 12 2 12" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11" />';
    glyphs.gem='<path d="M10.5 3 8 9l4 13 4-13-2.5-6" /><path d="M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z" /><path d="M2 9h20" />';
    glyphs.image='<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />';
    glyphs.diamond='<path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41L13.7 2.71a2.41 2.41 0 0 0-3.41 0Z" />';
    glyphs.x='<path d="m18 6-12 12M6 6l12 12"/>';
    glyphs.wand='<path d="M15 4V2" /><path d="M15 16v-2" /><path d="M8 9h2" /><path d="M20 9h2" /><path d="M17.8 11.8 19 13" /><path d="M15 9h.01" /><path d="M17.8 6.2 19 5" /><path d="m3 21 9-9" /><path d="M12.2 6.2 11 5" />';
    const summonFrames46={5:["#abb8ff","orbit"],8:["#95dbbf","wand"],11:["#e2f2ff","gem"],14:["#ba98ed","diamond"]};
    const summonBands46={6:1,12:0,13:3};
    function summonRing46(id){
      const rotate=(q,frag,start=0)=>Array.from({length:q},(_,i)=>'<g transform="rotate('+(start+360*i/q)+')">'+frag+'</g>').join('');
      const gem='<path d="M0 -59 L5 -52 0 -45 -5 -52Z" fill="#171c2d" stroke="currentColor"/><path d="M0 -57 L3 -52 0 -48 -3 -52Z" fill="currentColor"/><path d="M0 -57 L0 -52 -3 -52Z" fill="white"/>';
      const star='<path d="M0 -59Q1 -53 6 -52Q1 -51 0 -45Q-1 -51 -6 -52Q-1 -53 0 -59Z" fill="#fff5c3"/>';
      const moon='<path d="M2 -60 A8 8 0 1 0 7 -48 Q-4 -48 2 -60Z" fill="#fffadf" stroke="currentColor"/>';
      const thorn='<path d="M-13 -50 Q-3 -50 0 -60 Q3 -50 13 -50 L0 -46Z" stroke="currentColor" fill="#101d22"/>';
      const facet='<path d="M-13 -50 L0 -55 13 -50" stroke="currentColor" stroke-width="2.4" fill="none"/>';
      const shape=id===5?rotate(2,moon)+rotate(4,star,45)+'<g class="summonGleam46">'+rotate(3,star,25)+'</g>':
        id===8?rotate(12,thorn)+rotate(2,gem,90):id===11?rotate(4,facet,45)+rotate(2,gem):rotate(4,thorn+gem,45);
      const rim=el("span","summonRim46");
      rim.style.color=summonFrames46[id][0];
      rim.innerHTML='<svg aria-hidden="true" viewBox="-64 -64 128 128"><circle r="49" fill="none" stroke="#10151a" stroke-width="4"/><circle r="49" fill="none" stroke="currentColor" stroke-width="2.2"/><circle r="53" fill="none" stroke="currentColor" stroke-opacity=".6"/>'+shape+'</svg>';
      return rim;
    }
    function summonMotion46(id){
      const fx=el("span","summonMotion46");
      if(id===9){
        fx.innerHTML='<svg viewBox="0 0 500 150" preserveAspectRatio="none" aria-hidden="true">'+Array.from({length:8},(_,i)=>
          '<path fill="none" stroke="#bb9dfc" stroke-linecap="round" stroke-width="'+(1+i%4)+'" d="M'+(40+i*67)+' -10q-42 38 -6 61t-14 120" style="animation-delay:-'+i*1.63+'s"/>').join("")+'</svg>';
      }else for(let i=0;i<11;i++){
        const dust=el("i");dust.style.left=((i*37+7)%100)+"%";dust.style.top=((i*29+12)%92)+"%";
        dust.style.animationDuration=(i%5*.67+3.1)+"s";dust.style.animationDelay=-(i+1)*1.32+"s";fx.append(dust);
      }
      return fx;
    }
    function summonBand46(id){
      const band=el("span","summonBand46",el("i"));
      band.style.setProperty("--slice",summonBands46[id]*100/3+"%");
      band.style.setProperty("--center",id===6?".741":".735");
      if(id===12)band.classList.add("summonDusk46");
      else band.classList.add("summonLibraryBand46");
      return band;
    }
    function summonIcon46(s,id,size=45,solo=false){
      if(summonSecretKey46(id))return summonRelic46(s,id,size);
      if(id===4||id===7||id===10){
        const art=el("img",id===10?"portrait":"pet");art.alt="";
        art.src="static/"+({4:"summon-unicorn46.webp",7:"summon-dragon46.webp",10:"smirk46.webp"})[id];
        return art;
      }
      if(id===0||id===1)return el("span","summonTarget46 target"+id);
      if(Object.hasOwn(summonBands46,id))return summonBand46(id);
      const sample=el("span","summonSwatch46");
      if(Object.hasOwn(summonFrames46,id)){
        const photo=avatar.querySelector("img");
        const face=el("span","summonFace46",photo?photo.cloneNode():avatar.textContent.slice(0,1));
        sample.style.setProperty("--tone",summonFrames46[id][0]);
        sample.append(el("span","summonAvatar46",face,summonRing46(id)));
      }else if(id===9||id===15)sample.append(summonMotion46(id),icon46("sparkles",solo?52:21));
      return sample;
    }
    function archiveKeys46(s){
      const dlg=el("dialog","archiveKeyDialog46"),heading=el("h3","","Ключи архива · "+s.keys);
      dlg.setAttribute("aria-label",heading.textContent);
      const close=btn(icon46("x",20),()=>dlg.close?.());close.setAttribute("aria-label","Закрыть");
      dlg.append(row(heading,close),sub("Седьмой и каждый следующий экземпляр Малфоид или «Серебряного терновника» приносит 1 ключ и 30 Искр. Для каждой цели копии считаются отдельно."),
        sub("Один ключ открывает одну награду на выбор. Первая копия персонажа или палочки доступна только в призыве. Обмен не влияет на гарант и 50/50."));
      const options=[...dlg.children];
      for(const [reward,t,i] of [["copy",s.names[0],0],["copy",s.names[1],1],["stellochka",summonName46(s,2),2],["onyx",summonName46(s,3),3],["sparks","450 Искр",4]]){
        const copy=reward==="copy",line=s.lines[copy?i:folioLine],cannot=copy&&(!line.copies||line.copies>=6);
        const detail=reward==="sparks"?"На 30 призывов или покупки":copy?(!line.copies?"Сначала получи в призыве":line.copies>=6?"Открыты все 6 ступеней":"Усиление · "+line.copies+" → "+(line.copies+1)+" из 6"):"Секретный питомец · 5★";
        const art=el("span","archiveKeyArt46"+(i===0?" archiveKeyPortrait46":i===1?" archiveKeyWand46":i===4?" archiveKeySpark46":""),i===4?el("span","sparkRef46","✦"):summonIcon46(s,i));
        const lead=row(art,stack(el("b","",t),sub(detail)));lead.classList.add("archiveKeyLead46");
        const keyCost=row(icon46("key-round",15),el("b","","1"));keyCost.classList.add("archiveKeyCost46");
        const layout=row(lead,keyCost);layout.classList.add("archiveKeyLayout46");
        const choice=btn(layout,()=>{
          if(!s.keys||cannot||busy||forced||previous)return;
          const outcome=copy?"Откроется следующая ступень. Счётчик гаранта и 50/50 не изменятся.":
            i===4?"450 Искр поступят на общий баланс.":"Питомец появится на складе. Если склад полон, питомец попадёт в очередь.";
          const back=btn("Назад к ключам",()=>{dlg.replaceChildren(...options);choice.focus()});
          const confirm=btn("Подтвердить обмен",()=>{
            confirm.disabled=true;dlg.close?.();send("key",{reward,banner:line.banner});
          },false,"major");
          dlg.replaceChildren(row(h(t==="?"?"Секретный питомец · 5★":t),close),
            sub("Обменять один ключ? После обмена останется "+(s.keys-1)+"."),sub(outcome),row(back,confirm));
          back.focus();
        },!s.keys||cannot,"archiveKeyReward46");
        options.push(choice);
      }
      dlg.replaceChildren(...options);
      section.append(dlg);dlg.showModal?.();
      dlg.addEventListener("close",()=>dlg.remove?.());
      return dlg;
    }
    function replay(ids){
      if(busy||forced||previous)return;
      fail("");panel.scrollTop=0;forced=true;header.lastChild.disabled=true;
      const back=()=>{
        stopReveal();forced=false;header.lastChild.disabled=false;render();
      };
      function show(i){
        const id=ids[i];playSummonFilm46({id,stars:5},{index:i,total:ids.length,rank:5,rapid:i>0,repeat:true,finish:()=>i+1<ids.length?show(i+1):back()});
      }
      show(0);
    }
    function folioContent(s){
      const k=folio==="wand"?1:0,v=s.lines[k],n=v.copies,idx=selected[k]??Math.max(0,n-1);
      const choose=i=>{
        if(i===idx)return;
        const top=panel.scrollTop,oldNode=nodes46[idx],newNode=nodes46[i];selected[k]=i;render();panel.scrollTop=top;
        if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
        const view=section.querySelector(".m46folio");
        if(view){view.style.setProperty("--rune-direction",String(i>idx?1:-1));view.classList.add("folioRuneTurn46")}
        if(folio==="map"&&oldNode&&newNode){const ring=view?.querySelector(".atlasFocusRing46");ring?.animate?.([{transform:`translate(${oldNode[0]-newNode[0]}px,${oldNode[1]-newNode[1]}px)`},{transform:"translate(0px,0px)"}],{duration:420,easing:"cubic-bezier(.19,.85,.25,1)"})}
      };
      if(folio!=="keys")folioLine=k;
      const rail=el("nav","m46leaves");
      rail.setAttribute("aria-label","Коллекция Малфоид");
      for(const [page,label] of [["portrait","Персонаж"],["map","Созвездие"],["wand","Палочка"],["story","История"],["keys","Ключи · "+s.keys],["","К призыву"]]){
        const link=btn(row(icon46(({portrait:"user-round",map:"orbit",wand:"wand-sparkles",story:"book-open",keys:"key-round","":"sparkles"})[page],18),label),()=>page==="keys"?archiveKeys46(s):folioPage(page));
        link.setAttribute("aria-pressed",String(page===folio));rail.append(link);
      }
      const inner=el("div","atlasInside46",rail),view=el("div","m46folio "+folio,inner);
      const heavens=el("div","atlasHeavens46");heavens.setAttribute("aria-hidden","true");
      heavens.innerHTML='<svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">'+Array.from({length:217},(_,i)=>'<circle cx="'+((i*637.9+132)%1200)+'" cy="'+(Math.sin(i*42)*353+360)+'" r="'+(.42+(i%13===0?1.8:i%4*.31))+'" fill="'+(i%8?'#d8fbf2':'#ffce87')+'" opacity="'+(.25+i%5*.11)+'"/>').join('')+'</svg>';view.prepend(el("div","atlasBackdrop46",heavens));
      const plate=el("div","m46plate"),stage=el("div","m46focus");
      if(folio==="story")inner.append(el("div","chapter46",stage,plate));else inner.append(stage,plate);
      if(folio==="map")stage.append(chartOfStars(n,idx,choose));
      else if(folio==="wand")stage.append(illustrated(1,"wand"));
      else if(folio==="story")stage.append(el("div","chapterPortrait46",el("strong","chapterSignature46","Малфоид"),el("small","","Хозяйка запретной секции")));
      else {
        const art=el("div","m46picture portrait folioPortrait46"),img=el("img");img.src="static/malfoid46.png";img.alt="Малфоид в запретной секции библиотеки";art.innerHTML=artOverlay46(0,true);art.prepend(img);stage.append(art);
      }
      if(folio==="story"){
        const more=el("a","","По мотивам The Malfoid Affair · Ryder23 · Глава 1 ↗");
        more.href="https://www.webnovel.com/book/37226099808982105/99942361982892858";
        more.target="_blank";more.rel="noopener noreferrer";
        plate.append(sub("Личное дело  ·  01"),h("Письмо, которое велели сжечь"),
          ...(s.reading_room===true?[btn(row(icon46("book-open",16),"Читальный зал"),()=>readLibraryStory46(true),false,"folioReadLibrary46")]:[]),
          el("p","","Невилл задал давнему другу один вопрос. Как вышло, что тот женился на девушке, которую когда-то терпеть не мог? Ответ Гарри доверил Рону. Письмо следовало прочесть один раз и сжечь, прежде чем оно попадёт к родне Драконии."),
          el("p","","Сентябрь 1991-го. Перед дверями Большого зала Дракония Люсия Малфой попросила взглянуть на знаменитый шрам. Разглядела, засмеялась и призналась, что по рассказам представляла его куда внушительнее. Впервые за весь вечер Гарри было интересно, что о нём скажут дальше."),
          el("p","","Она знала, каково это, когда твоя фамилия входит в комнату раньше тебя. Тогда Гарри услышал в её словах только хвастовство."),more,el("div","chapterDivider46","✦"),
          sub("Характер  ·  В нашей Академии"),h("Привычки хранительницы"),
          el("p","","Малфоид горда, любопытна и замечает чужое замешательство раньше всех. Когда её просят о помощи, она сперва проверяет, насколько хорошо ты подготовился. Если ответишь ей такой же колкостью, в уголках глаз мелькнёт улыбка."),
          el("p","","Попробуй задержаться в библиотеке после отбоя. Она обязательно напомнит о правилах. А утром на твоём столе окажется нужная книга с закладкой на странице, которую ты вчера так и не нашёл."));
      }else if(folio==="map"){
        plate.append(sub("Созвездие · "+n+" / 6"));
        const links=el("div","m46runes");
        marks46[0].forEach((label,i)=>{
          const gem=el("span","runeGem46",icon46(i<n?["sparkles","orbit","moon","sun","feather","crown"][i]:"lock",18));
          const r=btn(row(gem,el("b","",label)),()=>choose(i),false,i<n?"lit":"");r.setAttribute("aria-label",label);r.setAttribute("aria-pressed",String(i===idx));links.append(r);
        });
        plate.append(links,el("div","runeRead46",el("b","",marks46[0][idx]),sub(gifts46[0][idx]),sub(idx<n?"Активно":"Откроется с экземпляром "+(idx+1))));
      }else if(folio==="wand"){
        const heading=el("div","thornHeading46",sub("Оружие Малфоид"),h(s.names[1]),el("div","m46gilt","★ ★ ★ ★ ★"));
        const links=el("div","m46links");
        marks46[1].forEach((label,i)=>{
          const r=btn(["I","II","III","IV","V","VI"][i],()=>choose(i),false,i<n?"lit":"");r.setAttribute("aria-label",label);r.setAttribute("aria-pressed",String(i===idx));links.append(r);
        });
        const detail=el("div","thornDetails46",row(el("b","","Связь с палочкой"),sub(n+" / 6 копий")),links,row(el("b","",marks46[1][idx]),sub(idx>=n?"Нужна копия №"+(idx+1):s.lines[0].copies?"Активно":"Нужна Малфоид")),sub(gifts46[1][idx]));
        plate.append(heading,wandGrowth(s),detail);
      }else{
        plate.append(sub("Хозяйка запретной секции"),h(s.names[0]),el("div","m46gilt","★ ★ ★ ★ ★"),...portraitGrowth(s));
      }
      const foot=el("div","folioFoot46",btn(row(icon46("play",16),"Повтор призыва"),()=>replay([k]),!v.copies),s.lines.every(l=>l.copies===6)?btn("Парный призыв",()=>replay([0,1])):"",btn("Состав и шансы",()=>{if(busy||forced||previous)return;folioPage("");summonTab="odds";if(!busy&&last)render()}));
      view.append(foot);
      return view;
    }
    let demoBatch46=null,demoSprite46=null;
    async function playLocalSample46(mode){
      const sample=window.MalfoidLocalPreview46?.summonSample;
      if(typeof sample!=="function"||busy||forced||previous)return;
      forced=true;header.lastChild.disabled=true;
      const finish=()=>{demoBatch46=null;demoSprite46=null;forced=false;header.lastChild.disabled=false};
      try{
        // The per-card preview can only play one of this banner's public 4★ prizes.
        const data=Number.isInteger(mode)
          ?{draws:last.lines[banner==="wand"?1:0].odds.filter(r=>r.id===mode&&r.stars===4&&mode>=4&&mode<=9)}
          :await sample(mode,banner);
        if(!forced||panel.hidden)return;
        if(!Array.isArray(data?.draws)||![1,10].includes(data.draws.length)||data.draws.some(d=>!Number.isInteger(d.id)||d.id<0||d.id>=last.names.length||![3,4,5].includes(d.stars))){finish();return}
        demoSprite46=typeof data.sprite==="string"?data.sprite:null;
        const draws=data.draws.map(({id,stars})=>({id,stars,demo:true}));
        if(draws.length===1){playSummonFilm46(draws[0],{repeat:true,finish});return}
        demoBatch46=draws;beginBatch();
      }catch{finish()}
    }
    function historyRow46(s,r){
      const secret=summonSecretKey46(r.id);
      const valid=Number.isInteger(r.id)&&r.id>=0&&r.id<16&&r.stars===(r.id<4?5:r.id<10?4:3)&&
        r.banner===banner&&Number.isSafeInteger(r.batch)&&r.batch>0&&Number.isInteger(r.pos)&&r.pos>=0&&r.pos<10;
      const playable=valid&&(!secret||summonDiscovered46(s,secret)&&(r.id!==2||!!s.sprite));
      const name=summonName46(s,r.id)??"Неизвестная награда";
      const item=btn(el("span","oddsArt46",summonIcon46(s,r.id)),()=>{
        if(!playable||forced||busy||previous||last!==s)return;
        forced=true;header.lastChild.disabled=true;
        playSummonFilm46(r,{repeat:true,finish:()=>{
          forced=false;header.lastChild.disabled=false;item.focus({preventScroll:true});
        }});
      },!playable,"oddsRow46 summonHistoryRow46");
      item.append(el("span","oddsName46",el("b","",name),el("small","oddsStars46","★".repeat([3,4,5].includes(r.stars)?r.stars:0))),
        sub(Number.isFinite(r.at)?date(r.at):""));
      if(playable){
        item.title="Повтор · без списания Искр";
        item.setAttribute("aria-label",name+" · "+item.title+" · "+date(r.at));
        item.append(icon46("play",16));
      }
      return item;
    }
    async function olderSummons46(s,tail){
      if(last!==s||busy||forced||previous)return;
      const top=panel.scrollTop,line=banner;
      await send("state",{before:tail.batch,pos:tail.pos});
      if(active!=="summon"||panel.hidden||banner!==line||summonTab!=="history"||last===s)return;
      const items=s.history.items.slice(),seen=new Set(items.map(x=>x.batch+"/"+x.pos));
      for(const item of last.history.items){
        const key=item.batch+"/"+item.pos;
        if(item.banner!==line||seen.has(key))continue;
        seen.add(key);items.push(item);
      }
      last.history={items,more:last.history.more&&items.length>s.history.items.length,appended:true};
      render();panel.scrollTop=top;
    }
    function summon(s){
      const k=banner==="wand"?1:0, v=s.lines[k], name=s.names[k];
      const change=i=>{
        if(i===k||busy||forced)return;
        banner=s.lines[i].banner;
        focusTab46=true;send("state");
      };
      const switcher=el("div","taskTabs46",...s.lines.map((l,i)=>{
        const b=btn(i?"Палочка":"Малфоид",()=>change(i),false,k===i?"bt current":"bt");
        b.setAttribute("aria-pressed",String(k===i));return b;
      }));
      const jump=tab=>{summonTab=tab;fail("");panel.scrollTop=0;render()};
      const heading=row(switcher);heading.classList.add("summonNav46");
      const parts=stack(heading);
      parts.classList.add("summonPage46");
      if(summonTab){
        const history=summonTab==="history";
        title46(history?"История призывов":"Шансы");
        heading.append(btn("К призыву",()=>jump("")));
        const rows=box(h(history?"История призывов":"Вероятности следующей попытки"));
        parts.append(grid(box(sub("До 5★"),h(String(90-v.five)),sub(v.guaranteed?"Следующая цель гарантирована":"50 / 50")),
          box(sub("До 4★ или выше"),h(String(10-v.four)),sub("Гарант каждые 10 попыток"))),rows);
        if(history){
          const items=s.history.items;
          if(!items.length){
            rows.classList.add("summonEmpty46");
            rows.replaceChildren(icon46("inbox",28),sub("Призывов пока нет"));
          }else{
            rows.replaceChildren(...items.map(r=>historyRow46(s,r)));
            const tail=items.at(-1),nav=row();
            if(s.history.appended)nav.append(btn("К последним",()=>send("state")));
            if(s.history.more&&Number.isSafeInteger(tail.batch)&&Number.isInteger(tail.pos))
              nav.append(btn("Более ранние",()=>olderSummons46(s,tail)));
            if(nav.children.length)rows.append(nav);
          }
        }else{
          for(const r of v.odds){
            const art=el("span","oddsArt46",summonIcon46(s,r.id));
            rows.append(el("div","oddsRow46",art,el("div","oddsName46",el("b","",summonName46(s,r.id)),el("small","oddsStars46","★".repeat(r.stars))),el("strong","",fmt(r.percent)+"%")));
          }
          rows.append(sub("Базовый шанс 5★ — 0,6%. С 74-й попытки он растёт на 6 п. п. за каждый призыв до 100%. У каждого баннера свой счётчик гаранта. Оба счётчика сохраняются при переключении."));
        }
        return parts;
      }
      heading.append(btn("Задания",()=>open("tasks")),btn("Коллекция",()=>folioPage(k?"wand":"portrait")));
      const pity=el("div","pity",row(el("b","","Гарант 5★"),el("b","gold",v.five+" / 90")),bar(v.five,90),
        sub("4★ через "+(10-v.four)+" · "+(v.guaranteed?"Цель гарантирована":"50 / 50")));
      const stage=el("div","stage",el("b","eventLabel46","Ночь в закрытой библиотеке"),
        k?el("div","summonHeadline46","Серебряный",el("br"),"терновник"):el("div","summonHeadline46","Хозяйка запретной",el("br"),"секции"),el("span","gold","★ ★ ★ ★ ★"),
        el("div","summonDesc46",k?"Сигнатурная палочка Малфоид":"Малфоид · Персонаж события"),
        row(icon46("clock-3",16),s.active?"До "+date(s.end):"Событие закрыто"),pity);
      const promo=el("div","m46hero summonSplash46 "+banner,illustrated(k,"banner"),stage);
      let start;
      promo.addEventListener("touchstart",e=>{start=e.touches[0]},{passive:true});
      promo.addEventListener("touchend",e=>{
        if(!start)return;
        const end=e.changedTouches[0],dx=end.clientX-start.clientX;
        if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(end.clientY-start.clientY))change(1-k);
        start=null;
      },{passive:true});
      const actions=row(row(btn(row(icon46("info",16),"Шансы"),()=>jump("odds")),btn(row(icon46("history",16),"История"),()=>jump("history"))),
        row(...[1,10].map(n=>btn(el("span","summonDrawLabel46",el("span","","Призвать ×"+n),el("span","summonDrawCost46",el("i","sparkRef46","✦"),fmt(15*n))),()=>send("draw",{count:n}),!s.active||s.sparks<n*15,(n===10?"major ":"")+"summonDraw46"))));
      actions.classList.add("actions");
      parts.append(promo);
      parts.append(actions,row(h("Награды 4★"),sub("4★ или выше за 10 попыток")),
        el("div","prizeGrid46",...v.odds.filter(r=>r.stars===4).map(r=>{
          const art=el("span","summonPrizeArt46"+([4,7].includes(r.id)?" summonPrizePet46":""));
          if([4,7].includes(r.id))art.append(summonIcon46(s,r.id,46));
          else art.append(icon46([5,8].includes(r.id)?"scan":"sparkles",24));
          const label=el("div","summonPrizeText46",el("b","",s.names[r.id]),sub(fmt(r.percent)+"%"));
          return el("div","summonPrize46",art,label);
        })));
      for(const q of s.queue)parts.append(box(row(summonName46(s,q.id)+" ×"+q.count,btn("Забрать на склад",()=>send("claim",{token:q.token})))));
      return parts;
    }
    let sounds=[],cues=[];
    function stopReveal(){
      dissolveFilm46?.();
      clearTimeout(timer);
      for(const id of cues)clearTimeout(id);
      for(const stop of sounds)stop?.(90);
      sounds=[];cues=[];
    }
    function cue(name,delay=0,offset=0){
      cues.push(setTimeout(()=>sounds.push(window.GameAudio?.playCaseSound(name,offset)),delay));
    }
    // Canvas choreography copied from Malfoid-v45-46-demo.html. Only the
    // server-confirmed reward is passed here; no prototype roll or economy code.
    let dissolveFilm46=null;
    function playSummonFilm46(draw,{index=0,total=1,rank=draw.stars,rapid=false,finish,skipRest=null,repeat=false}={}){
      stopReveal();
      const shot={id:draw.id,r:draw.stars},batchCursor=index,introRank=rank;
      const PI=Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),sm=x=>clamp(x)**2*(3-2*clamp(x)),ease=(t,a,b)=>sm((t-a)/(b-a)),mix=(a,b,u)=>a+(b-a)*u;
      const film=el("div","summonFilm46"+(shot.id>1?" minor":"")+(shot.id===1?" rod":"")+(shot.r===5?" five locked":shot.r===4?" violetPrize":""));
      film.setAttribute("role","dialog");film.setAttribute("aria-modal","true");film.setAttribute("aria-label",summonName46(last,draw.id,true)+" · "+draw.stars+" звезд");film.tabIndex=-1;
      const cv=el("canvas"),ctx=cv.getContext("2d",{alpha:false});
      const shortFilm=matchMedia("(prefers-reduced-motion: reduce)").matches;
      const hero="malfoid46.png",wand="thorn46.png",art={};
      for(const [key,file] of [[hero,hero],[wand,wand],["wandphone.png","wandphone46.png"]]){const image=new Image();image.src="static/"+file;art[key]=image}
      const lights46=["","","","#f5fbff","#c991ff","#ffd06a"];
      let light=lights46[shot.r],vw,vh,unit,scaleFx,raf=0,fxStart=0,fiveReady=false,nextStar=0,closed=false,pauseAt=0;
      const mid=shot.id<2?4.65:2.99;
      const desc=draw.demo?"Демонстрация · без выдачи":shot.id===0?"Хозяйка запретной секции":shot.id===1?"Сигнатурная палочка Малфоид":[draw.refund?"Повтор · +"+fmt(draw.refund)+" Искр":"Новая награда",draw.key?"Ключ архива":"",draw.queued?"Ожидает места":""].filter(Boolean).join(" · ");
      const stars=el("div","rarity");stars.style.color=shot.r===4?"#ffda69":light;for(let k=0;k<shot.r;k++)stars.append(el("i","","★"));
      const next=btn(index+1>=total?(repeat?"Вернуться →":"К итогам →"):"Дальше →",proceed,false,"finish");
      const skipButton=btn("Пропустить ›",()=>{if(shot.r!==5)complete(skipRest||finish)},false,"filmSkip46");skipButton.hidden=shot.r===5;
      const filmCaption=el("div","caption",el("div","label",shot.id<2?(shot.id?"Сигнатурное оружие":"Персонаж события"):"Награда"),el("div","serif",summonName46(last,draw.id,true)),stars,sub(draw.demo?"Демонстрация · без выдачи":repeat?"Повтор · без списания Искр":desc),next);
      filmCaption.style.opacity="0";
      const meter=el("div","batchMeter",el("b","",String(index+1).padStart(2,"0")),el("span",""," / "+String(total).padStart(2,"0")),el("div","",...Array.from({length:total},(_,i)=>el("i",i<index?"past":i===index?"now":""))));
      film.append(cv,filmCaption,el("div","skip",skipButton));
      if(total===10)film.append(meter);
      let medal;
      if(shot.id>1){medal=el("div","dropMedal"+([2,3,4,7].includes(shot.id)?" petFull":"")+(Object.hasOwn(summonBands46,shot.id)?" wideAward":""),rewardArt46(draw,true));film.append(medal)}
      const oldOverflow=document.body.style.overflow;
      document.body.style.overflow="hidden";
      document.body.append(film);film.focus({preventScroll:true});
      const reelLight=t=>lights46[batchCursor===0&&t<2.82?introRank:shot.r];
      function medallionFrame(t,mid){
        if(!medal)return;
        const key=summonSecretKey46(shot.id);
        if(key)window.MalfoidRelic46?.filmRelic?.(ctx,key,vw,vh,t,mid);
        const r=ease(t,mid-.08,mid+.53),y=shortFilm?0:Math.sin((t-mid)*2.1)*5;
        medal.style.opacity=r;
        medal.style.transform='translate(-50%,calc(-50% + '+y+'px)) scale('+(r*.35+.65)+')';
        if(total===1&&shot.r!==5&&r===1&&skipButton.textContent!=="Готово")skipButton.textContent="Готово";
      }
      function showStars(t,mid){
        const five=shot.r===5,a=stars.children;
        if(!five&&shot.r!==4){for(let i=0;i<a.length;i++)a[i].style.transform='scale('+ease(t,mid+.32+i*.105,mid+.55+i*.105)+')';return}
        const u=t-mid-.34,spacing=five?.205:.145;
        while(nextStar<a.length&&(shortFilm||u>=nextStar*spacing))a[nextStar++].classList.add('lit');
        if(five&&!fiveReady&&(shortFilm||u>=(a.length-1)*.205+.39)){fiveReady=true;film.classList.remove('locked')}
      }
      let dots=Array.from({length:200},(_,i)=>[i*2.39996,(Math.sin(i*123.3)+1)/2,(Math.sin(i*56.1)+1)/2])
function halo(x,y,r,col,a){if(a<=0||r<=0)return;let c=ctx;c.save();c.globalAlpha*=clamp(a);c.translate(x,y);c.scale(r,r);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(.24,col+'88');g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
function pathFx(points,fill,stroke,width=1,close=true){let c=ctx;c.beginPath();for(let [x,y] of points)c.lineTo(x,y);if(close)c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}}
function shine(x,y,r,a=1,col='#ffedb9'){if(a<=0)return;let c=ctx;c.save();c.globalAlpha*=clamp(a);c.translate(x,y);c.scale(r,r);pathFx([[0,-1],[.12,-.12],[.72,0],[.12,.12],[0,1],[-.12,.12],[-.72,0],[-.12,-.12]],col);c.restore()}
function ink(x,y,w,h,colors){let g=ctx.createLinearGradient(x,y,w,h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function ring(t,r,a){let c=ctx;c.save();c.globalAlpha*=a;c.rotate(t);c.strokeStyle=light;c.lineWidth=.85
for(let i of [1,.965,.79]){c.beginPath();c.arc(0,0,r*i,0,2*PI);c.stroke()}
for(let i=0;i<48;i++){c.rotate(PI/24);if(i%6===0)shine(r*.88,0,12,1,light);else pathFx([[r*.9,0],[r*.94,0]],null,light)}
for(let j of [0,1]){c.rotate(PI/4);pathFx([[0,-r],[r,0],[0,r],[-r,0]],null,light)}
c.restore()}
function bookFx(t){
const c=ctx,opening=ease(t,.22,1.42),power=ease(t,1.24,2.95),tilt=.12+opening*.83-power*.34,rot=.18*Math.sin(t*1.7)
c.save();c.translate(-103*(1-opening),12+opening*53-25*power+6*Math.cos(4*t));c.rotate(-.08+.08*opening)
function proj(x,y,z){let X=x*Math.cos(rot)-z*Math.sin(rot),Z=z*Math.cos(rot)+x*Math.sin(rot),Y=y*Math.cos(tilt)-Z*Math.sin(tilt),k=875/(875-Z*Math.cos(tilt)-y*Math.sin(tilt));return [X*k,Y*k]}
function sheet(angle,z,cover=false,printed=false,curve=0){
let co=Math.cos(angle),si=Math.sin(angle)
function pt(u,v){let x=u*(cover?212:201),y=(v-.5)*(cover?290:277),bend=Math.sin(PI*u)*curve;return proj(co*x-si*bend,y,z+si*x+co*bend+Math.sin(PI*u)*11)}
function edge(u1,v1,u2,v2){let pts=[];for(let i=0;i<=12;i++)pts.push(pt(mix(u1,u2,i/12),mix(v1,v2,i/12)));return pts}
function rect(q){return [...edge(q,q,1-q,q),...edge(1-q,1-q,q,1-q)]}
let g=ink(...pt(0,.5),...pt(1,.5),cover?['#021d19','#165047','#092a28','#031410']:['#916043','#f4ddb6','#fffae5','#d8b27e'])
pathFx(rect(0),g,cover?'#ffcd79':'#ab8157',cover?3:1)
if(cover){for(let q of [.035,.06,.105])pathFx(rect(q),null,'#ebc07c',q===.06?2:1)
for(let i=0;i<4;i++){let p=pt(i%2?.87:.13,i>1?.87:.13);shine(...p,13)}
for(let f of [.33,.315,.24])pathFx(dots.slice(0,80).map((_,i)=>pt(.5+f*Math.cos(i*PI/40),.5+.73*f*Math.sin(i*PI/40))),null,'#f3d09a',1)
if(angle<1.24){let center=pt(.5,.51);c.save();c.translate(...center);c.scale(Math.cos(angle),1);c.fillStyle='#ffdc96';c.textAlign='center';c.font='italic 76px Georgia';c.fillText('M',0,24);c.restore()}}
else if(printed){pathFx(rect(.07),null,'#916438',1);for(let j=0;j<20;j++){if(j>6&&j<13)continue;let v=.12+j*.04;pathFx(edge(.14,v,.83-.12*Math.sin(j*8)**2,v),null,'#78522b70',1.8,false)}
pathFx(Array.from({length:41},(_,i)=>pt(.5+.13*Math.cos(i*PI/20),.5+.096*Math.sin(i*PI/20))),null,'#99773c',1);shine(...pt(.5,.5),19,1,'#a87936')}
}
sheet(0,-14,true);for(let z=-12;z<=0;z+=3)sheet(0,z,false,z===0)
if(opening<.98)sheet(PI*opening,4,true)
else{sheet(PI,-13,true);for(let z=-10;z<=0;z+=3)sheet(PI,z,false,z===-1)}
for(let j=0;j<12;j++){let v=ease(t,.64+.119*j,1.38+.119*j);if(v>0&&v<1)sheet(v*PI,5,false,true,36*Math.sin(PI*v))}
bookLight46(c,t,power,light)
c.restore()}
function snake(t){
let c=ctx,p=ease(t,3.01,4.61),end=PI*2.55*p
function pt(q){let r=230-q*18;return [r*Math.cos(q+.4),r*.81*Math.sin(q+.4)+16*Math.cos(q*4)]}
for(let i=0;i<158;i++){let q=end-(158-i)*.033;if(q<0)continue;let u=i/158,r=2+10*u;c.save();c.translate(...pt(q));let a=pt(q+.01),d=pt(q);c.rotate(Math.atan2(a[1]-d[1],a[0]-d[0]));c.scale(r/10,r/10);c.fillStyle=ink(0,-10,0,10,['#9df4bb','#22876d','#063c32','#a6ffeb']);c.beginPath();c.ellipse(0,0,Math.max(9,65/r),11,0,0,PI*2);c.fill();c.strokeStyle='#c1eedd40';c.stroke();if(i===157){pathFx([[-9,-9],[9,-19],[31,-11],[40,0],[31,11],[9,19],[-9,9]],'#134f3d','#abffd3',2);for(let k of [-1,1])shine(16,k*10,5)}c.restore()}
halo(...pt(end),60,'#4ef9ae',.65)}
let wandClip46;
function rod(t){
let c=ctx,k=ease(t,3.18,4.48),open=ease(t,2.78,3.63)
c.save();c.translate(0,36);c.rotate(-.18)
// A bevelled dark-silver case, gold wire inlay and a recessed green velvet bed.
// The lid still pivots on the same hinge with the original signed projection.
const gold=['#50331c','#b17a42','#fff2b5','#e9bd76','#704b2a']
const gild=(y,z)=>ink(0,y,0,z,gold)
function plate(z,inside,cover=false){
 const sign=z<0?-1:1,end=Math.max(8,Math.abs(z))*sign,bevel=Math.min(9,Math.abs(end)/3)*sign
 const shape=(x,a,b,d)=>[[-x,a+d],[-x+9,a],[x-9,a],[x,a+d],[x,b-d],[x-9,b],[-x+9,b],[-x,b-d]]
 const outer=shape(246,0,end,bevel)
 c.save()
 pathFx(outer,ink(0,0,0,end,['#152526','#38504c','#10191b','#03080b']),gild(0,end),3)
 if(Math.abs(end)>19){
  pathFx(shape(239,4*sign,end-4*sign,bevel*.8),null,'#805935',1)
  pathFx(shape(234,8*sign,end-8*sign,bevel*.65),null,'#f7d69a',.9)
  pathFx(shape(225,12*sign,end-12*sign,bevel*.45),inside?ink(0,0,0,end,['#0c2625','#244f41','#132b29','#071616']):ink(0,0,0,end,['#0d2427','#31524b','#13272a','#091519']),'#8d693d',1.1)
  // Thin repeating gold-thread filigree and corner escutcheons,
  // restrained enough to frame rather than hide the real wand.
  for(let x=-212;x<=212;x+=24){
   for(const y of [9*sign,end-9*sign]){
    pathFx([[x-5,y],[x,y+2.5*sign],[x+5,y],[x,y-2.5*sign]],null,'#c79a62',.65)
   }
  }
  for(const side of [-1,1]){
   const x=side*218,y=end*.5
   pathFx([[x-side*13,y-12*sign],[x,y-19*sign],[x+side*9,y],[x,y+19*sign],[x-side*13,y+12*sign]],gild(y-19,y+19),'#513620',.9)
   shine(x,y,5,.6,'#ffefba')
  }
  if(!inside){
   for(const q of [0,.9,1.8]){
    pathFx(Array.from({length:49},(_,i)=>[(82+q*10)*Math.cos(i*PI/24),(13+q*3)*Math.sin(i*PI/24)+end*.5]),null,'#c4995f',.8)
   }
   pathFx([[-13,end*.5],[0,end*.5-8],[13,end*.5],[0,end*.5+8]],'#173f32','#eac381',1.1)
  }else{
   // Recessed inner cushion: very fine longitudinal velvet fibres.
   for(let j=0;j<14;j++){let y=mix(17*sign,end-17*sign,j/13);pathFx([[-207,y],[207,y]],null,j%2?'#8cc6ad0e':'#020c0b27',.7,false)}
  }
 }
 c.restore()
}
plate(95,true)
if(open>.5)plate(95*Math.cos(open*PI),true,true)
c.save();c.translate(0,45-k*102);c.rotate(-.38*k);
const image=art[wand];
// Paint the original high-resolution carved silver thorn, isolated by its
// exact source silhouette. It includes the emerald and the real metal
// ridges; no approximate flat replacement or stretch is used.
if(typeof Path2D!=="undefined"&&image?.complete&&image.naturalWidth){
 wandClip46??=new Path2D(thornContour46);
 const dx=1618-400,dy=113-717,len=Math.hypot(dx,dy),factor=485/len;
 c.save();c.translate(-239,0);c.scale(factor,factor);c.rotate(-Math.atan2(dy,dx));c.translate(-400,-717);
 c.save();c.clip(wandClip46);c.drawImage(image,0,0,1774,887);c.restore();
 c.strokeStyle='#f7dfb6';c.lineWidth=1.8;c.globalAlpha*=.72;c.stroke(wandClip46);
 c.restore();
 // Delicate specular sparks follow the taper and emerald rather than
 // overpainting the source carving.
 halo(-210,1,39,'#39ffb7',.54);shine(-216,-4,9,.48,'#dcffe6');
 shine(243,0,24*k,.85);shine(104,-2,5,.35,'#fff5dc');
}else{
 // Canvas-less test/fallback retains a readable metal wand silhouette.
 const silver=['#293b38','#d3e9d8','#fff9e8','#849d92','#3b514d','#d9f2e5'];
 pathFx([[-198,-8],[243,-1],[246,0],[243,2],[-198,9]],ink(0,-7,0,9,['#171d18','#c5cfb9','#504c38','#e4bc87','#1a201d']),'#f1d0a6',1)
 for(let j=0;j<14;j++){c.save();c.translate(-208+j*8,0);c.rotate(j*.19);c.fillStyle=ink(-9,-12,6,12,silver);c.beginPath();c.ellipse(0,0,8,17-j*.4,0,0,PI*2);c.fill();c.restore()}
 pathFx([[-239,0],[-215,-17],[-189,0],[-215,17]],ink(-218,-15,-213,16,['#bbffd5','#02bb85','#003726']),'#fff3be',3)
 halo(-215,0,46,'#26ffaa',.9);shine(243,0,24*k)
}
c.restore()
if(open<=.5)plate(95*Math.cos(open*PI),false,true)
c.restore()}

function paint(t){
light=reelLight(t);let c=ctx,w=vw,H=vh,epic=shot.r===5,weapon=shot.id===1,main=shot.id<2,mid=epic&&main?4.65:2.99,end=epic&&main?5.32:3.58,flash=ease(t,mid-.42,mid)*(1-ease(t,mid,end)),reveal=ease(t,mid-.05,end),k=unit,im=art[weapon?wand:hero]
c.setTransform(scaleFx,0,0,scaleFx,0,0);c.fillStyle='#050e10';c.fillRect(0,0,w,H)
if(t<end){c.save();c.globalAlpha=.35;let W=Math.max(w*3.8,H*2.45);if(art[hero].complete&&art[hero].naturalWidth)c.drawImage(art[hero],0,(.5-H/W)*art[hero].height,w/W*art[hero].width,H/W*art[hero].width,0,0,w,H);c.restore()}
c.save();c.translate(w/2,H*.48);c.scale(k,k)
if(t<end){let v=ease(t,.05,1),p=ease(t,2.45,3.05);halo(0,0,405,light,.12+v*.17);ring(t*.19,229+10*Math.sin(t),v*.55);ring(-t*.28,165+65*p,v*.38)
if(batchCursor<=0&&t<3.12){c.save();c.globalAlpha=1-p;let z=.75+v*.16+p*.9;c.scale(z,z);bookFx(t);c.restore()}
if(t>2.65&&epic&&main){c.save();c.globalAlpha=sm((t-2.65)/.42);if(weapon)rod(t);else snake(t);c.restore()}
if(t>2.25&&t<3.45){let f=sm((t-2.25)/.66)*(1-sm((t-2.91)/.54));halo(0,0,485,light,f*.66);shine(0,0,79*f,f*.54)}}
c.restore()
if(t>=mid-.05){c.save();c.globalAlpha=sm((t-mid+.05)/.12)
if(main){let W=Math.max(w,H*(w/H<1?(weapon?1:1.63):1.95)),h=W/2,px=(w-W)*(weapon?.56:.78),py=(H-h)*(w/H<1?.13:.16)
let tall=weapon&&w/H<.86;if(tall){im=art['wandphone.png'];W=Math.max(w,Math.min(w*1.1,H*.562));h=W*(im.naturalHeight||1708)/(im.naturalWidth||941);px=(w-W)*.5;py=(H-h)*.12} if(im.complete&&im.naturalWidth)c.drawImage(im,px,py,W,h);revealLights46(c,t-mid,weapon,tall,px,py,W,h)
c.fillStyle=w/H<1?ink(0,H*.25,0,H*.95,['#07131100','#06110c61','#030c08']):ink(0,0,w*.85,0,['#030f0cec','#05130e75','#01090700']);c.fillRect(0,0,w,H)
if(weapon){let u=ease(t,4.86,6.25);let x=px+W*(tall?.236+u*.633:.31+u*.61),y=py+h*(tall?.504-.395*u:.735-.615*u);halo(x,y,100*k,'#fbebbf',.66);shine(x,y,(28+16*Math.sin(t*7))*k)}
}else{c.translate(w/2,H*.4);c.scale(k,k);halo(0,0,290,light,.5);ring(t*.14,178,.9);shine(0,0,100,.9,light)}
c.restore()}
c.save();c.globalCompositeOperation='lighter'
for(let [i,j,z] of dots.slice(0,w<600?94:168)){let x=(Math.cos(i+.3*t)*(.12+z*.98)*w*.67+w*.5),y=H*((j+2-t*(.043+.045*z))%1);let f=(.48+.38*Math.sin(t*3+i))*(t<mid?1:.52);shine(x,y,(1+z*3)*k,f,light)
if(t>1.3&&t<end&&z>.38){let q=(j+t*.61)%1,a=i+q*3+t,r=205*q;shine(w/2+Math.cos(a)*r*k,H*.55-(375*q-64*q*Math.sin(a))*k,6*k,Math.sin(q*PI),light)}}
c.restore();if(flash>0){c.fillStyle=light;c.globalAlpha=flash*.73;c.fillRect(0,0,w,H);c.globalAlpha=1;halo(w*.5,H*.48,Math.max(w,H)*.76,'#fff7e8',flash*.76)}
flareSeal(t,mid);medallionFrame(t,mid);let title=filmCaption;title.style.opacity=reveal;title.style.transform='translateY('+20*(1-reveal)+'px)';showStars(t,mid)
}
function bookLight46(c,t,p,color){
 if(p<=0)return
 c.save()
 const alpha=c.globalAlpha
 function fog(x,y,rx,ry,angle,tint,a){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  for(const [f,v] of [[0,'ff'],[.16,'db'],[.36,'87'],[.66,'27'],[1,'00']])g.addColorStop(f,tint+v)
  c.globalAlpha=alpha*a;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 c.globalCompositeOperation='screen'
 fog(0,-62,190+p*146,158+p*142,0,color,p*.66)
 const crest=p**.64
 for(let i=0;i<11;i++){
  const a=(i-5)*.11+.063*Math.sin(t*1.9+i),r=(.71+.28*Math.sin(i*7.7+t))*crest
  fog(Math.sin(a)*86*r,-92*r,6+8*r,194*r,a,color,.29*crest)
 }
 fog(0,-23,34+46*p,78+65*p,0,color,.84*crest)
 fog(0,-8,16+14*p,83+45*p,0,'#fff6df',.75*crest)
 fog(0,-8,145*crest,3.8,0,color,.74*p)
 for(let i=0;i<42;i++){
  const q=(t*(.33+.025*(i%9))+i*.618)%1,y=4-q*(175+50*Math.cos(i)),x=Math.sin(i*27+t+q*1.6)*(12+q*94)
  fog(x,y,1+i%3,2+i%4,.17*Math.cos(i),i%2?color:'#fffbed',Math.sin(Math.PI*q)*crest)
 }
 c.restore()
}
function flareSeal(t,mid){
 if(shortFilm||(shot.r!==5&&!(batchCursor===0&&introRank===5&&t<mid))||t<.42||t>mid+1.24)return
 const c=ctx,z=unit,x=vw*.5,y=vh*.48
 c.save();c.globalCompositeOperation='lighter';c.translate(x,y);c.scale(z,z)
 const p=ease(t,.42,mid-.32)
 if(p<1){
  const point=(i,a)=>{
   const theta=i*2*Math.PI/5+4.1*a+2.7*a*a
   const r=(244+25*Math.sin(a*6.28))*(1-ease(a,.68,1))
   return [Math.cos(theta)*r,Math.sin(theta)*r*.82-28*(1-a)]
  }
  for(let i=0;i<5;i++){
   const v=ease(t,.42+i*.18,1.12+i*.18)*(1-ease(p,.84,1))
   if(!v)continue
   const a=point(i,p)
   for(let j=0;j<12;j++){
    const f=1-j/12,h=point(i,p-.006*j),k=point(i,p-.006*(j+1))
    c.beginPath();c.moveTo(...h);c.lineTo(...k);c.lineWidth=1.9*f;c.strokeStyle='rgba(255,199,101,'+(.55*v*f)+')';c.stroke()
   }
   halo(...a,21,'#ffb03d',.25*v);shine(...a,7+2*Math.cos(t*7+i),v)
  }
 }
 const u=ease(t,mid,mid+1.24)
 if(u>0&&u<1)for(let i=0;i<35;i++){
  const angle=i*2.39996,r=(65+u*(220+i%7*34)),dx=Math.cos(angle)*r,dy=Math.sin(angle)*r
  shine(dx,dy,2+i%5,(1-u)*.92,'#ffda88')
 }
 c.restore()
}
const artLights46=[
 {paths:['M750 607C720 501 902 526 956 465C1018 395 859 416 909 320Q933 277 995 295','M1379 288C1451 367 1515 355 1565 321S1647 375 1586 409S1482 398 1458 381','M658 688Q799 739 875 618C910 568 850 503 977 421Q1022 350 1093 385'],
  stars:[[972,286,.42],[1151,226,.24],[1179,490,.36],[1533,349,.32],[1224,558,.2]]},
 {paths:['M476 771C289 765 347 569 574 568C804 567 955 740 1084 544C1200 368 881 284 836 425C780 601 1181 571 1322 363C1425 211 1166 224 1347 137C1453 86 1561 71 1618 113'],stars:[[1618,113,.75],[519,635,.35],[1016,392,.25]]}
]
const revealPaths46=[]
function revealLights46(c,t,weapon,tall,px,py,width,height){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||typeof Path2D==='undefined')return
 const id=+!!weapon,light=artLights46[id]
 const paths=revealPaths46[id]??=light.paths.map(d=>new Path2D(d))
 c.save()
 c.translate(px,py)
 c.scale(width/1774,height/887)
 // Compact portrait export has the tip at (86.9%,10.9%) and gem at (23.6%,50.4%).
 if(tall){c.translate(-111,21.5);c.scale(1.022,.671)}
 c.globalCompositeOperation='lighter'
 c.lineWidth=3;c.strokeStyle='#ffebba';c.lineCap='round'
 c.setLineDash([1,17,2,34])
 paths.forEach((p,i)=>{c.lineDashOffset=-45*(t+i*1.7);c.stroke(p)})
 c.setLineDash([])
 for(const [j,[x,y,s]] of light.stars.entries()){
  const a=.5+.5*Math.sin(2.4*t+j*2)
  c.save();c.translate(x,y);c.rotate(.56*a);c.scale(s,s)
  const g=c.createRadialGradient(0,0,0,0,0,110)
  g.addColorStop(0,'#fff6dfcf');g.addColorStop(1,'#ffecbf00')
  c.fillStyle=g;c.globalAlpha*=.46+.52*a;c.fillRect(-110,-110,220,220)
  c.fillStyle='#fffbec';c.beginPath()
  const r=42+40*a;c.moveTo(0,-r)
  for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r,0);c.rotate(Math.PI/2)}
  c.fill();c.restore()
 }
 c.restore()
}


      function sizeFilm(){vw=film.clientWidth;vh=film.clientHeight;unit=Math.min(vw/570,vh/540);scaleFx=Math.min(devicePixelRatio,2.5,3200/Math.max(vw,vh),Math.sqrt(5800000/(vw*vh)));cv.width=vw*scaleFx;cv.height=vh*scaleFx}
      function currentTime(){return Math.max(0,((pauseAt||performance.now())-fxStart)/1000)}
      function originalCue(offset){cue(shot.id===0?"summonGold":shot.id===1?"summonWand":shot.r===5?"summonPet":shot.r===4?"summonPurple":"summonBlue",0,offset)}
      function clearAudio(){for(const id of cues)clearTimeout(id);for(const stop of sounds)stop?.(90);sounds=[];cues=[]}
      function frame(){if(closed)return;const t=currentTime();paint(t);if(t<12)raf=requestAnimationFrame(frame)}
      function resize(){if(!closed){sizeFilm();paint(shortFilm?7:currentTime())}}
      function complete(fn){if(closed)return;cleanup();fn?.()}
      function proceed(){if(closed||shot.r===5&&!fiveReady)return;if(!shortFilm&&currentTime()<mid-.45){clearAudio();fxStart=performance.now()-(mid+.04)*1000;originalCue(mid);paint(mid+.04);return}complete(finish)}
      function key(e){if(!['Enter',' ','ArrowRight','Escape'].includes(e.key))return;if(e.repeat)return;e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape'&&shot.r!==5)complete(skipRest||finish);else proceed()}
      function visibility(){if(shortFilm)return;if(document.hidden){pauseAt=performance.now();cancelAnimationFrame(raf);clearAudio()}else if(pauseAt){fxStart+=performance.now()-pauseAt;pauseAt=0;originalCue(currentTime());raf=requestAnimationFrame(frame)}}
      function cleanup(){if(closed)return;closed=true;dissolveFilm46=null;cancelAnimationFrame(raf);clearAudio();window.removeEventListener('resize',resize);document.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);film.remove();document.body.style.overflow=oldOverflow}
      dissolveFilm46=cleanup;
      film.addEventListener('click',e=>{if(!e.target.closest('button'))proceed()});window.addEventListener('resize',resize);document.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',visibility);
      sizeFilm();const start=rapid&&!shortFilm?(shot.r===5?(shot.id<2?2.65:1.55):mid-.36):0;fxStart=performance.now()-1000*start;
      if(shortFilm){paint(7);for(const image of Object.values(art))image.addEventListener('load',()=>{if(!closed)paint(7)},{once:true})}else{originalCue(start);raf=requestAnimationFrame(frame)}
    }
    function beginBatch(){
      stopReveal();cardIndex=0;skip=false;panel.scrollTop=0;forced=true;header.lastChild.disabled=true;reveal();
    }
    function rewardArt46(d,solo=false){
      const id=d.id;
      if(summonSecretKey46(id)){
        const s=d.demo&&demoSprite46?{...last,sprite:demoSprite46}:last;
        return el("div",solo?"m46art":"beast",summonRelic46(s,id,solo?460:128,true,solo));
      }
      if(solo)return el("div","m46art",summonIcon46(last,id,460,true));
      if(id===0||id===10)return el("span","prizeArt pa"+id);
      if(id===1)return el("span","prizeArt pa1",el("span","rodCenter"));
      if(id===4||id===7)return el("span","beast",summonIcon46(last,id));
      if(Object.hasOwn(summonBands46,id))return el("span","prizeFrame framedBand",summonBand46(id),icon46("image",18));
      if(Object.hasOwn(summonFrames46,id))return el("span","prizeFrame",summonRing46(id),icon46(summonFrames46[id][1],32));
      return el("span","prizeFrame",summonMotion46(id),icon46(id===9?"feather":"sparkles",40));
    }
    function reveal(){
      stopReveal();
      const draws=demoBatch46||last.draws;
      if(skip)while(cardIndex<draws.length&&draws[cardIndex].stars!==5)cardIndex++;
      const d=draws[cardIndex];
      forced=!!d;header.lastChild.disabled=forced;
      panel.scrollTop=0;
      if(!d){
        const leave=()=>{demoBatch46=null;demoSprite46=null;render()};
        const cards=el("div","m46results resultCards"+(draws.length===1?" single":""));
        const showSummary=()=>{stopReveal();section.replaceChildren(results);decorateCurrency46(section)};
        [...draws].sort((a,b)=>b.stars-a.stars).forEach((item,i)=>{
          const art=rewardArt46(item);
          const extra=[item.refund?"✦ +"+fmt(item.refund):"",item.key?"⚿":"",item.queued?"В очереди":""].filter(Boolean).join(" ");
          const foot=el("div","cardFoot",el("div",extra?"comp":"newDrop",extra||(item.demo?"Демо":"Новое")),
            el("div","dropName",last.names[item.id]),el("div","goldStars","★".repeat(item.stars)));
          const inside=el("div","cardInside",el("span","starTip","✦"),art,foot);
          const card=btn(el("div","frameCut",inside),()=>{
            forced=true;header.lastChild.disabled=true;
            playSummonFilm46(item,{repeat:true,finish:()=>{forced=false;header.lastChild.disabled=false;showSummary()}});
          },false,"bt resultCard star"+item.stars);
          card.style.setProperty("--j",i);
          card.append(el("div","plume"),el("i","pointerStar","✧"));
          cards.append(card);
        });
        const saved=draws.reduce((sum,x)=>sum+(x.refund||0),0);
        const summaryClose46=btn(icon46("x",23),leave,false,"finishSummary bt");summaryClose46.setAttribute("aria-label","Закрыть");
        const summary=el("div","conclusion",
          row(stack(el("div","label",(demoBatch46?"ДЕМО  /  ":"АРХИВ  /  ")+(banner==="wand"?"СЕРЕБРЯНЫЙ ТЕРНОВНИК":"МАЛФОИД")),el("div","serif","Итоги призыва")),summaryClose46),
          cards,el("div","rrBottom",stack(el("b","",demoBatch46?"Предпросмотр без выдачи":saved?el("span","summonRefundTag46","За повторы",el("i","sparkRef46","✦"),"+"+fmt(saved)):"Все награды новые"),sub(demoBatch46?"Баланс, гарант и история сохранены.":"Нажми на награду, чтобы посмотреть её ещё раз.")),btn("Продолжить →",leave,false,"ok")));
        const results=el("div","summary46",el("div","constellation"),summary);
        showSummary();
        return;
      }
      const advance=()=>{cardIndex++;reveal()};
      const skipMore=()=>{skip=true;cardIndex++;reveal()};
      playSummonFilm46(d,{index:cardIndex,total:draws.length,rank:Math.max(...draws.map(x=>x.stars)),rapid:cardIndex>0,finish:advance,skipRest:skipMore});
    }
  };
})();
