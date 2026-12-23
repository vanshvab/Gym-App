/* OVERHUMAN — icons
   Lucide line icons (ISC License, Copyright (c) Lucide Contributors; folder-plus,
   clipboard-plus and person-swimming included) — the
   open set closest to SF Symbols at their regular weight — and a level dumbbell
   drawn for the training tab on the same grid, same stroke, same corners. Inline, nothing is fetched.

   Never filled. A filled glyph next to outlined ones reads as a different
   family; the live tab is told apart by a heavier stroke and full colour,
   the rest of the bar stays at the same weight in grey.

   icon(name,size,_,strong) returns the markup; an unknown name renders
   nothing rather than a broken box.                                        */
const ICON={
"pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\" /> <circle cx=\"12\" cy=\"10\" r=\"3\" />",
"locate": "<polygon points=\"3 11 22 2 13 21 11 13 3 11\" />",
"copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\" /> <path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\" />",
"folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />",
"folderPlus": "<path d=\"M12 10v6\" /> <path d=\"M9 13h6\" /> <path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />",
"clipboardPlus": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /> <path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /> <path d=\"M9 14h6\" /> <path d=\"M12 17v-6\" />",
"archive": "<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\" /> <path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\" /> <path d=\"M10 12h4\" />",
"back": "<path d=\"m15 18-6-6 6-6\" />",
"briefcase": "<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\" /> <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\" />",
"bag": "<path d=\"M16 10a4 4 0 0 1-8 0\" /> <path d=\"M3.103 6.034h17.794\" /> <path d=\"M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z\" />",
"barbell": "<rect x=\"1.5\" y=\"8\" width=\"3\" height=\"8\" rx=\"1.2\"/><rect x=\"4.5\" y=\"4\" width=\"4\" height=\"16\" rx=\"1.6\"/><path d=\"M8.5 12h7\"/><rect x=\"15.5\" y=\"4\" width=\"4\" height=\"16\" rx=\"1.6\"/><rect x=\"19.5\" y=\"8\" width=\"3\" height=\"8\" rx=\"1.2\"/>",
"bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\" /> <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" />",
"calendar": "<path d=\"M8 2v3\" /> <path d=\"M16 2v3\" /> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" /> <path d=\"M3 9h18\" />",
"camera": "<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\" /> <circle cx=\"12\" cy=\"13\" r=\"3\" />",
"check": "<path d=\"M20 6 9 17l-5-5\" />",
"image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /> <circle cx=\"9\" cy=\"9\" r=\"2\" /> <path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\" />",
"comment": "<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\" />",
"heart": "<path d=\"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z\" />",
"globe": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\" /> <path d=\"M2 12h20\" />",
"lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /> <path d=\"M7 11V7a5 5 0 0 1 10 0v4\" />",
"userPlus": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" /> <path d=\"M19 8v6\" /> <path d=\"M22 11h-6\" />",
"send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\" /> <path d=\"m21.854 2.147-10.94 10.939\" />",
"clock": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 6v6l4 2\" />",
"close": "<path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" />",
"crew": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /> <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" />",
"down": "<path d=\"m6 9 6 6 6-6\" />",
"download": "<path d=\"M12 15V3\" /> <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /> <path d=\"m7 10 5 5 5-5\" />",
"drag": "<circle cx=\"9\" cy=\"12\" r=\"1\" /> <circle cx=\"9\" cy=\"5\" r=\"1\" /> <circle cx=\"9\" cy=\"19\" r=\"1\" /> <circle cx=\"15\" cy=\"12\" r=\"1\" /> <circle cx=\"15\" cy=\"5\" r=\"1\" /> <circle cx=\"15\" cy=\"19\" r=\"1\" />",
"edit": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" /> <path d=\"m15 5 4 4\" />",
"effort": "<path d=\"m12 14 4-4\" /> <path d=\"M3.34 19a10 10 0 1 1 17.32 0\" />",
"flame": "<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\" />",
"flash": "<path d=\"M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z\" /> <path d=\"M6 6h12\" /> <path d=\"M12 12v.01\" />",
"flash-off": "<path d=\"M16 16v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4\" /> <path d=\"M7 2h11v4c0 2-2 2-2 4v1\" /> <path d=\"M11 6h7\" /> <path d=\"m2 2 20 20\" />",
"label": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\" /> <path d=\"M17 3h2a2 2 0 0 1 2 2v2\" /> <path d=\"M21 17v2a2 2 0 0 1-2 2h-2\" /> <path d=\"M7 21H5a2 2 0 0 1-2-2v-2\" /> <path d=\"M7 8h8\" /> <path d=\"M7 12h10\" /> <path d=\"M7 16h6\" />",
"food": "<path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\" /> <path d=\"M7 2v20\" /> <path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7\" />",
"fwd": "<path d=\"m9 18 6-6-6-6\" />",
"info": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 16v-4\" /> <path d=\"M12 8h.01\" />",
"me": "<circle cx=\"12\" cy=\"8\" r=\"5\" /> <path d=\"M20 21a8 8 0 0 0-16 0\" />",
"meso": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /> <path d=\"M18 17V9\" /> <path d=\"M13 17V5\" /> <path d=\"M8 17v-3\" />",
"more": "<circle cx=\"12\" cy=\"12\" r=\"1\" /> <circle cx=\"19\" cy=\"12\" r=\"1\" /> <circle cx=\"5\" cy=\"12\" r=\"1\" />",
"note": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\" /> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\" /> <path d=\"M10 9H8\" /> <path d=\"M16 13H8\" /> <path d=\"M16 17H8\" />",
"sound": "<path d=\"M15 8a5 5 0 0 1 0 8\" /><path d=\"M17.7 5a9 9 0 0 1 0 14\" /><path d=\"M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5\" />",
"soundoff": "<path d=\"M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5\" /><path d=\"M16 10l4 4m0 -4l-4 4\" />",
"pause": "<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\" /> <rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\" />",
"person": "<path d=\"M12 8v6\" /> <path d=\"m16 21-.59-1.27A32.6 32.6 0 0 0 12 14a32.6 32.6 0 0 0-3.41 5.73L8 21\" /> <path d=\"M5 6s3.5 2 7 2 7-2 7-2\" /> <circle cx=\"12\" cy=\"4\" r=\"1\" fill=\"currentColor\" />",
"plate": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M6 12c0-1.7.7-3.2 1.8-4.2\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" /> <path d=\"M18 12c0 1.7-.7 3.2-1.8 4.2\" />",
"play": "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\" />",
"plus": "<path d=\"M5 12h14\" /> <path d=\"M12 5v14\" />",
"minus": "<path d=\"M5 12h14\" />",
"prog": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /> <path d=\"m19 9-5 5-4-4-3 3\" />",
"repeat": "<path d=\"m17 2 4 4-4 4\" /> <path d=\"M3 11v-1a4 4 0 0 1 4-4h14\" /> <path d=\"m7 22-4-4 4-4\" /> <path d=\"M21 13v1a4 4 0 0 1-4 4H3\" />",
"ruler": "<path d=\"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z\" /> <path d=\"m14.5 12.5 2-2\" /> <path d=\"m11.5 9.5 2-2\" /> <path d=\"m8.5 6.5 2-2\" /> <path d=\"m17.5 15.5 2-2\" />",
"scan": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\" /> <path d=\"M17 3h2a2 2 0 0 1 2 2v2\" /> <path d=\"M21 17v2a2 2 0 0 1-2 2h-2\" /> <path d=\"M7 21H5a2 2 0 0 1-2-2v-2\" /> <path d=\"M8 7v10\" /> <path d=\"M12 7v10\" /> <path d=\"M17 7v10\" />",
"search": "<path d=\"m21 21-4.34-4.34\" /> <circle cx=\"11\" cy=\"11\" r=\"8\" />",
"settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />",
"pill": "<path d=\"m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z\" /> <path d=\"m8.5 8.5 7 7\" />",
"sleep": "<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\" />",
"star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\" />",
"timer": "<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\" /> <line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\" /> <circle cx=\"12\" cy=\"14\" r=\"8\" />",
"train": "<rect x=\"1.5\" y=\"8\" width=\"3\" height=\"8\" rx=\"1.2\"/><rect x=\"4.5\" y=\"4\" width=\"4\" height=\"16\" rx=\"1.6\"/><path d=\"M8.5 12h7\"/><rect x=\"15.5\" y=\"4\" width=\"4\" height=\"16\" rx=\"1.6\"/><rect x=\"19.5\" y=\"8\" width=\"3\" height=\"8\" rx=\"1.2\"/>",
"trash": "<path d=\"M10 11v6\" /> <path d=\"M14 11v6\" /> <path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\" /> <path d=\"M3 6h18\" /> <path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\" />",
"trendDown": "<path d=\"M16 17h6v-6\" /> <path d=\"m22 17-8.5-8.5-5 5L2 7\" />",
"trendUp": "<path d=\"M16 7h6v6\" /> <path d=\"m22 7-8.5 8.5-5-5L2 17\" />",
"undo": "<path d=\"M9 14 4 9l5-5\" /> <path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11\" />",
"up": "<path d=\"m18 15-6-6-6 6\" />",
"upload": "<path d=\"M12 3v12\" /> <path d=\"m17 8-5-5-5 5\" /> <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" />",
"warn": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\" /> <path d=\"M12 9v4\" /> <path d=\"M12 17h.01\" />",
"weight": "<path d=\"M12 3v18\" /> <path d=\"m19 8 3 8a5 5 0 0 1-6 0zV7\" /> <path d=\"M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1\" /> <path d=\"m5 8 3 8a5 5 0 0 1-6 0zV7\" /> <path d=\"M7 21h10\" />",
"checkin": "<path d=\"M8 2v3\" /> <path d=\"M16 2v3\" /> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" /> <path d=\"M3 9h18\" /> <path d=\"m9 15 2 2 4-4\" />",
"drop": "<path d=\"M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7\" />",
"glass": "<path d=\"M5.5 3h13l-1.6 16.2a2 2 0 0 1-2 1.8H9.1a2 2 0 0 1-2-1.8z\" /> <path d=\"M6.4 11c2-.8 3.8-.8 5.6 0s3.6.8 5.6 0\" />",
"bottle": "<path d=\"M10 2.5h4\" /> <path d=\"M10.5 2.5v2.6L8.6 7.6A3 3 0 0 0 8 9.4V19.5a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9.4a3 3 0 0 0-.6-1.8l-1.9-2.5V2.5\" /> <path d=\"M8 12.5c1.3-.6 2.7-.6 4 0s2.7.6 4 0\" />",
"target": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <circle cx=\"12\" cy=\"12\" r=\"6\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />",
"share": "<path d=\"M12 2v13\" /> <path d=\"m16 6-4-4-4 4\" /> <path d=\"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8\" />",
"sliders": "<path d=\"M10 5H3\" /> <path d=\"M12 19H3\" /> <path d=\"M14 3v4\" /> <path d=\"M16 17v4\" /> <path d=\"M21 12h-9\" /> <path d=\"M21 19h-5\" /> <path d=\"M21 5h-7\" /> <path d=\"M8 10v4\" /> <path d=\"M8 12H3\" />",
"poseFront": "<circle cx=\"12\" cy=\"4.5\" r=\"2.2\" /> <path d=\"M7.5 9h9\" /> <path d=\"M12 9v6\" /> <path d=\"M7.5 9 6 15\" /> <path d=\"M16.5 9 18 15\" /> <path d=\"m12 15-2.5 7\" /> <path d=\"m12 15 2.5 7\" />",
"poseSide": "<circle cx=\"12\" cy=\"4.5\" r=\"2.2\" /> <path d=\"M12 8.5v6.5\" /> <path d=\"m12 9.5 2.5 4.5\" /> <path d=\"m12 15-2 7\" /> <path d=\"m12 15 3 7\" />",
"poseBack": "<circle cx=\"12\" cy=\"4.5\" r=\"2.2\" /> <path d=\"M7.5 9h9\" /> <path d=\"M12 9v6\" /> <path d=\"m9.5 11.5 2.5 2 2.5-2\" /> <path d=\"M7.5 9 6 15\" /> <path d=\"M16.5 9 18 15\" /> <path d=\"m12 15-2.5 7\" /> <path d=\"m12 15 2.5 7\" />",
"frameFull": "<path d=\"M4 8V5a1 1 0 0 1 1-1h3\" /> <path d=\"M16 4h3a1 1 0 0 1 1 1v3\" /> <path d=\"M20 16v3a1 1 0 0 1-1 1h-3\" /> <path d=\"M8 20H5a1 1 0 0 1-1-1v-3\" /> <circle cx=\"12\" cy=\"8.5\" r=\"1.4\" /> <path d=\"M12 10.5v4\" /> <path d=\"m12 14.5-1.5 2.5\" /> <path d=\"m12 14.5 1.5 2.5\" />",
"phoneUp": "<rect x=\"8\" y=\"3\" width=\"8\" height=\"14\" rx=\"2\" /> <path d=\"M11 14.5h2\" /> <path d=\"M4 21h16\" /> <path d=\"M12 17v4\" />",
"lightEven": "<circle cx=\"12\" cy=\"12\" r=\"3.5\" /> <path d=\"M12 2.5v2\" /> <path d=\"M12 19.5v2\" /> <path d=\"m4.9 4.9 1.4 1.4\" /> <path d=\"m17.7 17.7 1.4 1.4\" /> <path d=\"M2.5 12h2\" /> <path d=\"M19.5 12h2\" /> <path d=\"m4.9 19.1 1.4-1.4\" /> <path d=\"m17.7 6.3 1.4-1.4\" />",
"samePlace": "<path d=\"M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0\" /> <circle cx=\"12\" cy=\"10\" r=\"3\" />",
"clothesMin": "<path d=\"M6 4h12l1.5 9H14l-2-4-2 4H4.5z\" /> <path d=\"m5.2 13-.7 7h5l1-5\" /> <path d=\"m18.8 13 .7 7h-5l-1-5\" />"
};
/* Sports and scopes for the mode switches (Ivan, 11 Dec: the glass switches carry icons). Our own drawings on the
   24-px grid in the tab bar's line (stroke 1.75, round caps). gym is the tab bar's own Sport glyph.
   swim is Lucide's person-swimming (Ivan, 14 Dec: «Іконку swim треба замінити», option 1), its filled head drawn as a ring. */
