/* OVERHUMAN — icons
   Our own line set (Ivan, 23 Dec, of four sheets: «А, але трошки жирніше»): the shapes of the sheet he picked,
   drawn by hand as strokes on a 24-px grid, weight 2, round caps. The three photo poses, the frame, the phone and
   the clothes keep their older drawings. Inline, nothing is fetched.

   Never filled. A filled glyph next to outlined ones reads as a different
   family; the live tab is told apart by a heavier stroke and full colour,
   the rest of the bar stays at the same weight in grey.

   icon(name,size,_,strong) returns the markup; an unknown name renders
   nothing rather than a broken box.                                        */
const ICON={
  panel:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',   // a side bar folded or open (ui/desktop.js deskLdFold)
"expand": "<path d=\"M15 3h6v6\" /> <path d=\"m21 3-7 7\" /> <path d=\"m3 21 7-7\" /> <path d=\"M9 21H3v-6\" />",
"plPace": "<path d=\"m5 6 6 6-6 6M13 6l6 6-6 6\" />",
"plRoad": "<path d=\"M8 4 4 20M16 4l4 16M12 5v3M12 11v3M12 17v3\" />",
"plCad": "<path d=\"m7 18 10-12M3.5 18h7M13.5 6h7\" />",
"plAvg": "<path d=\"M4 15c3 0 3-6 6-6s3 6 6 6 2-3 4-3\" />",
"plSteps": "<path d=\"M5 20V14M10 20V10M15 20v-7M20 20V6\" />",
"plTime": "<path d=\"M7 4h10M7 20h10M8 4c0 5 8 11 8 16M16 4c0 5-8 11-8 16\" />",
"plHill": "<path d=\"m3 19 6-11 4 7 2-3 6 7z\" />",
"plDay": "<path d=\"M5 5h14v14H5zM12 8.5V12h3\" />",
"plLap": "<path d=\"M6 21V4M6 5h12l-3 4 3 4H6\" />",
"plStand": "<path d=\"M4 20h16M7 20l5-12 5 12M9 8h6\" />",
"plUp": "<path d=\"M12 19V5M6 11l6-6 6 6\" />",
"plGrip": "<path d=\"M5 9h14M5 15h14\" />",
"sun": "<circle cx=\"12\" cy=\"12\" r=\"4\" /><path d=\"M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4\" />",
"night": "<path d=\"M20 14.2A8.3 8.3 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2z\" />",
"cloud": "<path d=\"M7 18.5a4.5 4.5 0 0 1-.4-9 5.6 5.6 0 0 1 10.8 1.2A4 4 0 0 1 17 18.5z\" />",
"rain": "<path d=\"M7 14.5a4.3 4.3 0 0 1-.4-8.6 5.6 5.6 0 0 1 10.8 1.2 3.8 3.8 0 0 1-.4 7.4\" /><path d=\"m9 16.5-1.5 4M13 16.5l-1.5 4M17 16.5l-1.5 4\" />",
"thunder": "<path d=\"M7 14.5a4.3 4.3 0 0 1-.4-8.6 5.6 5.6 0 0 1 10.8 1.2 3.8 3.8 0 0 1-.4 7.4\" /><path d=\"m12.8 11.5-3 5h4l-2.6 5\" />",
"wind": "<path d=\"M3 9h10.5a2.7 2.7 0 1 0-2.6-3.4\" /><path d=\"M3 13h15.3a2.7 2.7 0 1 1-2.6 3.4\" /><path d=\"M3 17h7.5a2 2 0 1 1-1.9 2.6\" />",
"snow": "<path d=\"M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8\" /><path d=\"m9.5 4 2.5 2 2.5-2M9.5 20l2.5-2 2.5 2\" />",
"watch": "<rect x=\"6\" y=\"6.5\" width=\"12\" height=\"11\" rx=\"3\" /><path d=\"m8 6.5.7-3A1.3 1.3 0 0 1 10 2.5h4a1.3 1.3 0 0 1 1.3 1l.7 3\" /><path d=\"m8 17.5.7 3a1.3 1.3 0 0 0 1.3 1h4a1.3 1.3 0 0 0 1.3-1l.7-3\" /><path d=\"M20.5 11v2\" />",
"pulse": "<path d=\"M12 20.5 4 12.3A5.2 5.2 0 0 1 12 5.7a5.2 5.2 0 0 1 8 6.6z\" /><path d=\"M3.5 11.5h4.7l1.8-3 2.7 6 1.8-3h5.9\" />",
"bag": "<path d=\"M5.6 7.5h12.8a1.5 1.5 0 0 1 1.5 1.4l.7 9.8a2.6 2.6 0 0 1-2.6 2.8H6a2.6 2.6 0 0 1-2.6-2.8l.7-9.8a1.5 1.5 0 0 1 1.5-1.4z\" /><path d=\"M8.5 11V6a3.5 3.5 0 0 1 7 0v5\" />",
"briefcase": "<rect x=\"2.5\" y=\"7\" width=\"19\" height=\"13\" rx=\"3\" /><path d=\"M8.5 7V5.5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2V7\" /><path d=\"M2.5 12.5h19\" />",
"pin": "<path d=\"M12 21.5c-3.6-4.3-7-7.9-7-12a7 7 0 0 1 14 0c0 4.1-3.4 7.7-7 12z\" /><circle cx=\"12\" cy=\"9.5\" r=\"2.5\" />",
"bulb": "<path d=\"M9 17.5h6\" /><path d=\"M10 21h4\" /><path d=\"M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5\" />",
"mic": "<path d=\"M9 6a3 3 0 0 1 6 0v5.5a3 3 0 0 1-6 0z\" /><path d=\"M5.5 11.5a6.5 6.5 0 0 0 13 0\" /><path d=\"M12 18v3.5\" />",
"locate": "<path d=\"M21 3 13.7 21l-2.9-7.8L3 10.3z\" />",
"copy": "<rect x=\"8.5\" y=\"8.5\" width=\"13\" height=\"13\" rx=\"3\" /><path d=\"M5 15.5A2.5 2.5 0 0 1 2.5 13V5.5a3 3 0 0 1 3-3H13A2.5 2.5 0 0 1 15.5 5\" />",
"folder": "<path d=\"M3 7a2.5 2.5 0 0 1 2.5-2.5h3.6a2 2 0 0 1 1.6.8l1.2 1.7h6.6A2.5 2.5 0 0 1 21 9.5v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17z\" />",
"folderPlus": "<path d=\"M3 7a2.5 2.5 0 0 1 2.5-2.5h3.6a2 2 0 0 1 1.6.8l1.2 1.7h6.6A2.5 2.5 0 0 1 21 9.5v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17z\" /><path d=\"M12 10.5v5.5\" /><path d=\"M9.25 13.25h5.5\" />",
"clipboardPlus": "<path d=\"M8.5 4.5H7A2.5 2.5 0 0 0 4.5 7v12A2.5 2.5 0 0 0 7 21.5h10a2.5 2.5 0 0 0 2.5-2.5V7A2.5 2.5 0 0 0 17 4.5h-1.5\" /><rect x=\"8.5\" y=\"2.5\" width=\"7\" height=\"4\" rx=\"1.4\" /><path d=\"M12 10.5v6\" /><path d=\"M9 13.5h6\" />",
"archive": "<rect x=\"2.5\" y=\"3.5\" width=\"19\" height=\"5\" rx=\"1.6\" /><path d=\"M4.5 8.5V18A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V8.5\" /><path d=\"M10 12.5h4\" />",
"back": "<path d=\"m15 5-7 7 7 7\" />",
"barbell": "<rect x=\"1.5\" y=\"9\" width=\"3\" height=\"6\" rx=\"1.2\" /><rect x=\"4.5\" y=\"5.5\" width=\"4\" height=\"13\" rx=\"1.6\" /><path d=\"M8.5 12h7\" /><rect x=\"15.5\" y=\"5.5\" width=\"4\" height=\"13\" rx=\"1.6\" /><rect x=\"19.5\" y=\"9\" width=\"3\" height=\"6\" rx=\"1.2\" />",
"bell": "<path d=\"M12 2.3v1.4\" /><path d=\"M4.2 17.5c1.5-1.3 2-3 2-6.3a5.8 5.8 0 0 1 11.6 0c0 3.3.5 5 2 6.3z\" /><path d=\"M9.8 20.3a2.4 2.4 0 0 0 4.4 0\" />",
"calendar": "<path d=\"M7.5 2.5v4\" /><path d=\"M16.5 2.5v4\" /><rect x=\"3\" y=\"4.5\" width=\"18\" height=\"17\" rx=\"3\" /><path d=\"M3 10h18\" />",
"camera": "<path d=\"M5 7h2.2a1.5 1.5 0 0 0 1.3-.8l.9-1.7a1.5 1.5 0 0 1 1.3-.8h2.6a1.5 1.5 0 0 1 1.3.8l.9 1.7a1.5 1.5 0 0 0 1.3.8H19a2.5 2.5 0 0 1 2.5 2.5V17.5A2.5 2.5 0 0 1 19 20H5a2.5 2.5 0 0 1-2.5-2.5V9.5A2.5 2.5 0 0 1 5 7z\" /><circle cx=\"12\" cy=\"13.2\" r=\"3.6\" />",
"check": "<path d=\"m4.5 12.5 5 5 10-11\" />",
"image": "<rect x=\"3\" y=\"3.5\" width=\"18\" height=\"17\" rx=\"3\" /><circle cx=\"8.7\" cy=\"9\" r=\"1.8\" /><path d=\"m3.5 17.5 4.3-3.8a1.8 1.8 0 0 1 2.4 0l2 1.8 2.6-2.8a1.8 1.8 0 0 1 2.6 0l3.4 3.6\" />",
"comment": "<path d=\"M6 4h12a3.5 3.5 0 0 1 3.5 3.5v6A3.5 3.5 0 0 1 18 17h-5.5L7.5 21v-4H6a3.5 3.5 0 0 1-3.5-3.5v-6A3.5 3.5 0 0 1 6 4z\" />",
"heart": "<path d=\"M12 20.5 4 12.3A5.2 5.2 0 0 1 12 5.7a5.2 5.2 0 0 1 8 6.6z\" />",
"globe": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" /><path d=\"M2.5 12h19\" /><path d=\"M12 2.5c5 5.3 5 13.7 0 19c-5-5.3-5-13.7 0-19z\" />",
"lock": "<rect x=\"4.5\" y=\"10.5\" width=\"15\" height=\"11\" rx=\"3\" /><path d=\"M7.5 10.5V7a4.5 4.5 0 0 1 9 0v3.5\" />",
"key": "<rect x=\"2.5\" y=\"7.5\" width=\"9\" height=\"9\" rx=\"3\" /><path d=\"M11.500 12h10M17 12v3.500M21.500 12v3\" />",
"shield": "<path d=\"M12 2 4 5v6c0 5 3 8.5 8 11 5-2.5 8-6 8-11V5Z\" />",
"userPlus": "<circle cx=\"9.5\" cy=\"7.4\" r=\"4\" /><path d=\"M2.5 20.5c0-3 2.4-5.4 5.4-5.4h3.2c3 0 5.4 2.4 5.4 5.4\" /><path d=\"M19.5 7v6\" /><path d=\"M16.5 10h6\" />",
"send": "<path d=\"M21.3 2.7 14.5 21l-4-7.5L3 9.5z\" /><path d=\"M21.3 2.7 10.5 13.5\" />",
"clock": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" /><path d=\"M12 6.5V12l3.7 2.2\" />",
"close": "<path d=\"M6 6l12 12\" /><path d=\"M18 6 6 18\" />",
"crew": "<circle cx=\"8.7\" cy=\"8\" r=\"3.8\" /><path d=\"M2 20a6.7 6.7 0 0 1 13.4 0\" /><path d=\"M15.7 4.5a3.8 3.8 0 0 1 0 7\" /><path d=\"M18.2 14.3a6.7 6.7 0 0 1 3.8 5.7\" />",
"down": "<path d=\"m5 9 7 7 7-7\" />",
"download": "<path d=\"M12 3v12\" /><path d=\"m7 10.5 5 5 5-5\" /><path d=\"M3.5 16v2A2.5 2.5 0 0 0 6 20.5h12a2.5 2.5 0 0 0 2.5-2.5v-2\" />",
"drag": "<path d=\"M9 5h.01\" stroke-width=\"3\" /><path d=\"M15 5h.01\" stroke-width=\"3\" /><path d=\"M9 12h.01\" stroke-width=\"3\" /><path d=\"M15 12h.01\" stroke-width=\"3\" /><path d=\"M9 19h.01\" stroke-width=\"3\" /><path d=\"M15 19h.01\" stroke-width=\"3\" />",
"edit": "<path d=\"m4 16.5-1 4.5 4.5-1L20 7.5a2.5 2.5 0 0 0-3.5-3.5z\" /><path d=\"m14.3 6.2 3.5 3.5\" />",
"effort": "<path d=\"M4 18.5a9.5 9.5 0 1 1 16 0\" /><path d=\"m12 14.5 4-5\" />",
"flame": "<path d=\"M13.5 2.5c.5 4 5.7 6 5.7 11.7a7.2 7.2 0 0 1-14.4 0c0-2.2 1-4 2.3-5.2.4 1.7 1.2 2.7 2.4 2.7C12.3 11.7 10 7 13.5 2.5z\" />",
"flash": "<path d=\"M6.5 2.5h11v4c0 2-2 2.5-2 4.5v8.5a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V11c0-2-2-2.5-2-4.5z\" /><path d=\"M6.5 6.5h11\" /><path d=\"M12 12v1.5\" />",
"flash-off": "<path d=\"M8.5 2.5h9v4c0 2-2 2.5-2 4.5\" /><path d=\"M15.5 15.5v4a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V11c0-1.5-1.1-2.2-1.7-3.2\" /><path d=\"m2.5 2.5 19 19\" />",
"label": "<path d=\"M3 8V6a3 3 0 0 1 3-3h2\" /><path d=\"M16 3h2a3 3 0 0 1 3 3v2\" /><path d=\"M21 16v2a3 3 0 0 1-3 3h-2\" /><path d=\"M8 21H6a3 3 0 0 1-3-3v-2\" /><path d=\"M7.5 8.5h7\" /><path d=\"M7.5 12h9\" /><path d=\"M7.5 15.5h5.5\" />",
"food": "<path d=\"M4 2.5v5a3 3 0 0 0 6 0v-5\" /><path d=\"M7 2.5v19\" /><path d=\"M18.5 21.5v-19c-3 1.2-4.5 4.5-4.5 8.3 0 2 .8 3.2 2.5 3.2h2\" />",
"fwd": "<path d=\"m9 5 7 7-7 7\" />",
"info": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" /><path d=\"M12 11.5v5\" /><path d=\"M12 7.7h.01\" stroke-width=\"2.5\" />",
"me": "<circle cx=\"12\" cy=\"7.4\" r=\"4\" /><path d=\"M4.5 20.5c0-3 2.4-5.4 5.4-5.4h4.2c3 0 5.4 2.4 5.4 5.4\" />",
"meso": "<path d=\"M3 21h18\" /><rect x=\"4.5\" y=\"13\" width=\"3.5\" height=\"8\" rx=\"1\" /><rect x=\"10.25\" y=\"8.5\" width=\"3.5\" height=\"12.5\" rx=\"1\" /><rect x=\"16\" y=\"3.5\" width=\"3.5\" height=\"17.5\" rx=\"1\" />",
"more": "<path d=\"M5 12h.01\" stroke-width=\"3.6\" /><path d=\"M12 12h.01\" stroke-width=\"3.6\" /><path d=\"M19 12h.01\" stroke-width=\"3.6\" />",
"note": "<path d=\"M13.5 2.5H7.5A2.5 2.5 0 0 0 5 5v14a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 19V8z\" /><path d=\"M13.5 2.5V6.5A1.5 1.5 0 0 0 15 8h4\" /><path d=\"M9 13h6\" /><path d=\"M9 17h4\" />",
"sound": "<path d=\"M3 10.5a1 1 0 0 1 1-1h3l4.3-4a.8.8 0 0 1 1.2.6v11.8a.8.8 0 0 1-1.2.6l-4.3-4H4a1 1 0 0 1-1-1z\" /><path d=\"M16 9a4.3 4.3 0 0 1 0 6\" /><path d=\"M18.7 6.2a8.3 8.3 0 0 1 0 11.6\" />",
"soundoff": "<path d=\"M3 10.5a1 1 0 0 1 1-1h3l4.3-4a.8.8 0 0 1 1.2.6v11.8a.8.8 0 0 1-1.2.6l-4.3-4H4a1 1 0 0 1-1-1z\" /><path d=\"m16.5 9.5 5 5\" /><path d=\"m21.5 9.5-5 5\" />",
"step": "<path d=\"M6 5.2v13.6a.8.8 0 0 0 1.25.66l9.6-6.8a.8.8 0 0 0 0-1.32l-9.6-6.8A.8.8 0 0 0 6 5.2z\" /><path d=\"M20 5v14\" />",
"stepback": "<path d=\"M18 5.2v13.6a.8.8 0 0 1-1.25.66l-9.6-6.8a.8.8 0 0 1 0-1.32l9.6-6.8A.8.8 0 0 1 18 5.2z\" /><path d=\"M4 5v14\" />",
"pause": "<rect x=\"5\" y=\"3.5\" width=\"4.5\" height=\"17\" rx=\"1.5\" /><rect x=\"14.5\" y=\"3.5\" width=\"4.5\" height=\"17\" rx=\"1.5\" />",
"person": "<circle cx=\"12\" cy=\"4.3\" r=\"2\" /><path d=\"M4.5 8.5c2.5 1 5 1.5 7.5 1.5s5-.5 7.5-1.5\" /><path d=\"M12 10v4.5\" /><path d=\"m8 21.5 4-7 4 7\" />",
"plate": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" /><circle cx=\"12\" cy=\"12\" r=\"2.2\" /><path d=\"M6.5 12A5.5 5.5 0 0 1 8.5 7.8\" /><path d=\"M17.5 12a5.5 5.5 0 0 1-2 4.2\" />",
"play": "<path d=\"M6 5.2a2 2 0 0 1 3-1.7l11 6.8a2 2 0 0 1 0 3.4L9 20.5a2 2 0 0 1-3-1.7z\" />",
"plus": "<path d=\"M12 4.5v15\" /><path d=\"M4.5 12h15\" />",
"minus": "<path d=\"M4.5 12h15\" />",
"prog": "<path d=\"M3 3v15a3 3 0 0 0 3 3h15\" /><path d=\"m7.5 14.5 3.7-4 3 2.7L20 7\" />",
"repeat": "<path d=\"m17 2.5 3.5 3.5L17 9.5\" /><path d=\"M3.5 11.5V10a4 4 0 0 1 4-4h13\" /><path d=\"M7 21.5 3.5 18 7 14.5\" /><path d=\"M20.5 12.5V14a4 4 0 0 1-4 4h-13\" />",
"ruler": "<path d=\"M15.7 2.8 2.8 15.7a1.5 1.5 0 0 0 0 2.1l3.4 3.4a1.5 1.5 0 0 0 2.1 0L21.2 8.3a1.5 1.5 0 0 0 0-2.1l-3.4-3.4a1.5 1.5 0 0 0-2.1 0z\" /><path d=\"m12.5 6 2 2\" /><path d=\"m9.2 9.3 2.7 2.7\" /><path d=\"m6 12.5 2 2\" />",
"scan": "<path d=\"M3 8V6a3 3 0 0 1 3-3h2\" /><path d=\"M16 3h2a3 3 0 0 1 3 3v2\" /><path d=\"M21 16v2a3 3 0 0 1-3 3h-2\" /><path d=\"M8 21H6a3 3 0 0 1-3-3v-2\" /><path d=\"M7.5 8v8\" /><path d=\"M12 8v8\" /><path d=\"M16.5 8v8\" />",
"search": "<circle cx=\"10.5\" cy=\"10.5\" r=\"7.5\" /><path d=\"m21 21-5-5\" />",
"settings": "<path d=\"M10 4.9L10.3 2.2L13.7 2.2L14 4.9L15.6 5.6L17.7 3.9L20.1 6.3L18.4 8.4L19.1 10L21.8 10.3L21.8 13.7L19.1 14L18.4 15.6L20.1 17.7L17.7 20.1L15.6 18.4L14 19.1L13.7 21.8L10.3 21.8L10 19.1L8.4 18.4L6.3 20.1L3.9 17.7L5.6 15.6L4.9 14L2.2 13.7L2.2 10.3L4.9 10L5.6 8.4L3.9 6.3L6.3 3.9L8.4 5.6z\" /><circle cx=\"12\" cy=\"12\" r=\"3.2\" />",
"pill": "<path d=\"m10.3 20.3 10-10a4.7 4.7 0 0 0-6.6-6.6l-10 10a4.7 4.7 0 0 0 6.6 6.6z\" /><path d=\"m8.7 8.7 6.6 6.6\" />",
"sleep": "<path d=\"M14.5 3.2a9.2 9.2 0 1 0 6.3 11.9A8.6 8.6 0 0 1 14.5 3.2z\" />",
"star": "<path d=\"m12 2.8 2.8 5.9 6.4.9-4.7 4.5 1.2 6.4L12 17.4l-5.7 3.1 1.2-6.4-4.7-4.5 6.4-.9z\" />",
"timer": "<circle cx=\"12\" cy=\"13.7\" r=\"7.8\" /><path d=\"M9.5 2.5h5\" /><path d=\"M12 13.7V9.7\" /><path d=\"m18.5 6 1.2 1.2\" />",
"train": "<rect x=\"1.5\" y=\"9\" width=\"3\" height=\"6\" rx=\"1.2\" /><rect x=\"4.5\" y=\"5.5\" width=\"4\" height=\"13\" rx=\"1.6\" /><path d=\"M8.5 12h7\" /><rect x=\"15.5\" y=\"5.5\" width=\"4\" height=\"13\" rx=\"1.6\" /><rect x=\"19.5\" y=\"9\" width=\"3\" height=\"6\" rx=\"1.2\" />",
"trash": "<path d=\"M3.5 6h17\" /><path d=\"M9 6V4.3a1.8 1.8 0 0 1 1.8-1.8h2.4A1.8 1.8 0 0 1 15 4.3V6\" /><path d=\"m5.5 6 .9 13.2a2.5 2.5 0 0 0 2.5 2.3h6.2a2.5 2.5 0 0 0 2.5-2.3L18.5 6\" /><path d=\"M10 11v6\" /><path d=\"M14 11v6\" />",
"trendDown": "<path d=\"m2.5 6.5 6.5 7 4.5-4 7.5 8\" /><path d=\"M15.5 17.5H21V12\" />",
"trendUp": "<path d=\"m2.5 17.5 6.5-7 4.5 4 7.5-8\" /><path d=\"M15.5 6.5H21V12\" />",
"reset": "<path d=\"M4 12a8 8 0 1 0 2.6-5.9L4 8.5\" /><path d=\"M4 3.5v5h5\" />",
"undo": "<path d=\"M8.5 14.5 3.5 9.5l5-5\" /><path d=\"M3.5 9.5h11a5.5 5.5 0 0 1 0 11H11\" />",
"up": "<path d=\"m5 15 7-7 7 7\" />",
"upload": "<path d=\"M12 15.5v-12\" /><path d=\"m7 8 5-5 5 5\" /><path d=\"M3.5 16v2A2.5 2.5 0 0 0 6 20.5h12a2.5 2.5 0 0 0 2.5-2.5v-2\" />",
"warn": "<path d=\"M10 3.7 2.3 17.5a2.3 2.3 0 0 0 2 3.5h15.4a2.3 2.3 0 0 0 2-3.5L14 3.7a2.3 2.3 0 0 0-4 0z\" /><path d=\"M12 9v4.5\" /><path d=\"M12 17.2h.01\" stroke-width=\"2.5\" />",
"weight": "<rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"4.5\" /><path d=\"M8 10.5a4 4 0 0 1 8 0z\" /><path d=\"m12 10.5 1.6-2.4\" />",
"checkin": "<path d=\"M7.5 2.5v4\" /><path d=\"M16.5 2.5v4\" /><rect x=\"3\" y=\"4.5\" width=\"18\" height=\"17\" rx=\"3\" /><path d=\"M3 10h18\" /><path d=\"m8.8 15.5 2.2 2.2 4.2-4.2\" />",
"drop": "<path d=\"M12 2.5c3.2 3.9 6.5 7.6 6.5 12a6.5 6.5 0 0 1-13 0c0-4.4 3.3-8.1 6.5-12z\" />",
"glass": "<path d=\"M5 3h14l-1.5 16.3A2.3 2.3 0 0 1 15.2 21.5H8.8a2.3 2.3 0 0 1-2.3-2.2z\" /><path d=\"M5.7 9.5c2.1-1 4.2-1 6.3 0s4.2 1 6.3 0\" />",
"bottle": "<rect x=\"9.5\" y=\"2.5\" width=\"5\" height=\"3.5\" rx=\"1\" /><path d=\"M10 6v1.2C8 8 7 9.3 7 11.5v7.5a2.5 2.5 0 0 0 2.5 2.5h5A2.5 2.5 0 0 0 17 19v-7.5c0-2.2-1-3.5-3-4.3V6\" /><path d=\"M7 14.5h10\" />",
"target": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" /><circle cx=\"12\" cy=\"12\" r=\"5.3\" /><path d=\"M12 12h.01\" stroke-width=\"3.2\" />",
"share": "<path d=\"M12 15V2.7\" /><path d=\"m8 6.5 4-4 4 4\" /><path d=\"M7.5 10H7a2.5 2.5 0 0 0-2.5 2.5V19A2.5 2.5 0 0 0 7 21.5h10a2.5 2.5 0 0 0 2.5-2.5v-6.5A2.5 2.5 0 0 0 17 10h-.5\" />",
"sliders": "<path d=\"M3 6h8\" /><path d=\"M16 6h5\" /><circle cx=\"13.5\" cy=\"6\" r=\"2.2\" /><path d=\"M3 12h3\" /><path d=\"M11 12h10\" /><circle cx=\"8.5\" cy=\"12\" r=\"2.2\" /><path d=\"M3 18h9\" /><path d=\"M17 18h4\" /><circle cx=\"14.5\" cy=\"18\" r=\"2.2\" />",
"poseFront": "<circle cx=\"12\" cy=\"4.5\" r=\"2.2\" /> <path d=\"M7.5 9h9\" /> <path d=\"M12 9v6\" /> <path d=\"M7.5 9 6 15\" /> <path d=\"M16.5 9 18 15\" /> <path d=\"m12 15-2.5 7\" /> <path d=\"m12 15 2.5 7\" />",
"poseSide": "<circle cx=\"12\" cy=\"4.5\" r=\"2.2\" /> <path d=\"M12 8.5v6.5\" /> <path d=\"m12 9.5 2.5 4.5\" /> <path d=\"m12 15-2 7\" /> <path d=\"m12 15 3 7\" />",
"poseBack": "<circle cx=\"12\" cy=\"4.5\" r=\"2.2\" /> <path d=\"M7.5 9h9\" /> <path d=\"M12 9v6\" /> <path d=\"m9.5 11.5 2.5 2 2.5-2\" /> <path d=\"M7.5 9 6 15\" /> <path d=\"M16.5 9 18 15\" /> <path d=\"m12 15-2.5 7\" /> <path d=\"m12 15 2.5 7\" />",
"frameFull": "<path d=\"M4 8V5a1 1 0 0 1 1-1h3\" /> <path d=\"M16 4h3a1 1 0 0 1 1 1v3\" /> <path d=\"M20 16v3a1 1 0 0 1-1 1h-3\" /> <path d=\"M8 20H5a1 1 0 0 1-1-1v-3\" /> <circle cx=\"12\" cy=\"8.5\" r=\"1.4\" /> <path d=\"M12 10.5v4\" /> <path d=\"m12 14.5-1.5 2.5\" /> <path d=\"m12 14.5 1.5 2.5\" />",
"phoneUp": "<rect x=\"8\" y=\"3\" width=\"8\" height=\"14\" rx=\"2\" /> <path d=\"M11 14.5h2\" /> <path d=\"M4 21h16\" /> <path d=\"M12 17v4\" />",
"lightEven": "<circle cx=\"12\" cy=\"12\" r=\"3.5\" /> <path d=\"M12 2.5v2\" /> <path d=\"M12 19.5v2\" /> <path d=\"m4.9 4.9 1.4 1.4\" /> <path d=\"m17.7 17.7 1.4 1.4\" /> <path d=\"M2.5 12h2\" /> <path d=\"M19.5 12h2\" /> <path d=\"m4.9 19.1 1.4-1.4\" /> <path d=\"m17.7 6.3 1.4-1.4\" />",
"samePlace": "<path d=\"M12 21.5c-3.6-4.3-7-7.9-7-12a7 7 0 0 1 14 0c0 4.1-3.4 7.7-7 12z\" /><circle cx=\"12\" cy=\"9.5\" r=\"2.5\" />",
"clothesMin": "<path d=\"M6 4h12l1.5 9H14l-2-4-2 4H4.5z\" /> <path d=\"m5.2 13-.7 7h5l1-5\" /> <path d=\"m18.8 13 .7 7h-5l-1-5\" />",
/* giving Pro (ui/screen-gift.js): a box, its lid, the ribbon down the middle and a bow */
"gift": "<rect x=\"3.5\" y=\"8\" width=\"17\" height=\"4.5\" rx=\"1.5\" /><path d=\"M5 12.5v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6M12 8v12.5\" /><path d=\"M12 8C10.5 4.5 7 4 7 6.3S9.6 8 12 8zM12 8c1.5-3.5 5-4 5-1.7S14.4 8 12 8z\" />"
};
/* Sports and scopes for the mode switches (Ivan, 11 Dec: the glass switches carry icons). Our own drawings on the
   24-px grid in the tab bar's line (stroke 2, round caps). gym is the tab bar's own Sport glyph. */
