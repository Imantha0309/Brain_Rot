const frame = (inner, cls = '') => `<svg class="art ${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${inner}</svg>`;

export const ART = {
  'wake-up': () => frame(`
    <circle class="accent" cx="32" cy="35" r="13"/>
    <path class="line-teal" d="M6 48h52M32 12V6M17 17l-4-4M47 17l4-4M10 35H4M60 35h-6"/>
    <path class="teal" d="M0 48h64v16H0z" opacity=".22"/>`),

  'morning-walk': () => frame(`
    <g class="art--foot-a"><ellipse class="teal" cx="25" cy="20" rx="7" ry="11"/><circle class="paper" cx="17" cy="28" r="2"/><circle class="paper" cx="21" cy="32" r="2"/><circle class="paper" cx="27" cy="33" r="2"/></g>
    <g class="art--foot-b"><ellipse class="ink" cx="42" cy="40" rx="7" ry="11"/><circle class="paper" cx="50" cy="48" r="2"/><circle class="paper" cx="45" cy="52" r="2"/><circle class="paper" cx="39" cy="52" r="2"/></g>
    <path class="line-teal thin" d="M12 56c12 4 28 4 40 0"/>`),

  'shower-breakfast': () => frame(`
    <path class="art--steam line-teal thin" d="M18 18c-4-5 4-7 0-12M28 17c-4-5 4-7 0-12"/>
    <path class="teal" d="M10 24h28v14a14 14 0 0 1-28 0z"/><path class="line-ink" d="M38 27h7a7 7 0 0 1 0 14h-7"/>
    <path class="paper" d="M44 36h14l-2 16H46z"/><path class="accent" d="M46 38h10l-1 5H47z"/>`),

  'university-study': () => frame(`
    <path class="teal" d="M12 48h40v7H12z"/><path class="ink" d="M16 39h36v7H16z"/><path class="accent" d="M21 30h32v7H21z"/>
    <path class="paper" d="M8 24l24-11 24 11-24 10z"/><path class="line-ink thin" d="M56 24v13c0 4-10 7-24 7"/>
    <circle class="accent" cx="56" cy="38" r="2"/>`),

  'break-sleep': () => frame(`
    <circle class="paper" cx="31" cy="32" r="19"/><circle class="teal" cx="31" cy="32" r="19" opacity=".18"/>
    <path class="line-ink thin" d="M21 31c3 3 6 3 9 0M34 31c3 3 6 3 9 0M28 41c3 2 6 2 9 0"/>
    <text class="ink" x="44" y="14" font-size="13" font-family="Arial" font-weight="700">Z</text>
    <text class="teal" x="53" y="7" font-size="9" font-family="Arial" font-weight="700">z</text>`),

  'break-sounds': () => frame(`
    <path class="line-ink" d="M12 37a20 20 0 0 1 40 0"/>
    <rect class="teal" x="8" y="35" width="9" height="16" rx="4"/><rect class="teal" x="47" y="35" width="9" height="16" rx="4"/>
    <path class="accent" d="M37 20v17l10-3V17z"/><circle class="ink" cx="34" cy="38" r="4"/><circle class="ink" cx="46" cy="35" r="4"/>`),

  programming: () => frame(`
    <rect class="ink" x="8" y="13" width="48" height="33" rx="5"/>
    <rect class="paper" x="12" y="17" width="40" height="25" rx="2"/>
    <path class="line-teal thin" d="M17 24h8M17 30h14M17 36h10"/>
    <path class="line-accent thin" d="M34 24h13M32 30h12M30 36h15"/>
    <path class="teal" d="M4 48h56l-4 6H8z"/>`),

  'personal-rest': () => frame(`
    <rect class="paper" x="15" y="7" width="36" height="50" rx="5"/><path class="line-teal thin" d="M23 7v50"/>
    <path class="line-ink thin" d="M29 22l3 3 6-7M29 38l3 3 6-7"/><path class="line-teal thin" d="M29 51h15"/>
    <circle class="accent" cx="20" cy="16" r="2"/>`),

  lunch: () => frame(`
    <circle class="paper" cx="32" cy="34" r="22"/><circle class="line-teal" cx="32" cy="34" r="15"/>
    <path class="teal" d="M26 27a6 6 0 0 1 12 0c0 5-6 5-6 10-6-5-6-5-6-10z"/>
    <path class="line-ink" d="M6 21v27M3 21v8a3 3 0 0 0 6 0v-8M56 20v28l-5-5"/>`),

  english: () => frame(`
    <path class="paper" d="M7 10h30a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H21l-8 7v-7H7a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6z"/>
    <path class="paper" d="M35 30h20a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6h-4v6l-7-6H35a6 6 0 0 1-6-6v-9a6 6 0 0 1 6-6z"/>
    <text class="ink" x="8" y="30" font-size="11" font-family="Arial" font-weight="700">Hello</text>
    <text class="teal" x="34" y="46" font-size="13" font-family="Arial" font-weight="700">Aa</text>`),

  memory: () => frame(`
    <path class="line-teal" d="M25 12c-8-4-16 3-14 11-7 4-6 14 1 16-2 8 8 14 14 8 4 5 12 2 12-4 8 0 12-9 6-14 4-7-3-16-11-12-2-5-6-6-8-5z"/>
    <circle class="art--pulse accent" cx="33" cy="32" r="5"/>
    <path class="line-ink thin" d="M20 27c5 1 7 4 8 8M44 25c-5 2-7 5-8 9M25 43c3-4 6-5 10-4"/>`),

  exercise: () => frame(`
    <g class="art--bob"><path class="line-ink" d="M18 22v20M46 22v20M22 32h20"/>
    <rect class="teal" x="7" y="17" width="10" height="30" rx="4"/><rect class="teal" x="47" y="17" width="10" height="30" rx="4"/>
    <rect class="accent" x="17" y="29" width="30" height="6" rx="2"/></g>`),

  dinner: () => frame(`
    <path class="teal" d="M7 31h50c-2 14-12 23-25 23S9 45 7 31z"/>
    <path class="paper" d="M7 31h50v5H7z"/><path class="line-ink thin" d="M12 36c8 10 32 10 40 0"/>
    <g class="art--stir"><path class="line-ink" d="M43 13v28"/><ellipse class="accent" cx="43" cy="13" rx="5" ry="7"/></g>`),

  portfolio: () => frame(`
    <rect class="paper" x="6" y="10" width="52" height="44" rx="6"/><path class="teal" d="M6 10h52v10H6z"/>
    <circle class="accent" cx="12" cy="15" r="2"/><circle class="accent" cx="19" cy="15" r="2"/>
    <rect class="ink" x="13" y="27" width="14" height="8" rx="2"/><rect class="teal" x="31" y="27" width="19" height="8" rx="2"/>
    <rect class="accent" x="13" y="39" width="10" height="8" rx="2"/><rect class="ink" x="27" y="39" width="23" height="8" rx="2"/>`),

  'free-time': () => frame(`
    <path class="paper" d="M12 8h38a4 4 0 0 1 4 4v44H16a4 4 0 0 1-4-4z"/><path class="line-teal thin" d="M20 8v48"/>
    <path class="line-ink thin" d="M27 22h19M27 31h19M27 40h12"/>
    <path class="accent" d="M45 49l12-12 4 4-12 12-6 2z"/><path class="line-ink thin" d="M45 49l4 4"/>`),

  relax: () => frame(`
    <path class="paper" d="M22 27h20v25H22z"/><path class="teal" d="M18 52h28v5H18z"/>
    <path class="art--flicker accent" d="M32 8c6 6 8 10 6 14-2 5-10 5-12 0-2-4 1-8 6-14z"/>
    <path class="line-teal thin" d="M32 17c2 2 3 4 2 6-1 2-4 2-5 0-1-2 1-4 3-6"/>`),

  sleep: () => frame(`
    <path class="teal" d="M43 8a23 23 0 1 0 12 39A25 25 0 0 1 43 8z"/>
    <path class="accent" d="M14 15l2 4 4 2-4 2-2 4-2-4-4-2 4-2zM55 36l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
    <circle class="paper" cx="28" cy="12" r="2"/>`),
};