Object.assign(ICON,{
"bike": "<circle cx=\"5.5\" cy=\"16.5\" r=\"3.5\" /><circle cx=\"18.5\" cy=\"16.5\" r=\"3.5\" /><path d=\"M5.5 16.5 9.5 9h6l3 7.5\" /><path d=\"M9.5 9 12 16.5h-6.5\" /><path d=\"M14 5.5h2.5L15.5 9\" />",
"run": "<circle cx=\"14.5\" cy=\"4.5\" r=\"1.8\" /><path d=\"m6 11.5 3.5-3 4 .8 2.2 3.2 3 1\" /><path d=\"m13.5 9.3-2.3 5.2 3.3 2.6V21\" /><path d=\"M11.2 14.5 9 18.5H5\" />",
"swim": "<circle cx=\"14.9\" cy=\"6.4\" r=\"1.6\" /><path d=\"m11 10-4 5\" /><path d=\"M6 4s.17 4.706 5 6c.978.262 2.092.617 2.745 1C16.315 12.507 17 15 17 15\" /><path d=\"M2 15q2.5 2 5 0t5 0 5 0 5 0\" /><path d=\"M2 20q2.5 2 5 0t5 0 5 0 5 0\" />",
"hike": "<path d=\"m2.5 20 6.5-11 4.5 7 2.5-3.5 5.5 7.5z\" /><path d=\"m7.2 12 1.8 1.5 1.6-1.4\" />",
"walk": "<circle cx=\"13\" cy=\"4.5\" r=\"1.8\" /><path d=\"m12.5 8.5-1.5 6.5 3 3v3\" /><path d=\"M11 15 9.5 21\" /><path d=\"m8.5 12 4-3.5 2.5 3 2.5 1\" />",
"ski": "<circle cx=\"15.5\" cy=\"4.5\" r=\"1.8\" /><path d=\"m3 17.5 18 3.5\" /><path d=\"m7.5 12 4-3.5 3.5 2-2 4 3 3.5\" /><path d=\"m6.5 14.5 6.5 3.5\" />",
"other": "<circle cx=\"7\" cy=\"7\" r=\"2.6\" /><circle cx=\"17\" cy=\"7\" r=\"2.6\" /><circle cx=\"7\" cy=\"17\" r=\"2.6\" /><circle cx=\"17\" cy=\"17\" r=\"2.6\" />",
"overall": "<path d=\"m12 3 9 4.8-9 4.8-9-4.8z\" /><path d=\"m3 12.2 9 4.8 9-4.8\" /><path d=\"m3 16.4 9 4.8 9-4.8\" />",
"gym": ICON.train
});
function icon(name,size,_w,strong){
  const d=ICON[name]; if(!d)return'';
  const s=size||20, w=strong?2:(s<=16?2:1.75);
  return'<svg viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
}