Object.assign(ICON,{
"bike": "<circle cx=\"5.2\" cy=\"16\" r=\"3.7\" /><circle cx=\"18.8\" cy=\"16\" r=\"3.7\" /><path d=\"M5.2 16 8.7 9h7.1l-4.3 7z\" /><path d=\"M8.7 9 7.6 6.2\" /><path d=\"M6 6.2h3.2\" /><path d=\"M18.8 16 15.3 5.5h2.9\" />",
"run": "<circle cx=\"15.8\" cy=\"4.2\" r=\"2\" /><path d=\"M5.5 11.5 8 7.7h4.5l2.8 3.8h4\" /><path d=\"m12.5 7.7-3 6 4 2.8-1 5\" /><path d=\"m9 14.5-1.5 3H3.2\" />",
"swim": "<circle cx=\"17.5\" cy=\"7.2\" r=\"2.2\" /><path d=\"m3.5 9 5.5-3.3 6 6.3\" /><path d=\"M9.5 12.8 12 9\" /><path d=\"M2 16.2c1.7-1.6 3.3-1.6 5 0s3.3 1.6 5 0 3.3-1.6 5 0 3.3 1.6 5 0\" /><path d=\"M2 20.7c1.7-1.6 3.3-1.6 5 0s3.3 1.6 5 0 3.3-1.6 5 0 3.3 1.6 5 0\" />",
  "cloud": "<path d=\"M7 18.5h10a4 4 0 0 0 .6-7.95A5.6 5.6 0 0 0 6.9 9.3 4.65 4.65 0 0 0 7 18.5Z\" />",
  "hike": "<path d=\"m2.5 19.5 6.3-11.2a.8.8 0 0 1 1.4 0l3.3 5.9 1.7-2.7a.8.8 0 0 1 1.4 0l5 8z\" /><path d=\"m6.5 12.5 2 1.3 1.2-1 1.7 1\" /><path d=\"M16 7.5v-5l3.5 1.7L16 6\" />",
"walk": "<circle cx=\"13.2\" cy=\"4.2\" r=\"2\" /><path d=\"M7 12.5 9 8.5l4-.8 2.5 3.8 3 1\" /><path d=\"m12.7 8-2 6.2 3.8 3.3.5 4\" /><path d=\"M10.5 14.5 7 21.5\" />",
"ski": "<circle cx=\"15.8\" cy=\"4.2\" r=\"2\" /><path d=\"m2.5 16.5 19 5\" /><path d=\"M6 10.5 9 7.5l4.5.7 2.5 3.3h3.5\" /><path d=\"m13 8.3-3.5 4.5 4.5 2-1.5 4\" />",
"other": "<circle cx=\"7\" cy=\"7\" r=\"3.6\" /><circle cx=\"17\" cy=\"7\" r=\"3.6\" /><circle cx=\"7\" cy=\"17\" r=\"3.6\" /><circle cx=\"17\" cy=\"17\" r=\"3.6\" />",
"overall": "<path d=\"m12 2.8 9.3 4.7L12 12.2 2.7 7.5z\" /><path d=\"m2.7 12 9.3 4.7 9.3-4.7\" /><path d=\"m2.7 16.5 9.3 4.7 9.3-4.7\" />",
"gym": ICON.train
});
function icon(name,size,_w,strong){
  const d=ICON[name]; if(!d)return'';
  const s=size||20, w=strong?2.25:2;
  return'<svg viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
}

