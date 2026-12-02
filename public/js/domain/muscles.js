/* OVERHUMAN — muscle landmarks
   Weekly set landmarks per muscle: MEV, MAV, MRV.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- RP volume landmarks (weekly sets per muscle) ---------- */
const MUS={
  chest:{n:'Груди',mev:8,mav:16,mrv:22}, back:{n:'Спина',mev:10,mav:18,mrv:25},
  traps:{n:'Трапеції',mev:4,mav:12,mrv:20}, neck:{n:'Шия',mev:2,mav:6,mrv:12},
  sdelt:{n:'Середні дельти',mev:8,mav:16,mrv:26}, rdelt:{n:'Задні дельти',mev:6,mav:14,mrv:24},
  fdelt:{n:'Передні дельти',mev:0,mav:8,mrv:12}, biceps:{n:'Біцепс',mev:8,mav:16,mrv:26},
  triceps:{n:'Трицепс',mev:6,mav:14,mrv:24}, forearm:{n:'Передпліччя',mev:4,mav:10,mrv:20},
  quads:{n:'Квадрицепс',mev:8,mav:16,mrv:20}, hams:{n:'Біцепс стегна',mev:6,mav:12,mrv:20},
  glutes:{n:'Сідничні',mev:4,mav:12,mrv:16}, calves:{n:'Литки',mev:8,mav:16,mrv:25},
  abs:{n:'Прес',mev:6,mav:16,mrv:25}
};
const mn=k=>MUS[k]?MUS[k].n:k;