/* The food modes and the rest of the activities for the segmented switches (uiSeg, Ivan 11 Dec 21:16: «add
   icons»). Our own drawings, the same 24-px grid and line as the sports above. */
Object.assign(ICON,{
"diary": "<path d=\"M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z\" /><path d=\"M9 3v18\" /><path d=\"M12.5 8h3\" /><path d=\"M12.5 12h3\" />",
"strategy": "<circle cx=\"6\" cy=\"18\" r=\"2\" /><path d=\"M8 18h5a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h5\" /><path d=\"M18 3v7\" /><path d=\"M18 3h3.5l-1 1.75 1 1.75H18\" />",
"recipes": "<path d=\"M3 12h18a9 9 0 0 1-18 0z\" /><path d=\"M9 3.5c-.8 1 .8 2-.2 3.5\" /><path d=\"M13 3.5c-.8 1 .8 2-.2 3.5\" /><path d=\"M8.5 21h7\" />",
"approach": "<path d=\"M9 18h6\" /><path d=\"M10 21h4\" /><path d=\"M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z\" />",
"surf": "<path d=\"M17.5 2.5c-6 2-11.5 9-12.5 15l2.5 2.5c6-1 13-6.5 15-12.5z\" /><path d=\"m7.5 16.5 9-9\" /><path d=\"M2 22c1.5 0 2-1 3.5-1s2 1 3.5 1\" />",
"paddle": "<path d=\"M2 17.5h20l-2 2.5H4z\" /><path d=\"M8 4l8 10\" /><path d=\"m15 12.5 2.5 3-1 .5-2.5-3z\" /><circle cx=\"10\" cy=\"8\" r=\"1.5\" />",
"row": "<path d=\"M2 15.5h20l-2.5 3.5h-15z\" /><path d=\"M4 9.5 20 14\" /><path d=\"M2 8.5 5.5 9.5\" /><path d=\"M18.5 13.5 22 14.5\" /><circle cx=\"11\" cy=\"8\" r=\"1.5\" />",
"climb": "<path d=\"M8 3h8l4 18H4z\" /><circle cx=\"10\" cy=\"9\" r=\"1\" /><circle cx=\"14.5\" cy=\"13\" r=\"1\" /><circle cx=\"9.5\" cy=\"17\" r=\"1\" />",
"yoga": "<circle cx=\"12\" cy=\"4.5\" r=\"1.8\" /><path d=\"M12 8v6\" /><path d=\"M5 9.5l7 1.5 7-1.5\" /><path d=\"M6 20c2-3 4-5 6-6 2 1 4 3 6 6\" /><path d=\"M4 20h16\" />",
"ball": "<circle cx=\"12\" cy=\"12\" r=\"9\" /><path d=\"m12 7.5 4 3-1.5 4.5h-5L8 10.5z\" /><path d=\"M12 3v4.5\" /><path d=\"m16 10.5 4.5-1.5\" /><path d=\"m14.5 15 2.5 4\" /><path d=\"m9.5 15-2.5 4\" /><path d=\"M8 10.5 3.5 9\" />",
"meditate": "<path d=\"M12 4c-2 3-2 8 0 12c2-4 2-9 0-12z\" /><path d=\"M12 16c-3-1-6-3.5-7-7c3 0 6 2 7 5\" /><path d=\"M12 16c3-1 6-3.5 7-7c-3 0-6 2-7 5\" /><path d=\"M4 19.5c3 1.3 13 1.3 16 0\" />"
});