/* The food modes and the rest of the activities for the segmented switches (uiSeg, Ivan 11 Dec 21:16: «add
   icons»). Our own drawings, the same 24-px grid and line as the sports above. */
Object.assign(ICON,{
"diary": "<rect x=\"4.5\" y=\"2.5\" width=\"15\" height=\"19\" rx=\"3\" /><path d=\"M9 2.5v19\" /><path d=\"M13 7.5h3\" /><path d=\"M13 11.5h3\" />",
"strategy": "<circle cx=\"5.5\" cy=\"18.5\" r=\"2.5\" /><path d=\"M8 18.5h6a3.5 3.5 0 0 0 0-7h-4a3.3 3.3 0 0 1 0-6.6h4\" /><path d=\"M17 9.5v-7h4.5l-1.3 2 1.3 2H17\" />",
"bowl": "<path d=\"M2.5 11.5h19a9.5 8.5 0 0 1-19 0z\" /><path d=\"M6.5 11.5a3 3 0 0 1 6 0\" /><path d=\"M11.5 11.5a3.5 3.5 0 0 1 6.5-1.6\" /><path d=\"M9 21h6\" />",
"recipes": "<path d=\"M2.5 11.5h19a9.5 8 0 0 1-6 7.5v2h-7v-2a9.5 8 0 0 1-6-7.5z\" /><path d=\"M8 2.5c-1.5 2 1.5 3.2 0 5.5\" /><path d=\"M12 2.5c-1.5 2 1.5 3.2 0 5.5\" /><path d=\"M16 2.5c-1.5 2 1.5 3.2 0 5.5\" />",
"approach": "<path d=\"M9 17.5v-1.7a7 7 0 1 1 6 0v1.7z\" /><path d=\"M9.5 21.3h5\" />",
"surf": "<path d=\"M18.5 2.5C12 4 7.5 9 6.5 15l2.5 2c6-1.5 9.5-7.5 9.5-14.5z\" /><path d=\"m9 14 5.5-6.5\" /><path d=\"M2 20.7c1.7-1.6 3.3-1.6 5 0s3.3 1.6 5 0 3.3-1.6 5 0 3.3 1.6 5 0\" />",
"paddle": "<path d=\"M2 17.5h16.5l3.5-1.5c-.5 2.7-2 4-4 4H4a2 2 0 0 1-2-2.5z\" /><path d=\"m9 17.5 7-9\" /><path d=\"m14.5 7 2.2-3.5 3.5 2.7-3 3z\" />",
"row": "<path d=\"M2 13.5h20c-.8 3-2.7 4.5-5.5 4.5h-9C4.7 18 2.8 16.5 2 13.5z\" /><circle cx=\"12.5\" cy=\"4.5\" r=\"2\" /><path d=\"M8 13.5c0-3.5 1.5-5 3.8-5l4 3\" /><path d=\"m17.5 9.5-10 12\" />",
"climb": "<path d=\"M6 21.5 4 13l3-8 6-2.5 6 4 1 8-3 7z\" /><path d=\"M9.5 8.5h.01\" stroke-width=\"2.8\" /><path d=\"M15 11.5h.01\" stroke-width=\"2.8\" /><path d=\"M10 15.5h.01\" stroke-width=\"2.8\" />",
"yoga": "<circle cx=\"12\" cy=\"4.3\" r=\"2.2\" /><path d=\"M12 9.5v5.5\" /><path d=\"M12 9.5c-3 0-3.7 3.2-7.5 5.5\" /><path d=\"M12 9.5c3 0 3.7 3.2 7.5 5.5\" /><path d=\"M12 15c-4 .5-7.5 2-7.5 4 0 1.4 1.5 2 4 2h7c2.5 0 4-.6 4-2 0-2-3.5-3.5-7.5-4z\" />",
"ball": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" /><path d=\"m12 7.5 4 3-1.5 4.7h-5L8 10.5z\" /><path d=\"M12 7.5v-5\" /><path d=\"m16 10.5 5-1.7\" /><path d=\"m14.5 15.2 3 4.5\" /><path d=\"m9.5 15.2-3 4.5\" /><path d=\"M8 10.5 3 8.8\" />",
"meditate": "<path d=\"M12 4c-3 3.5-3 9 0 13 3-4 3-9.5 0-13z\" /><path d=\"M12 17c-4.5 0-8-3-9-7.5 2.5-.3 4.5.5 6.3 2\" /><path d=\"M12 17c4.5 0 8-3 9-7.5-2.5-.3-4.5.5-6.3 2\" /><path d=\"M6 21h12\" />"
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
/* the pool kit (ui/swim-drills.js), our own drawings: a kickboard with its grip, a pull buoy, a fin, a hand paddle */
"sw_board": "<path d=\"M6 21.5V8.5a6 6 0 0 1 12 0v13z\" /><path d=\"M9.5 8.5h5\" />",
"sw_buoy": "<rect x=\"6\" y=\"2.5\" width=\"12\" height=\"7.5\" rx=\"3.5\" /><rect x=\"6\" y=\"14\" width=\"12\" height=\"7.5\" rx=\"3.5\" /><path d=\"M9.5 10v4\" /><path d=\"M14.5 10v4\" />",
"sw_fins": "<path d=\"M9.5 2.5h5l.8 6.5 3.6 10.6a1.5 1.5 0 0 1-1.4 1.9H6.5a1.5 1.5 0 0 1-1.4-1.9L8.7 9z\" /><path d=\"M8.7 9h6.6\" /><path d=\"m10.5 12-1.5 9\" /><path d=\"m13.5 12 1.5 9\" />",
"sw_paddles": "<path d=\"M12 2.5c4 0 6.5 2.6 6.5 7v5.2c0 4.2-2.6 6.8-6.5 6.8s-6.5-2.6-6.5-6.8V9.5c0-4.4 2.5-7 6.5-7z\" /><path d=\"M9 9h6\" /><path d=\"M9 13h6\" />",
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
/* "When to see a doctor" (ui/screen-doctor.js): the signs of an injury, the call, and the row that leads there. */
Object.assign(ICON,{
"chest":"<path d=\"M12 20.5S3.5 15 3.5 9a4.5 4.5 0 0 1 8.5-2.1A4.5 4.5 0 0 1 20.5 9c0 6-8.5 11.5-8.5 11.5z\" /><path d=\"M7 11.5h2.7l1.6-3 2.2 5 1.3-2H17\" />",
"bent":"<path d=\"M5 3v7l6 4v7M11 14l7-3\" />",
"crack":"<path d=\"M13 2 7 12h5l-2 10 8-13h-5z\" />",
"tingle":"<path d=\"M4 8c2-3 4 3 6 0s4 3 6 0 3 1 4 0M4 16c2-3 4 3 6 0s4 3 6 0 3 1 4 0\" />",
"cold":"<path d=\"M12 2v20M4 7l16 10M20 7 4 17\" />",
"noStep":"<path d=\"M8 3v9l-3 5v3h11l2-3-6-3V3M3 3l18 18\" />",
"swell":"<path d=\"M9 2v5c-4 2-4 8 0 10v5M15 2v5c4 2 4 8 0 10v5\" />",
"rise":"<path d=\"M3 17l6-6 4 4 8-9M15 6h6v6\" />",
"temp":"<path d=\"M10 13V5a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0z\" />",
"phoneCall":"<path d=\"M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z\" />",
"aid":"<path d=\"M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z\" />"
});