export function taskArt(key) {
  return (ART[key] || ART['personal-rest'])();
}

export function heroArt() {
  // A self-contained, code-rendered 3D-style mascot. Gradients and soft shadows
  // give depth without adding another animation or external asset request.
  return `<svg class="hero-figure" viewBox="0 0 520 720" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="hf-halo" cx="52%" cy="38%" r="56%">
        <stop offset="0" stop-color="#E8C547" stop-opacity=".28"/>
        <stop offset=".48" stop-color="#3F7A6E" stop-opacity=".2"/>
        <stop offset="1" stop-color="#0B1A1A" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="hf-floor" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#020C0A" stop-opacity=".7"/>
        <stop offset="1" stop-color="#020C0A" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="hf-emerald" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#163E37"/>
        <stop offset=".45" stop-color="#3F7A6E"/>
        <stop offset="1" stop-color="#0B1A1A"/>
      </linearGradient>
      <linearGradient id="hf-emerald-dark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0B1A1A"/>
        <stop offset=".6" stop-color="#1E4A42"/>
        <stop offset="1" stop-color="#14352F"/>
      </linearGradient>
      <linearGradient id="hf-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#8A5A16"/>
        <stop offset=".38" stop-color="#E8C547"/>
        <stop offset=".62" stop-color="#FFF0B4"/>
        <stop offset="1" stop-color="#B87816"/>
      </linearGradient>
      <linearGradient id="hf-red" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6F1E18"/>
        <stop offset=".55" stop-color="#D94A2B"/>
        <stop offset="1" stop-color="#F08A3C"/>
      </linearGradient>
      <linearGradient id="hf-orange" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#B44A1D"/>
        <stop offset=".55" stop-color="#F08A3C"/>
        <stop offset="1" stop-color="#E8C547"/>
      </linearGradient>
      <linearGradient id="hf-skin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6B3A27"/>
        <stop offset=".48" stop-color="#B9774F"/>
        <stop offset="1" stop-color="#D89A6B"/>
      </linearGradient>
      <linearGradient id="hf-paper" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFFDF6"/>
        <stop offset=".62" stop-color="#F4F1EA"/>
        <stop offset="1" stop-color="#CFC8B7"/>
      </linearGradient>
      <linearGradient id="hf-metal" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#050808"/>
        <stop offset=".45" stop-color="#303A37"/>
        <stop offset="1" stop-color="#0B1110"/>
      </linearGradient>
      <filter id="hf-soft" x="-40%" y="-80%" width="180%" height="260%">
        <feGaussianBlur stdDeviation="12"/>
      </filter>
      <filter id="hf-depth" x="-25%" y="-20%" width="150%" height="150%">
        <feDropShadow dx="2" dy="18" stdDeviation="14" flood-color="#02100D" flood-opacity=".5"/>
      </filter>
    </defs>

    <ellipse cx="264" cy="334" rx="205" ry="286" fill="url(#hf-halo)"/>
    <ellipse cx="264" cy="662" rx="156" ry="28" fill="url(#hf-floor)" filter="url(#hf-soft)"/>

    <g filter="url(#hf-depth)">
      <!-- legs and shoes -->
      <path d="M214 431c-9 64-17 129-19 204l45 8c10-72 17-135 22-202z" fill="url(#hf-emerald-dark)"/>
      <path d="M278 431c13 60 23 123 29 194l43-7c-5-68-17-129-34-188z" fill="url(#hf-emerald)"/>
      <path d="M232 457c-5 58-9 112-11 166" fill="none" stroke="#E8C547" stroke-opacity=".18" stroke-width="3"/>
      <path d="M298 458c8 55 14 108 18 157" fill="none" stroke="#F4F1EA" stroke-opacity=".13" stroke-width="3"/>
      <path d="M184 625c20-10 50-7 61 10l9 18c-25 13-65 10-78-3z" fill="url(#hf-metal)"/>
      <path d="M300 619c22-4 49-6 61 12l8 17c-25 14-58 12-74-1z" fill="url(#hf-metal)"/>
      <path d="M181 648c20 10 57 12 79 2M297 646c20 12 51 13 72-1" fill="none" stroke="#E8C547" stroke-opacity=".55" stroke-width="3"/>

      <!-- torso -->
      <path d="M216 262c24-17 67-18 96-1 21 36 24 105 7 181-35 16-78 17-111 0-17-76-13-143 8-180z" fill="url(#hf-emerald)"/>
      <path d="M216 263c12 22 20 96 14 177M314 264c-12 25-18 98-12 177" fill="none" stroke="#F4F1EA" stroke-opacity=".12" stroke-width="4"/>
      <path d="M263 270c-3 48-3 115 0 170" fill="none" stroke="#E8C547" stroke-opacity=".7" stroke-width="3"/>
      <path d="M230 269c9 20 22 32 33 34 12-2 24-14 33-34" fill="none" stroke="#0B1A1A" stroke-opacity=".55" stroke-width="5"/>
      <path d="M226 279l-10 42 23 18M301 280l11 41-23 18" fill="none" stroke="url(#hf-gold)" stroke-width="3"/>
      <ellipse cx="263" cy="344" rx="9" ry="12" fill="url(#hf-gold)"/>

      <!-- neck -->
      <path d="M244 225c2 20-5 34-20 44 20 14 56 14 75-1-16-11-22-25-20-43z" fill="url(#hf-skin)"/>

      <!-- book arm -->
      <path d="M217 282c-27 4-50 27-65 58-10 21-8 43 5 57 13 12 30 8 39-5 12-18 22-40 31-63z" fill="url(#hf-emerald-dark)"/>
      <path d="M159 384c13 9 27 7 39-6" fill="none" stroke="#E8C547" stroke-opacity=".45" stroke-width="4"/>
      <path d="M151 388c8 12 20 15 31 6l17-28-27-17z" fill="url(#hf-skin)"/>

      <!-- open book -->
      <path d="M127 322c25-13 54-11 76 5v70c-24-15-51-17-76-5z" fill="url(#hf-paper)"/>
      <path d="M203 327c22-16 51-18 76-5v70c-25-12-52-10-76 5z" fill="#FFFDF6" opacity=".93"/>
      <path d="M203 327v70" stroke="#A6956E" stroke-width="3"/>
      <path d="M139 337c18-7 37-6 53 3M139 351c18-7 37-6 53 3M139 365c18-7 37-6 53 3M214 340c17-9 36-10 53-3M214 354c17-9 36-10 53-3M214 368c17-9 36-10 53-3" fill="none" stroke="#6E6A5C" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"/>
      <path d="M127 322c25-13 54-11 76 5 22-16 51-18 76-5" fill="none" stroke="#8A5A16" stroke-opacity=".5" stroke-width="3"/>
      <ellipse cx="132" cy="359" rx="12" ry="15" fill="url(#hf-skin)"/>
      <ellipse cx="281" cy="356" rx="12" ry="15" fill="url(#hf-skin)"/>

      <!-- dumbbell arm, mid-curl -->
      <path d="M316 282c27 5 49 28 61 59 9 24 4 45-11 55-15 10-30 3-36-12-8-20-15-42-24-61z" fill="url(#hf-emerald)"/>
      <path d="M377 395c-13 6-26 0-32-13l-8-43 30-12z" fill="url(#hf-skin)"/>
      <path d="M330 284c18 12 34 30 47 53" fill="none" stroke="#F4F1EA" stroke-opacity=".14" stroke-width="4"/>
      <g transform="rotate(-13 368 302)">
        <rect x="356" y="246" width="24" height="104" rx="12" fill="url(#hf-metal)"/>
        <rect x="331" y="240" width="22" height="32" rx="8" fill="#0A0F0E"/>
        <rect x="383" y="240" width="22" height="32" rx="8" fill="#0A0F0E"/>
        <rect x="331" y="324" width="22" height="32" rx="8" fill="#0A0F0E"/>
        <rect x="383" y="324" width="22" height="32" rx="8" fill="#0A0F0E"/>
        <path d="M361 254v86" stroke="#F4F1EA" stroke-opacity=".2" stroke-width="3"/>
        <path d="M336 248v16M388 248v16M336 332v16M388 332v16" stroke="#E8C547" stroke-opacity=".4" stroke-width="2"/>
      </g>
      <ellipse cx="367" cy="337" rx="16" ry="13" fill="url(#hf-skin)"/>

      <!-- head, subtly tilted as if reading and smiling -->
      <g transform="rotate(-4 271 158)">
        <path d="M218 116c2-34 25-53 53-52 32 1 51 25 49 62-2 37-20 68-52 78-33-2-52-30-53-64z" fill="url(#hf-skin)"/>
        <ellipse cx="217" cy="144" rx="10" ry="16" fill="#B9774F"/>
        <ellipse cx="321" cy="144" rx="10" ry="16" fill="#A96843"/>
        <path d="M220 111c7-29 28-43 51-43 27 0 45 19 49 45-15-11-34-16-52-15-19 0-35 5-48 13z" fill="#0B1A1A" opacity=".85"/>

        <!-- Raksha-style mask -->
        <path d="M224 107c9-23 27-34 49-33 26 1 42 18 42 46 0 37-18 70-47 80-28-3-45-32-45-65z" fill="url(#hf-gold)" stroke="#6B3E0D" stroke-width="3"/>
        <path d="M230 110c8-18 22-27 42-27 9 8 17 11 27 12l-5 38-28 13-31-15z" fill="url(#hf-red)"/>
        <path d="M272 95c10-1 18-5 27-12 11 6 16 17 16 32l-8 34-25 12z" fill="url(#hf-orange)" opacity=".88"/>
        <path d="M233 158c11 16 24 25 39 28 17-3 30-12 40-28-7 26-22 41-40 45-19-3-33-18-39-45z" fill="#7C211A" opacity=".85"/>
        <path d="M231 106l-15-31 24 16 11-34 15 30 14-36 13 36 17-29-6 35 22-16-15 31" fill="url(#hf-gold)" stroke="#8A5A16" stroke-width="2"/>
        <path d="M224 103c-18 2-29 12-31 27 12-8 22-10 33-7M314 104c18 2 29 12 31 27-12-8-22-10-33-7" fill="url(#hf-red)"/>
        <path d="M198 130c-7 12-6 26 2 36 4-13 8-24 16-32M333 130c7 12 6 26-2 36-4-13-8-24-16-32" fill="url(#hf-orange)"/>

        <ellipse cx="250" cy="132" rx="14" ry="9" fill="#0B1A1A"/>
        <ellipse cx="291" cy="132" rx="14" ry="9" fill="#0B1A1A"/>
        <ellipse cx="254" cy="129" rx="4" ry="3" fill="#FFF7D8" opacity=".9"/>
        <ellipse cx="295" cy="129" rx="4" ry="3" fill="#FFF7D8" opacity=".9"/>
        <path d="M234 117c9-8 21-8 30 0M281 117c9-8 21-8 30 0" fill="none" stroke="#0B1A1A" stroke-width="6" stroke-linecap="round"/>
        <path d="M270 129l-7 27 15 3" fill="url(#hf-gold)" stroke="#8A5A16" stroke-width="2"/>
        <path d="M247 171c12 9 30 10 43 1-5 15-16 22-22 22-8 0-17-8-21-23z" fill="#0B1A1A"/>
        <path d="M252 172c11 6 24 6 34 1l-4 8h-26z" fill="#F4F1EA"/>
        <path d="M236 148c-8 1-14 6-16 12 7-4 13-5 19-3M306 148c8 1 14 6 16 12-7-4-13-5-19-3" fill="none" stroke="#FFF0B4" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>
        <path d="M238 164c9 6 18 8 27 8M279 172c9 0 17-2 25-8" fill="none" stroke="#E8C547" stroke-width="2" stroke-linecap="round"/>

        <ellipse cx="271" cy="83" rx="8" ry="6" fill="url(#hf-gold)"/>
        <ellipse cx="271" cy="83" rx="3" ry="2" fill="#7C211A"/>
        <path d="M207 120c-14-10-21-4-18 9 2 9 9 14 18 14M334 120c14-10 21-4 18 9-2 9-9 14-18 14" fill="url(#hf-gold)"/>
      </g>

      <!-- final rim light -->
      <path d="M320 264c19 36 20 103 6 176M342 290c20 32 31 72 37 126" fill="none" stroke="#E8C547" stroke-opacity=".22" stroke-width="4" stroke-linecap="round"/>
    </g>
  </svg>`;
}