/* The three looks of the muscle volume card (ui/charts.js musLookSeg; Ivan, 14 Dec: «як опційний / на вибір
   користувача … шестикутник той … як опція #3»). Our own drawings, the same grid and line. */
Object.assign(ICON,{
"lookCols": "<path d=\"M3 21h18\" /><rect x=\"5\" y=\"11\" width=\"3.5\" height=\"7\" rx=\"1\" /><rect x=\"10.25\" y=\"5\" width=\"3.5\" height=\"13\" rx=\"1\" /><rect x=\"15.5\" y=\"8.5\" width=\"3.5\" height=\"9.5\" rx=\"1\" />",
"lookZones": "<path d=\"M3 6h18\" /><path d=\"M3 12h18\" /><path d=\"M3 18h18\" /><circle cx=\"14\" cy=\"6\" r=\"1.6\" /><circle cx=\"8\" cy=\"12\" r=\"1.6\" /><circle cx=\"17\" cy=\"18\" r=\"1.6\" />",
"lookRadar": "<path d=\"m12 2.5 8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z\" /><path d=\"m12 7 4.5 3.5-1.5 6-5 .5-2-5z\" />"
});

/* The caffeine card on Food (Ivan, 20 Dec, variant C: «Оцей найбільше мені подобається»): Tabler Icons 3.59.0,
   outline set (MIT License, Copyright (c) 2020-2026 Paweł Kuna, LICENSES.md), every path copied verbatim from
   icons/outline/<name>.svg — coffee, mug, bolt, moon. Never redrawn here. */
Object.assign(ICON,{
"cafCup": "<path d=\"M3 14c.83 .642 2.077 1.017 3.5 1c1.423 .017 2.67 -.358 3.5 -1c.83 -.642 2.077 -1.017 3.5 -1c1.423 -.017 2.67 .358 3.5 1\" /><path d=\"M8 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2\" /><path d=\"M12 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2\" /><path d=\"M3 10h14v5a6 6 0 0 1 -6 6h-2a6 6 0 0 1 -6 -6v-5\" /><path d=\"M16.746 16.726a3 3 0 1 0 .252 -5.555\" />",
"cafMug": "<path d=\"M4.083 5h10.834a1.08 1.08 0 0 1 1.083 1.077v8.615c0 2.38 -1.94 4.308 -4.333 4.308h-4.334c-2.393 0 -4.333 -1.929 -4.333 -4.308v-8.615a1.08 1.08 0 0 1 1.083 -1.077\" /><path d=\"M16 8h2.5c1.38 0 2.5 1.045 2.5 2.333v2.334c0 1.288 -1.12 2.333 -2.5 2.333h-2.5\" />",
"cafBolt": "<path d=\"M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11\" />",
"cafMoon": "<path d=\"M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008\" />"
});

/* The movements that name no muscle (catalogue: the cardio machines, warm-up, cool-down, stretching, mobility,
   foam rolling, walk, run, swim, jump rope, and the drills: downward dog, high knees, high knee skips,
   jumping jack; battle ropes, a block of minutes). Their tile showed the drawing of their equipment field, which for a
   treadmill was a weight stack and for stretching a push-up. Tabler Icons 3.59.0, outline set (MIT License,
   Copyright (c) 2020-2026 Paweł Kuna, LICENSES.md), every path copied verbatim from icons/outline/<name>.svg; the key
   is the Tabler file name. Never redrawn here: Ivan rejected our own drawings («Жахливо», 15 Dec). */
const EX_ICON={
"treadmill": "<path d=\"M9 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M3 14l4 1l.5 -.5\" /><path d=\"M12 18v-3l-3 -2.923l.75 -5.077\" /><path d=\"M6 10v-2l4 -1l2.5 2.5l2.5 .5\" /><path d=\"M21 22a1 1 0 0 0 -1 -1h-16a1 1 0 0 0 -1 1\" /><path d=\"M18 21l1 -11l2 -1\" />",
"bike": "<path d=\"M2 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" /><path d=\"M16 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" /><path d=\"M12 19v-4l-3 -3l5 -4l2 3h3\" /><path d=\"M13.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" />",
"footsteps": "<path d=\"M4 16.5a2.5 2.5 0 0 0 5 0a1.5 1.5 0 0 0 -1.5 -1.5h-2a1.5 1.5 0 0 0 -1.5 1.5\" /><path d=\"M15 18.5a2.5 2.5 0 0 0 5 0a1.5 1.5 0 0 0 -1.5 -1.5h-2a1.5 1.5 0 0 0 -1.5 1.5\" /><path d=\"M8.52 12h-4.04c-.348 0 -.678 -.179 -.823 -.496c-1.326 -2.904 -.774 -8.504 2.843 -8.504s4.17 5.6 2.843 8.504c-.145 .317 -.475 .496 -.824 .496\" /><path d=\"M19.52 14h-4.04c-.348 0 -.678 -.179 -.823 -.496c-1.326 -2.904 -.774 -8.504 2.843 -8.504s4.17 5.6 2.843 8.504c-.145 .317 -.475 .496 -.824 .496\" />",
"kayak": "<path d=\"M6.414 6.414a2 2 0 0 0 0 -2.828l-1.414 -1.414l-2.828 2.828l1.414 1.414a2 2 0 0 0 2.828 0\" /><path d=\"M17.586 17.586a2 2 0 0 0 0 2.828l1.414 1.414l2.828 -2.828l-1.414 -1.414a2 2 0 0 0 -2.828 0\" /><path d=\"M6.5 6.5l11 11\" /><path d=\"M22 2.5c-9.983 2.601 -17.627 7.952 -20 19.5c9.983 -2.601 17.627 -7.952 20 -19.5\" /><path d=\"M6.5 12.5l5 5\" /><path d=\"M12.5 6.5l5 5\" />",
"stairs-up": "<path d=\"M22 6h-5v5h-5v5h-5v5h-5\" /><path d=\"M6 10v-7\" /><path d=\"M3 6l3 -3l3 3\" />",
"ski-jumping": "<path d=\"M17 17.5l-5 -4.5v-6l5 4\" /><path d=\"M7 17.5l5 -4.5\" /><path d=\"M15.103 21.58l6.762 -14.502a2 2 0 0 0 -.968 -2.657\" /><path d=\"M8.897 21.58l-6.762 -14.503a2 2 0 0 1 .968 -2.657\" /><path d=\"M7 11l5 -4\" /><path d=\"M10.007 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" />",
"jump-rope": "<path d=\"M6 14v-6a3 3 0 1 1 6 0v8a3 3 0 0 0 6 0v-6\" /><path d=\"M16 5a2 2 0 0 1 2 -2a2 2 0 0 1 2 2v3a2 2 0 0 1 -2 2a2 2 0 0 1 -2 -2l0 -3\" /><path d=\"M4 16a2 2 0 0 1 2 -2a2 2 0 0 1 2 2v3a2 2 0 0 1 -2 2a2 2 0 0 1 -2 -2l0 -3\" />",
"massage": "<path d=\"M3 16a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M8 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M4 22l4 -2v-3h12\" /><path d=\"M11 20h9\" /><path d=\"M8 14l3 -2l1 -4c3 1 3 4 3 6\" />",
"swimming": "<path d=\"M14 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M6 11l4 -2l3.5 3l-1.5 2\" /><path d=\"M3 16.75a2.4 2.4 0 0 0 1 .25a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 1 -.25\" />",
"flame": "<path d=\"M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235\" />",
"snowflake": "<path d=\"M10 4l2 1l2 -1\" /><path d=\"M12 2v6.5l3 1.72\" /><path d=\"M17.928 6.268l.134 2.232l1.866 1.232\" /><path d=\"M20.66 7l-5.629 3.25l.01 3.458\" /><path d=\"M19.928 14.268l-1.866 1.232l-.134 2.232\" /><path d=\"M20.66 17l-5.629 -3.25l-2.99 1.738\" /><path d=\"M14 20l-2 -1l-2 1\" /><path d=\"M12 22v-6.5l-3 -1.72\" /><path d=\"M6.072 17.732l-.134 -2.232l-1.866 -1.232\" /><path d=\"M3.34 17l5.629 -3.25l-.01 -3.458\" /><path d=\"M4.072 9.732l1.866 -1.232l.134 -2.232\" /><path d=\"M3.34 7l5.629 3.25l2.99 -1.738\" />",
"stretching": "<path d=\"M14 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M5 20l5 -.5l1 -2\" /><path d=\"M18 20v-5h-5.5l2.5 -6.5l-5.5 1l1.5 2\" />",
"stretching-2": "<path d=\"M6.5 21l3.5 -5\" /><path d=\"M5 11l7 -2\" /><path d=\"M16 21l-4 -7v-5l7 -4\" /><path d=\"M9.007 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" />",
"yoga": "<path d=\"M4 20h4l1.5 -3\" /><path d=\"M17 20l-1 -5h-5l1 -7\" /><path d=\"M4 10l4 -1l4 -1l4 1.5l4 1.5\" /><path d=\"M10.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" />",
"walk": "<path d=\"M11 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M7 21l3 -4\" /><path d=\"M16 21l-2 -4l-3 -3l1 -6\" /><path d=\"M6 12l2 -3l4 -1l3 3l3 1\" />",
"run": "<path d=\"M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M4 17l5 1l.75 -1.5\" /><path d=\"M15 21v-4l-4 -3l1 -6\" /><path d=\"M7 12v-3l5 -1l3 3l3 1\" />",
"run-sprint": "<path d=\"M14.007 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0\" /><path d=\"M7 17l5 1l.75 -1.5\" /><path d=\"M18 21v-4l-4 -3l1 -6\" /><path d=\"M10 12v-3l5 -1l3 3l3 1\" /><path d=\"M10 5h-4\" /><path d=\"M6 10h-4\" />",
"ripple": "<path d=\"M3 7c3 -2 6 -2 9 0s6 2 9 0\" /><path d=\"M3 17c3 -2 6 -2 9 0s6 2 9 0\" /><path d=\"M3 12c3 -2 6 -2 9 0s6 2 9 0\" />",
};
/* One copy on the page, a <use> per row (the rule for every list picture), in a .spritebox so it takes no line
   under the page (without it the SE bottom bar stood 22 px off its edge). The line is the tile's own --bm-hi, the
   same tone the equipment drawings light their working part with, so it inverts with the theme as they do. The
   24-px glyph sits in a 34-px field: in a 64-px list tile it is about 42 px wide, in the logger's 40 px about 26. */
function exIconSprite(){
  /* A render outside the browser (the flow tests' small DOM) gets the rows without the sprite, as eqSprite does. */
  if(typeof document==='undefined'||!document.body||typeof document.getElementById!=='function'||
    typeof document.createElement!=='function'||document.getElementById('exisprite'))return;
  const d=document.createElement('div');
  d.innerHTML='<svg id="exisprite" class="spritebox" width="0" height="0" aria-hidden="true" focusable="false">'+
    Object.keys(EX_ICON).map(k=>'<symbol id="exi-'+k+'" viewBox="-5 -5 34 34"><g fill="none" stroke="var(--bm-hi)" stroke-width="1.75" '+
      'stroke-linecap="round" stroke-linejoin="round">'+EX_ICON[k]+'</g></symbol>').join('')+'</svg>';
  document.body.appendChild(d.firstChild);
}
function exIconUse(k){
  exIconSprite();
  return '<svg viewBox="0 0 34 34" aria-hidden="true"><use href="#exi-'+k+'"/></svg>';
}
