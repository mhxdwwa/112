/* ===== 技能图标 ===== */
const SKILL_ICONS = {
  sword: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12 L18 12" stroke-width="2.6"/><path d="M18 12 L22 12" stroke-width="3.2"/><path d="M8 9.5 L8 14.5" stroke-width="2"/><path d="M3 12 L5 12" stroke-width="2.4"/><path d="M1 9 L4 9" opacity="0.5"/><path d="M1 15 L4 15" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5 L12 19" stroke-width="2.6"/><path d="M12 19 L12 22" stroke-width="3.2"/><path d="M9 8 L15 8" stroke-width="2"/><path d="M12 5 L12 3" stroke-width="2.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="M12 2 L12 6.5" stroke-width="2.2"/><path d="M12 17.5 L12 22" stroke-width="2.2"/><path d="M2 12 L6.5 12" stroke-width="2.2"/><path d="M17.5 12 L22 12" stroke-width="2.2"/><circle cx="12" cy="12" r="5.5" opacity="0.3"/><circle cx="12" cy="12" r="8.5" opacity="0.15"/></svg>`
,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 21 L15.5 8" stroke-width="2.1"/><path d="M15.5 8 L18.6 4.9" stroke-width="3"/><path d="M6 22 L18 10" stroke-width="2.1"/><path d="M18 10 L20.4 7.6" stroke-width="3"/><path d="M10 22.6 L20 12.6" stroke-width="2.1"/><path d="M20 12.6 L22.3 10.3" stroke-width="3"/><circle cx="2.6" cy="21.6" r="1" fill="currentColor" stroke="none" opacity="0.75"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="4.5" width="15" height="15" rx="2" opacity="0.32" stroke-dasharray="2 3"/><path d="M12 2 L12 7.5"/><path d="M12 22 L12 16.5"/><path d="M2 12 L7.5 12"/><path d="M22 12 L16.5 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="6" opacity="0.2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 2 L5 13" stroke-width="2.2"/><path d="M12 1 L12 16" stroke-width="2.6"/><path d="M19 3 L19 12" stroke-width="2.2"/><path d="M5 13 L2.5 17 L7.5 17 Z" fill="currentColor" fill-opacity="0.85" stroke="none"/><path d="M12 16 L9 21 L15 21 Z" fill="currentColor" fill-opacity="0.9" stroke="none"/><path d="M19 12 L16.5 16 L21.5 16 Z" fill="currentColor" fill-opacity="0.85" stroke="none"/></svg>`
  ],
  blade: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20 Q8 12 19 4" stroke-width="2.6"/><path d="M3 20 L2 22" stroke-width="2.2"/><path d="M13 9 Q15 6 14 3 Q17 6 16 9" fill="currentColor" fill-opacity="0.3" opacity="0.85"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8" opacity="0.35" stroke-dasharray="2.5 3"/><path d="M12 3.5 L14 8 L12 10 L10 8 Z" fill="currentColor" fill-opacity="0.75" stroke="none"/><path d="M19.3 14.5 L14.8 15 L13 13.2 L15 12 Z" fill="currentColor" fill-opacity="0.75" stroke="none"/><path d="M4.7 14.5 L9.2 12 L11 13.8 L9 15 Z" fill="currentColor" fill-opacity="0.75" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 Q19 4 19 11 Q19 18 12 18 Q6 18 6 12 Q6 7 11 7 Q15 7 15 11 Q15 14 12 14" opacity="0.75"/><path d="M17 4.5 L19.5 6.5 L15.5 7.5 Z" fill="currentColor" fill-opacity="0.85" stroke="none"/><path d="M7 19.5 L4.5 17.5 L8.5 16.5 Z" fill="currentColor" fill-opacity="0.85" stroke="none"/></svg>`
,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8 L20 4" stroke-width="2.6"/><path d="M2 13 L20 9" stroke-width="2.6"/><path d="M2 18 L20 14" stroke-width="2.6"/><path d="M2 21 L6 20" opacity="0.5"/><circle cx="21" cy="11" r="2" fill="currentColor" stroke="none" opacity="0.7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 L20 4" stroke-width="2.4"/><path d="M6 6 L9 6 L9 3" stroke-width="1.6"/><path d="M18 18 L15 18 L15 21" stroke-width="1.6"/><path d="M12 2 L12 6" opacity="0.6"/><path d="M2 12 L6 12" opacity="0.6"/><path d="M18 12 L22 12" opacity="0.6"/><path d="M12 18 L12 22" opacity="0.6"/><circle cx="12" cy="12" r="2.6" opacity="0.35"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 L6 9" stroke-width="2.6"/><path d="M6 9 L3 13 L9 13 Z" fill="currentColor" fill-opacity="0.9" stroke="none"/><path d="M12 14 Q16 12 18 16 Q20 20 12 22 Q4 20 6 16 Q8 12 12 14 Z" fill="currentColor" fill-opacity="0.45" stroke-width="1.4"/><path d="M17 4 L21 8" opacity="0.5"/><path d="M2 6 L4 4" opacity="0.4"/></svg>`
  ],
  spear: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20 Q6 16 5 12 Q4 8 8 6 Q12 4 14 7 Q16 10 19 9"/><path d="M19 9 L22 6" stroke-width="2.4"/><path d="M21 5 L22 3" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12 L15 12" stroke-width="2.2"/><path d="M15 12 L21 12" stroke-width="3.2"/><path d="M15 9 L21 12 L15 15 Z" fill="currentColor" fill-opacity="0.9" stroke="none"/><path d="M4 9 L7 9" opacity="0.5"/><path d="M4 15 L7 15" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M2 2 L9 9" stroke-width="2"/><path d="M22 2 L15 9" stroke-width="2"/><path d="M2 22 L9 15" stroke-width="2"/><path d="M22 22 L15 15" stroke-width="2"/><circle cx="12" cy="12" r="5" opacity="0.25"/><circle cx="12" cy="12" r="8" opacity="0.12"/></svg>`
,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21 L14 10" stroke-width="2.2"/><path d="M14 10 L21 3" stroke-width="2.8"/><path d="M14 10 L17 9 L15 12" stroke-width="1.6"/><path d="M6 8 Q9 5 13 6" opacity="0.55"/><path d="M18 6 Q21 7 21 10" opacity="0.55"/><path d="M4 12 Q7 14 10 12" opacity="0.35"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2 L4 9" stroke-width="2"/><path d="M9 2 L9 12" stroke-width="2"/><path d="M14 2 L14 8" stroke-width="2"/><path d="M19 2 L19 11" stroke-width="2"/><path d="M4 9 L2 12 L6 12 Z" fill="currentColor" stroke="none"/><path d="M9 12 L7 15 L11 15 Z" fill="currentColor" stroke="none"/><path d="M14 8 L12 11 L16 11 Z" fill="currentColor" stroke="none"/><path d="M19 11 L17 14 L21 14 Z" fill="currentColor" stroke="none"/><path d="M2 18 Q12 22 22 18" opacity="0.35"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1 L12 17" stroke-width="3"/><path d="M12 17 L8 22 L16 22 Z" fill="currentColor" fill-opacity="0.9" stroke="none"/><path d="M7 5 L9 5 L9 3" stroke-width="1.6"/><path d="M17 5 L15 5 L15 3" stroke-width="1.6"/><circle cx="12" cy="9" r="5" opacity="0.22"/><path d="M3 12 Q6 15 9 12" opacity="0.4"/><path d="M15 12 Q18 15 21 12" opacity="0.4"/></svg>`
  ],
  fist: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.5" stroke-width="2"/><circle cx="12" cy="12" r="7" opacity="0.5"/><circle cx="12" cy="12" r="10" opacity="0.22"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.6" fill="currentColor" fill-opacity="0.75" stroke="none"/><path d="M12 2.5 L13.3 7.3M21.5 12 L16.7 13.3M12 21.5 L10.7 16.7M2.5 12 L7.3 10.7" stroke-width="2.1"/><path d="M18.7 5.3 L15.3 8.7M18.7 18.7 L15.3 15.3M5.3 18.7 L8.7 15.3M5.3 5.3 L8.7 8.7" opacity="0.55"/><circle cx="12" cy="12" r="8.6" opacity="0.22"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 8 Q9 6 11 6 L16 6 Q18 6 18 8 L18 14 Q18 16 16 16 L11 16 Q9 16 9 14 Z" stroke-width="2"/><path d="M5 8 L8 8" opacity="0.7"/><path d="M4 11 L8 11" opacity="0.55"/><path d="M5 14 L8 14" opacity="0.7"/></svg>`
,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.55" stroke-width="1.8"/><circle cx="12" cy="12" r="7" opacity="0.4" stroke-dasharray="1.6 3"/><circle cx="12" cy="4" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="8" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="16" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="20" r="1.4" fill="currentColor" stroke="none"/><circle cx="6" cy="16" r="1.4" fill="currentColor" stroke="none"/><circle cx="6" cy="8" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 21 L7 12 Q7 6 12 6 Q17 6 17 12 L17 21" stroke-width="1.8" opacity="0.5"/><path d="M4 13 L7 10 L7 16 Z" fill="currentColor" fill-opacity="0.7" stroke="none"/><path d="M9 9 L9 4" stroke-width="2"/><path d="M12 8 L12 2.5" stroke-width="2.2"/><path d="M15 9 L15 4" stroke-width="2"/><path d="M2 6 L5 6" opacity="0.45"/><path d="M19 6 L22 6" opacity="0.45"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" opacity="0.3"/><path d="M12 3 Q17 8 12 12 Q7 16 12 21" stroke-width="2"/><path d="M3 12 Q8 7 12 12 Q16 17 21 12" stroke-width="2" opacity="0.7"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>`
  ],
  herb: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4 Q8 9 12 9 Q16 9 16 4 Q12 2 8 4 Z" fill="currentColor" fill-opacity="0.35"/><path d="M12 9 L12 15"/><path d="M9 12 Q5 13 4 17 Q8 18 11 15"/><path d="M15 12 Q19 13 20 17 Q16 18 13 15"/><circle cx="12" cy="19" r="2.2" fill="currentColor" fill-opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22 Q6 14 10 12 Q13 10 13 6"/><path d="M8 22 Q10 16 15 13 Q19 11 20 6"/><path d="M13 22 Q16 18 20 16" opacity="0.6"/><path d="M9 9 Q11 7 13 9 Q11 11 9 9 Z" fill="currentColor" fill-opacity="0.6" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="1.5" stroke-dasharray="3 2"/><path d="M9.5 6 L14.5 6 M9.5 9 L14.5 9 M9.5 12 L13 12 M9.5 15 L14.5 15" opacity="0.75"/><path d="M12 19.5 L12 22" stroke-width="2.2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 Q15 7 12 11 Q9 7 12 3 Z" fill="currentColor" fill-opacity="0.5"/><path d="M6 8 Q9 11 7 15 Q4 12 6 8 Z" fill="currentColor" fill-opacity="0.35"/><path d="M18 8 Q15 11 17 15 Q20 12 18 8 Z" fill="currentColor" fill-opacity="0.35"/><path d="M8 15 Q12 22 16 15 Q12 18 8 15 Z" fill="currentColor" fill-opacity="0.55"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="3.2"/><path d="M12 9.8 L12 5 M9.6 11 L5.5 7.5 M14.4 11 L18.5 7.5 M8.9 13.4 L4 15 M15.1 13.4 L20 15 M9.6 15 L6.5 19.5 M14.4 15 L17.5 19.5" stroke-width="1.4"/><circle cx="12" cy="13" r="0.9" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18 Q4 12 8 9 Q12 6 12 2" stroke-width="2.2"/><path d="M12 18 Q12 13 15 10 Q18 7 18 3" stroke-width="2"/><path d="M20 18 Q18 14 16 13" opacity="0.6"/><path d="M2 18 Q4 14 6 13" opacity="0.6"/><path d="M2 20 Q12 23 22 20" stroke-width="1.6" opacity="0.7"/></svg>`
  ],
  axe: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 21 L14 5" stroke-width="2.6"/><path d="M14 5 Q20 3 21 9 Q19 13 13 12 Z" fill="currentColor" fill-opacity="0.65"/><path d="M13 12 Q8 13 6 17 Q10 17 13 15 Z" fill="currentColor" fill-opacity="0.35"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5 L9 3 Q12 6 9 9 Z" fill="currentColor" fill-opacity="0.6"/><path d="M3 12 L9 10 Q12 13 9 16 Z" fill="currentColor" fill-opacity="0.45"/><path d="M3 19 L9 17 Q12 20 9 23 Z" fill="currentColor" fill-opacity="0.3"/><path d="M10 4 L14 6 M10 11 L14 13 M10 18 L14 20" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.5"/><path d="M12 3 Q17 7 12 12 Q7 17 12 21" stroke-width="2.2"/><path d="M3 12 Q7 7 12 12 Q17 17 21 12" stroke-width="1.6" opacity="0.65"/><circle cx="12" cy="12" r="8" stroke-dasharray="2 4" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L12 12" stroke-width="2.6"/><path d="M8 2 L16 2" stroke-width="2"/><path d="M12 12 L4 22 M12 12 L20 22" stroke-width="2"/><path d="M6 17 L9 19 M18 17 L15 19" opacity="0.55"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6 Q9 2 12 2 Q15 2 15 6 L15 9 Q12 7 9 9 Z" fill="currentColor" fill-opacity="0.35"/><path d="M8 10 L16 10" stroke-width="2"/><path d="M12 10 L12 20" stroke-width="2.4"/><circle cx="7" cy="13" r="1.2" fill="currentColor" stroke="none"/><circle cx="17" cy="13" r="1.2" fill="currentColor" stroke="none"/><path d="M12 16 L9 21 M12 16 L15 21" opacity="0.7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12 Q12 4 22 12" stroke-width="2.2"/><path d="M2 12 Q12 20 22 12" stroke-width="2.2"/><path d="M12 2 L12 22" stroke-width="1.4" opacity="0.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M5 6 L8 9 M19 6 L16 9 M5 18 L8 15 M19 18 L16 15" opacity="0.55"/></svg>`
  ],
  talisman: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7.5" y="2.5" width="9" height="19" rx="1.2" fill="currentColor" fill-opacity="0.22"/><path d="M12 5 L12 9 M12 12 L12 19" stroke-width="1.4" opacity="0.8"/><path d="M9.5 7 L14.5 7 M9.5 14 L14.5 14" opacity="0.6"/><circle cx="12" cy="11" r="1.1" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3 L8 3 L8 6 L4 6 Z" fill="currentColor" fill-opacity="0.5"/><path d="M7 6 L5 11 L9 10" stroke-width="2"/><path d="M16 3 L20 3 L20 6 L16 6 Z" fill="currentColor" fill-opacity="0.5"/><path d="M17 6 L19 11 L15 10" stroke-width="2"/><path d="M12 12 L12 22" stroke-width="2.4"/><path d="M9 15 L15 15" stroke-width="2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="4" height="8" rx="0.8" fill="currentColor" fill-opacity="0.35"/><rect x="10" y="2" width="4" height="8" rx="0.8" fill="currentColor" fill-opacity="0.5"/><rect x="17" y="4" width="4" height="8" rx="0.8" fill="currentColor" fill-opacity="0.3"/><rect x="6" y="13" width="4" height="8" rx="0.8" fill="currentColor" fill-opacity="0.25"/><rect x="14" y="14" width="4" height="8" rx="0.8" fill="currentColor" fill-opacity="0.45"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L14 8 L12 9 L10 8 Z" fill="currentColor" fill-opacity="0.8"/><path d="M12 9 L12 17" stroke-width="2.4"/><path d="M8 11 L12 13 L16 11" stroke-width="2"/><path d="M12 17 L9 21 M12 17 L15 21" opacity="0.7"/><path d="M4 6 L7 9 M20 6 L17 9" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5" stroke-dasharray="3 2" opacity="0.7"/><path d="M12 3 L12 8 M12 16 L12 21 M3 12 L8 12 M16 12 L21 12" stroke-width="1.8"/><rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="currentColor" fill-opacity="0.55"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20 Q7 16 12 20 Q17 24 22 20" stroke-width="1.8" opacity="0.65"/><path d="M6 18 Q6 11 9 8 Q12 5 12 2 Q12 5 15 8 Q18 11 18 18" fill="currentColor" fill-opacity="0.18"/><circle cx="9" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="9" r="1.1" fill="currentColor" stroke="none"/><path d="M8 17 L10 15 M16 17 L14 15" opacity="0.6"/></svg>`
  ],
  cauldron: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 Q15 6 13 9 Q11 12 12 14" stroke-width="2.2"/><path d="M7 8 Q9 11 8 14 Q6 11 7 8 Z" fill="currentColor" fill-opacity="0.45" stroke="none"/><path d="M17 8 Q15 11 16 14 Q18 11 17 8 Z" fill="currentColor" fill-opacity="0.45" stroke="none"/><path d="M4 19 Q12 23 20 19" stroke-width="1.6" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8 Q12 6 19 8 L18 17 Q12 21 6 17 Z" fill="currentColor" fill-opacity="0.3"/><path d="M3 8 L21 8" stroke-width="2.2"/><path d="M9 20 L9 22 M15 20 L15 22" stroke-width="2"/><path d="M8 12 Q12 10 16 12" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 Q16 7 12 12 Q8 7 12 2 Z" fill="currentColor" fill-opacity="0.65"/><path d="M6 6 Q9 10 7 14 Q4 10 6 6 Z" fill="currentColor" fill-opacity="0.4"/><path d="M18 6 Q15 10 17 14 Q20 10 18 6 Z" fill="currentColor" fill-opacity="0.4"/><path d="M8 15 Q12 21 16 15 Q12 18 8 15 Z" fill="currentColor" fill-opacity="0.55"/><path d="M3 20 Q12 24 21 20" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="6" fill="currentColor" fill-opacity="0.3"/><circle cx="12" cy="13" r="3.2" stroke-width="1.4"/><path d="M12 2 Q14 6 12 9 Q10 6 12 2 Z" fill="currentColor" fill-opacity="0.6" stroke="none"/><path d="M5 6 Q8 8 8 11" opacity="0.6"/><path d="M19 6 Q16 8 16 11" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17 Q7 13 10 17 Q13 21 17 17 Q20 14 22 17" stroke-width="2"/><path d="M5 12 Q8 9 11 12 Q14 15 17 12" stroke-width="1.8" opacity="0.7"/><path d="M8 7 Q10 5 12 7 Q14 9 16 7" stroke-width="1.6" opacity="0.5"/><circle cx="10" cy="17" r="1.1" fill="currentColor" stroke="none"/><circle cx="17" cy="17" r="1" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5" opacity="0.65"/><path d="M12 3.5 A8.5 8.5 0 0 1 12 20.5 A4.25 4.25 0 0 1 12 12 A4.25 4.25 0 0 0 12 3.5 Z" fill="currentColor" fill-opacity="0.28" stroke="none"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="16.2" r="1" fill="currentColor" stroke="none"/><path d="M4 4 L7 7 M20 4 L17 7 M4 20 L7 17 M20 20 L17 17" opacity="0.5"/></svg>`
  ],
  zither: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10.2" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.10"/><text x="12" y="16.6" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">1</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10.2" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.10"/><text x="12" y="16.6" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">2</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10.2" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.10"/><text x="12" y="16.6" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">3</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10.2" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.10"/><text x="12" y="16.6" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">4</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10.2" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.10"/><text x="12" y="16.6" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">5</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10.4" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.75"/><circle cx="12" cy="12" r="8.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1" stroke-dasharray="2.4 1.8"/><text x="12" y="16.6" text-anchor="middle" font-size="13.5" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">6</text></svg>`,
  ],
  shadow: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4 L19 9 L9 19 L5 21 L7 17 Z" fill="currentColor" fill-opacity="0.35"/><path d="M2 8 L6 8 M2 12 L5 12 M2 16 L6 16" stroke-width="1.5" opacity="0.7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6" r="2.2" fill="currentColor" fill-opacity="0.5" stroke="none"/><path d="M9 21 L9 13 Q12 10 15 13 L15 21" fill="currentColor" fill-opacity="0.3"/><path d="M3 21 L3 14 Q5 12 6.5 13" opacity="0.5" stroke-dasharray="2.5 2"/><path d="M21 21 L21 14 Q19 12 17.5 13" opacity="0.5" stroke-dasharray="2.5 2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" opacity="0.9"/><path d="M12 3 Q8 7 12 9 Q16 7 12 3 Z" fill="currentColor" fill-opacity="0.4"/><path d="M12 21 Q8 17 12 15 Q16 17 12 21 Z" fill="currentColor" fill-opacity="0.4"/><path d="M3 12 Q7 8 9 12 Q7 16 3 12 Z" fill="currentColor" fill-opacity="0.4"/><path d="M21 12 Q17 8 15 12 Q17 16 21 12 Z" fill="currentColor" fill-opacity="0.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20 L13 10 L11 8 L21 4 L17 14 L15 12 L5 22 Z" fill="currentColor" fill-opacity="0.4"/><circle cx="16.5" cy="7.5" r="1.6" fill="currentColor" stroke="none"/><path d="M19 17 Q21 19 19.5 20.5" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4 L20 20" /><path d="M20 4 L4 20"/><path d="M12 2 L12 6 M12 18 L12 22 M2 12 L6 12 M18 12 L22 12" stroke-width="1.4" opacity="0.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor" fill-opacity="0.55" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 Q7 3 5 9 Q4 13 6 17 Q8 21 12 21 Q16 21 18 17 Q20 13 19 9 Q17 3 12 3 Z" opacity="0.45"/><path d="M8 12 L16 12" stroke-width="2"/><path d="M10 8 L14 8" stroke-width="1.3" opacity="0.6"/><path d="M3 3 L7 7" opacity="0.7"/><path d="M21 21 L17 17" opacity="0.7"/></svg>`
  ],
  beast: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4 Q9 3 12 5 Q15 3 18 4 L17 10 Q15 15 12 16 Q9 15 7 10 Z" fill="currentColor" fill-opacity="0.3"/><circle cx="9.5" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="9" r="1" fill="currentColor" stroke="none"/><path d="M11 12 L13 12 L12 13.5 Z" fill="currentColor" stroke="none"/><path d="M9 18 L9 21 M15 18 L15 21" stroke-width="1.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="14" rx="3" ry="4.5" fill="currentColor" fill-opacity="0.35"/><path d="M12 6 L11 9 M14 8 L13 10 M10 8 L11 10" stroke-width="1.4"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><path d="M5 6 Q6 4 8 5 M19 6 Q18 4 16 5" opacity="0.6"/><path d="M4 19 Q6 17 7 19 Q8 21 6 21" opacity="0.5" fill="currentColor" fill-opacity="0.3"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5 L7 3 L9 5 L12 3 L15 5 L17 3 L19 5 L19 11 Q19 16 12 20 Q5 16 5 11 Z" fill="currentColor" fill-opacity="0.3"/><circle cx="9.5" cy="9.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="9.5" r="1" fill="currentColor" stroke="none"/><path d="M10 13 L14 13" stroke-width="1.4"/><path d="M3 12 Q1.5 12 1.5 12 M21 12 Q22.5 12 22.5 12" opacity="0.5"/><path d="M4 4 L2 2 M20 4 L22 2" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 Q16 6 17 10 L20 14 Q17 15 15 14 L15 18 Q13 20 12 20 Q11 20 9 18 L9 14 Q7 15 4 14 L7 10 Q8 6 12 4 Z" fill="currentColor" fill-opacity="0.32"/><path d="M9 9 L11 9 M13 9 L15 9" stroke-width="1.5"/><path d="M10 12 Q12 13 14 12" stroke-width="1.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6 Q15 2 18 4 Q21 6 19 9 L15 12 L12 8 Z" fill="currentColor" fill-opacity="0.4"/><path d="M12 8 L15 12 L19 9" fill="currentColor" fill-opacity="0.3"/><path d="M9 10 L4 12 L7 15 L10 14 Z" fill="currentColor" fill-opacity="0.35"/><path d="M12 13 L13 18 Q12 21 11 18 L9 14 Z" fill="currentColor" fill-opacity="0.5"/><path d="M14 14 Q17 14 16 18 Q15 20 13 18" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 Q16 3 16 9 Q16 13 12 13 Q8 13 8 9 Z" fill="currentColor" fill-opacity="0.4"/><circle cx="10" cy="8" r="0.9" fill="currentColor" stroke="none"/><circle cx="14" cy="8" r="0.9" fill="currentColor" stroke="none"/><path d="M10 13 L10 17 M14 13 L14 17" stroke-width="1.4"/><path d="M4 21 Q12 19 20 21" stroke-width="1.8"/><path d="M3 7 L6 8 M21 7 L18 8" opacity="0.5"/></svg>`
  ],
  frost: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3 L9 10 L6 10 Z" fill="currentColor" fill-opacity="0.5"/><path d="M13 6 L15 13 L12 13 Z" fill="currentColor" fill-opacity="0.5"/><path d="M8 14 L10 20 L7 20 Z" fill="currentColor" fill-opacity="0.4"/><path d="M17 11 L19 17 L16 17 Z" fill="currentColor" fill-opacity="0.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7" opacity="0.8"/><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.4"/><path d="M12 3 L12 5 M12 19 L12 21 M3 12 L5 12 M19 12 L21 12" stroke-width="1.8"/><path d="M5.6 5.6 L7 7 M17 17 L18.4 18.4 M18.4 5.6 L17 7 M7 17 L5.6 18.4" stroke-width="1.4" opacity="0.7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.6" fill="currentColor" fill-opacity="0.6" stroke="none"/><path d="M12 2 L13.5 6 L10.5 6 Z M12 22 L13.5 18 L10.5 18 Z M2 12 L6 10.5 L6 13.5 Z M22 12 L18 10.5 L18 13.5 Z" fill="currentColor" fill-opacity="0.45" stroke="none"/><path d="M5 5 L8 8 M19 5 L16 8 M5 19 L8 16 M19 19 L16 16" stroke-width="1.4" opacity="0.7"/><circle cx="12" cy="12" r="8" opacity="0.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 19 Q6 16 9 19 Q12 22 15 19 Q18 16 22 19" stroke-width="2"/><path d="M6 15 L8 11 L10 15 Z" fill="currentColor" fill-opacity="0.4"/><path d="M12 13 L14 8 L16 13 Z" fill="currentColor" fill-opacity="0.4"/><path d="M16 17 L18 14 L20 17 Z" fill="currentColor" fill-opacity="0.35"/><path d="M7 5 L7 9 M5 7 L9 7" stroke-width="1.3" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12 Q10 6 14 4 Q18 2 19 6 Q20 10 15 11" fill="currentColor" fill-opacity="0.3"/><path d="M12 12 Q18 10 20 14 Q22 18 18 19 Q14 20 13 15" fill="currentColor" fill-opacity="0.25"/><path d="M12 12 Q6 14 4 10 Q2 6 6 5 Q10 4 11 9" fill="currentColor" fill-opacity="0.25"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L12 22 M3 7 L21 17 M21 7 L3 17" stroke-width="1.4"/><path d="M12 5 L9.5 3.5 M12 5 L14.5 3.5 M12 19 L9.5 20.5 M12 19 L14.5 20.5 M5 8.5 L4.5 5.8 M5 8.5 L7.8 7.5 M19 15.5 L19.5 18.2 M19 15.5 L16.2 16.5 M19 8.5 L19.5 5.8 M19 8.5 L16.2 7.5 M5 15.5 L4.5 18.2 M5 15.5 L7.8 16.5" stroke-width="1.2"/><circle cx="12" cy="12" r="2.2" fill="currentColor" fill-opacity="0.5" stroke="none"/></svg>`
  ],
  archer: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 Q18 12 6 21" stroke-width="2.2"/><path d="M6 3 L6 21" stroke-width="1"/><path d="M3 12 L20 12" stroke-width="1.8"/><path d="M17 9 L21 12 L17 15" stroke-width="1.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 Q18 12 6 21" stroke-width="2"/><path d="M4 9 L20 9" stroke-width="1.6"/><path d="M4 15 L20 15" stroke-width="1.6"/><path d="M17 9 L21 12 L17 15"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="17" cy="7" r="3.4" fill="currentColor" fill-opacity="0.5"/><path d="M3 21 L14 10" stroke-width="2"/><path d="M14 10 L21 3" stroke-width="1.6"/><path d="M14 10 L18 11 L15 14"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21 L19 5" stroke-width="2.2"/><path d="M12 4 L20 4 L20 12" stroke-width="1.3" opacity="0.7"/><circle cx="19" cy="5" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L12 22" stroke-width="2"/><path d="M12 2 L8 8 M12 2 L16 8" stroke-width="1.4"/><path d="M4 14 L10 14 M14 14 L20 14 M5 18 L9 18 M15 18 L19 18" stroke-width="1.6"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="14" r="6" fill="currentColor" fill-opacity="0.35"/><path d="M12 2 L12 6 M6 5 L8 8 M18 5 L16 8 M3 12 L6 12 M21 12 L18 12"/><path d="M5 21 L19 7" stroke-width="2"/><path d="M16 7 L19 7 L19 10"/></svg>`
  ],
  monkey: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19 L21 5" stroke-width="2.4"/><path d="M6 22 L22 6" stroke-width="2"/><path d="M2 15 L6 19" stroke-width="1.5"/><path d="M18 3 L22 7" stroke-width="1.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.5"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 7 L10 10 M17 7 L14 10 M7 17 L10 14 M17 17 L14 14"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 Q18 12 12 21 Q6 12 12 3 Z" fill="currentColor" fill-opacity="0.35"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/><path d="M2 12 L6 12 M18 12 L22 12 M12 2 L12 5 M12 19 L12 22"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 L20 4" stroke-width="3.2"/><path d="M17 3 L21 3 L21 7" stroke-width="1.6"/><path d="M3 17 L3 21 L7 21" stroke-width="1.6" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L12 22" stroke-width="2.6"/><path d="M4 8 Q12 2 20 8" stroke-width="1.6"/><path d="M4 16 Q12 22 20 16" stroke-width="1.6"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8" opacity="0.4" stroke-dasharray="2 3"/><path d="M7 7 L17 17 M17 7 L7 17" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.7" stroke="none"/><path d="M12 2 L12 4 M12 20 L12 22 M2 12 L4 12 M20 12 L22 12"/></svg>`
  ],
  strategist: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22 L12 13" stroke-width="1.6"/><path d="M12 13 Q3 3 4 12 Q5 20 12 13" fill="currentColor" fill-opacity="0.3"/><path d="M12 13 Q21 3 20 12 Q19 20 12 13" fill="currentColor" fill-opacity="0.3"/><path d="M12 13 L12 3"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8 Q12 4 21 8" stroke-width="1.6"/><path d="M5 12 L19 12 M3 16 L21 16" stroke-width="1.5"/><path d="M18 5 L22 8 L18 11" stroke-width="1.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 Q8 8 12 12 Q16 16 12 22" stroke-width="2"/><path d="M12 6 Q18 8 20 14 M12 10 Q6 12 4 18" stroke-width="1.4" opacity="0.7"/><path d="M9 20 L15 20" stroke-width="1.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" opacity="0.5"/><path d="M12 3 L12 21 M3 12 L21 12 M3 3 L21 21 M21 3 L3 21" stroke-width="1.2"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 L20 20 L4 20 Z" opacity="0.6"/><path d="M12 3 L12 20 M6 14 L18 14" stroke-width="1.2"/><circle cx="12" cy="15" r="3" fill="currentColor" fill-opacity="0.5" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L14 9 L21 11 L14 13 L12 20 L10 13 L3 11 L10 9 Z" fill="currentColor" fill-opacity="0.45"/><circle cx="12" cy="11" r="2" fill="currentColor" stroke="none"/><path d="M12 11 L12 22" opacity="0.6"/></svg>`
  ],
  /* ★v194 狼毫笔（丹青客）：图标重做为「圆圈 + 醒目大数字 1~6」（1~5 楷/隶/行/魏碑/圆体，6 草书） */
  painter: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M4 19 Q9 15 14 17 Q18 18 21 14" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.35"/><text x="12" y="16.2" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">1</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M4 19 Q9 15 14 17 Q18 18 21 14" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.35"/><text x="12" y="16.2" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">2</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M4 19 Q9 15 14 17 Q18 18 21 14" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.35"/><text x="12" y="16.2" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">3</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M4 19 Q9 15 14 17 Q18 18 21 14" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.35"/><text x="12" y="16.2" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">4</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M4 19 Q9 15 14 17 Q18 18 21 14" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.35"/><text x="12" y="16.2" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">5</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.4 1.6"/><path d="M4 19 Q9 15 14 17 Q18 18 21 14" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.35"/><text x="12" y="16.2" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">6</text></svg>`
  ],
  poet: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M12 21 A9 9 0 0 1 3 12 M12 21 A9 9 0 0 1 21 12" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.32"/><path d="M12 20 L6 8 M12 20 L12 5 M12 20 L18 8" stroke="currentColor" stroke-width="0.7" opacity="0.22"/><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">1</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M12 21 A9 9 0 0 1 3 12 M12 21 A9 9 0 0 1 21 12" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.32"/><path d="M12 20 L6 8 M12 20 L12 5 M12 20 L18 8" stroke="currentColor" stroke-width="0.7" opacity="0.22"/><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">2</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M12 21 A9 9 0 0 1 3 12 M12 21 A9 9 0 0 1 21 12" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.32"/><path d="M12 20 L6 8 M12 20 L12 5 M12 20 L18 8" stroke="currentColor" stroke-width="0.7" opacity="0.22"/><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">3</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><path d="M12 21 A9 9 0 0 1 3 12 M12 21 A9 9 0 0 1 21 12" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.32"/><path d="M12 20 L6 8 M12 20 L12 5 M12 20 L18 8" stroke="currentColor" stroke-width="0.7" opacity="0.22"/><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">4</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.4 1.6"/><path d="M12 21 A9 9 0 0 1 3 12 M12 21 A9 9 0 0 1 21 12" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.32"/><path d="M12 20 L6 8 M12 20 L12 5 M12 20 L18 8" stroke="currentColor" stroke-width="0.7" opacity="0.22"/><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">5</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.4 1.6"/><path d="M12 21 A9 9 0 0 1 3 12 M12 21 A9 9 0 0 1 21 12" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.32"/><path d="M12 20 L6 8 M12 20 L12 5 M12 20 L18 8" stroke="currentColor" stroke-width="0.7" opacity="0.22"/><text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">6</text></svg>`
  ],
  serpent: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 Q3 12 2 15 Q12 13 22 15 Q21 12 12 3 Z" fill="currentColor" fill-opacity="0.35"/><path d="M12 15 L12 21 Q12 23 14 22" stroke-width="1.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8 L20 8 L12 20 Z" fill="currentColor" fill-opacity="0.3"/><path d="M12 4 L12 8" stroke-width="1.4"/><path d="M8 12 L8 14 M16 12 L16 14" stroke-width="1.2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 14 Q8 6 12 14 Q16 6 19 14" stroke-width="1.8"/><circle cx="12" cy="16" r="2" fill="currentColor" stroke="none"/><path d="M11 19 L13 19"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 Q8 9 12 14 Q16 9 12 3 Z" fill="currentColor" fill-opacity="0.4"/><path d="M4 18 Q8 15 12 18 Q16 21 20 18" stroke-width="1.5"/><path d="M4 21 Q8 18 12 21 Q16 24 20 21" stroke-width="1.2" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4 Q18 8 6 12 Q18 16 6 20" stroke-width="2"/><circle cx="17" cy="6" r="2" fill="currentColor" stroke="none"/><circle cx="17" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="17" cy="18" r="2" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 Q5 10 12 14 Q19 18 12 22" stroke-width="2"/><path d="M12 2 Q19 10 12 14 Q5 18 12 22" stroke-width="2" opacity="0.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>`
  ],
  /* ★★ v101 炸弹专家：六技能图标全部改为【圆圈内写中文简写】，不再用 SVG 图形。
     syncTouchSkillIcons()/updateSkillIcons() 直接读本数组塞进 DOM，必须改数据源才彻底生效。 */
  bomber: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5"/><text x="12" y="12" fill="currentColor" font-size="9.2" font-weight="bold" text-anchor="middle" dominant-baseline="central" font-family="Microsoft YaHei,SimHei,sans-serif">引爆</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5"/><text x="12" y="12" fill="currentColor" font-size="9.2" font-weight="bold" text-anchor="middle" dominant-baseline="central" font-family="Microsoft YaHei,SimHei,sans-serif">燃烧</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5"/><text x="12" y="12" fill="currentColor" font-size="9.2" font-weight="bold" text-anchor="middle" dominant-baseline="central" font-family="Microsoft YaHei,SimHei,sans-serif">霰弹</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5"/><text x="12" y="12" fill="currentColor" font-size="9.2" font-weight="bold" text-anchor="middle" dominant-baseline="central" font-family="Microsoft YaHei,SimHei,sans-serif">穿甲</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5"/><text x="12" y="12" fill="currentColor" font-size="9.2" font-weight="bold" text-anchor="middle" dominant-baseline="central" font-family="Microsoft YaHei,SimHei,sans-serif">集束</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.5"/><text x="12" y="12" fill="currentColor" font-size="9.2" font-weight="bold" text-anchor="middle" dominant-baseline="central" font-family="Microsoft YaHei,SimHei,sans-serif">核弹</text></svg>`
  ],
  /* ★★ v87 御风客：风刃/气旋/龙卷/风阵/鹏翼/风眼 */
  wind: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16 Q10 4 21 8" stroke-width="2.4"/><path d="M4 20 Q12 10 20 12" stroke-width="1.8" opacity="0.7"/><path d="M21 8 L17 8 M21 8 L20 12" stroke-width="1.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12 Q4 8 8 4 Q16 4 16 10 Q16 16 10 16 Q5 16 6 12" stroke-width="1.9"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 Q18 3 16 9 Q14 14 17 20 Q7 21 8 14 Q9 9 6 3 Z" opacity="0.85"/><path d="M10 7 Q14 10 11 15" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" opacity="0.3" stroke-dasharray="2 3"/><path d="M12 3 Q16 7 12 11 Q8 15 12 21" stroke-width="2"/><path d="M3 12 Q7 8 11 12 Q15 16 21 12" stroke-width="2" opacity="0.7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 13 L2 5 Q6 4 12 10 Q18 4 22 5 L12 13 Z" fill="currentColor" fill-opacity="0.35"/><path d="M12 13 L12 21" stroke-width="1.6"/><path d="M8 9 L4 6 M16 9 L20 6" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/><path d="M12 2 Q18 6 16 12 Q18 18 12 22 Q6 18 8 12 Q6 6 12 2 Z" stroke-width="1.8"/><path d="M12 5 Q15 9 12 12 M12 19 Q9 15 12 12" opacity="0.6"/></svg>`
  ],
  /* ★★ v87 息壤：石笋/岩甲/地浪/土遁/岩笼/巨掌 */
  earth: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 21 L6 8 L9 21 M8 21 L12 4 L16 21 M15 21 L18 10 L22 21" fill="currentColor" fill-opacity="0.3"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="6"/><path d="M9 9 L12 6 L15 9 L15 15 L12 18 L9 15 Z" fill="currentColor" fill-opacity="0.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 15 Q6 9 10 15 Q14 21 18 15 Q20 12 22 15" stroke-width="2.2"/><path d="M2 20 Q7 16 12 20 Q17 16 22 20" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="18" rx="9" ry="3.5"/><path d="M9 18 Q9 10 12 7 Q15 10 15 18" fill="currentColor" fill-opacity="0.35"/><path d="M6 6 L8 4 M18 6 L16 4" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21 L6 5 L9 21 M9 21 L12 3 L15 21 M15 21 L18 5 L20 21" fill="currentColor" fill-opacity="0.25"/><path d="M3 21 Q12 18 21 21" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21 L8 10 Q8 6 12 6 L12 3 M12 6 L12 3 M12 6 Q16 6 16 10 L16 21" stroke-width="1.8"/><path d="M8 13 L4 16 M16 13 L20 16" opacity="0.6"/></svg>`
  ],
  /* ★★ v87 将臣：血爪/尸气/冲撞/尸群/血月/不死身 */
  jiangshi: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4 L20 12 M4 12 L20 18 M4 20 L18 21"/><path d="M20 12 L17 11 M20 18 L17 17" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 Q5 8 12 12 Q19 16 12 20" stroke-width="2"/><path d="M6 6 Q3 12 6 18 M18 6 Q21 12 18 18" opacity="0.55"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12 L14 12 M14 8 L21 12 L14 16 Z" fill="currentColor" fill-opacity="0.4"/><path d="M4 7 L9 7 M4 17 L9 17" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="8" r="2"/><circle cx="16" cy="6" r="2"/><circle cx="12" cy="14" r="2"/><circle cx="19" cy="16" r="2"/><circle cx="6" cy="18" r="2"/><path d="M7 10 L9 13 M16 8 L13 12 M14 16 L18 16" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="11" r="7" fill="currentColor" fill-opacity="0.35"/><path d="M12 18 L12 22 M9 21 L15 21" stroke-width="1.6"/><path d="M9 8 Q12 6 15 8" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L12 22 M12 6 L7 3 M12 6 L17 3" stroke-width="2.2"/><path d="M8 12 Q12 10 16 12 M8 16 Q12 14 16 16" stroke-width="1.6"/><circle cx="12" cy="9" r="1.4" fill="currentColor" stroke="none"/></svg>`
  ],
  /* ★★ v87 鬼王：鬼火/勾魂索/万鬼噬/判官笔/阴兵/鬼门 */
  ghost: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 Q7 9 12 14 Q17 9 12 2 Z" fill="currentColor" fill-opacity="0.4"/><path d="M12 14 Q8 18 12 22 Q16 18 12 14 Z" opacity="0.7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18 Q6 6 12 10 Q18 14 21 5" stroke-width="1.9"/><circle cx="21" cy="4" r="2" fill="currentColor" fill-opacity="0.6"/><circle cx="3" cy="18" r="2.5" stroke-dasharray="2 2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20 Q6 12 9 9 Q12 6 12 3 Q12 6 15 9 Q18 12 18 20 Z" fill="currentColor" fill-opacity="0.3"/><circle cx="10" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="14" cy="13" r="1" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 L17 5" stroke-width="2.6"/><path d="M17 5 L20 3 M17 5 L19 8" stroke-width="1.6"/><path d="M4 14 L7 17 M3 10 L6 13" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="5" height="12" rx="1"/><rect x="11" y="5" width="5" height="15" rx="1"/><rect x="18" y="9" width="4" height="11" rx="1"/><path d="M6 8 L6 5 M13 5 L13 2 M20 9 L20 6" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21 L5 6 Q12 2 19 6 L19 21" stroke-width="2"/><path d="M9 21 L9 8 M15 21 L15 8" opacity="0.6"/><circle cx="12" cy="13" r="2" fill="currentColor" fill-opacity="0.6"/></svg>`
  ],
  /* ★★ v87 妖圣：妖气爪/兽瞳/牛魔撞/九尾/大鹏/齐天 */
  demon: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21 L8 6 L10 20 M11 21 L14 4 L16 20 M17 21 L20 7 L21 19"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12 Q12 4 22 12 Q12 20 2 12 Z" fill="currentColor" fill-opacity="0.3"/><ellipse cx="12" cy="12" rx="2" ry="6" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 Q3 6 5 9 L9 8 Q10 4 6 3 Z M18 3 Q21 6 19 9 L15 8 Q14 4 18 3 Z" fill="currentColor" fill-opacity="0.4"/><path d="M8 9 Q12 12 16 9 L14 20 L10 20 Z" opacity="0.75"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8 Q4 4 3 12 Q6 18 12 12 Q18 18 21 12 Q20 4 12 8 Z" fill="currentColor" fill-opacity="0.3"/><path d="M12 12 L12 20 M8 16 L6 20 M16 16 L18 20" opacity="0.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 13 L2 4 Q7 4 12 11 Q17 4 22 4 L12 13 Z" fill="currentColor" fill-opacity="0.38"/><path d="M12 13 L12 21" stroke-width="1.8"/><path d="M7 8 L4 6 M17 8 L20 6" opacity="0.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L10 7 L14 7 Z" fill="currentColor" fill-opacity="0.6"/><path d="M6 21 L9 8 L12 11 L15 8 L18 21" stroke-width="1.8"/><path d="M4 14 L20 14" stroke-width="2.2" opacity="0.7"/><circle cx="12" cy="6" r="1" fill="currentColor" stroke="none"/></svg>`
  ],
  judge: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 L15 9" stroke-width="2.2"/><path d="M15 9 L20 4" stroke-width="1.4"/><path d="M7 17 L5 15" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="1"/><circle cx="12" cy="12" r="2.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6 h4 v4 h4 v4 h4 v4"/><path d="M20 18 h-4 v-4 h-4 v-4 h-4" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 L19 5" stroke-width="2.2"/><path d="M16 5 L19 5 L19 8" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5 h12 v14 H6 Z"/><path d="M9 9 h6 M9 12 h6" opacity=".6"/><path d="M4 19 L20 19" opacity=".5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="8" height="8" rx="1"/><path d="M12 3 v3 M12 18 v3" stroke-width="2"/></svg>`
  ],
  chess: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="3"/><path d="M7 17 Q12 14 17 17 M9 20 Q12 18 15 20" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14"/><path d="M5 12 h14 M12 5 v14" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16 L6 8 L18 8 L18 16 Z"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/><path d="M3 12 h3 M18 12 h3" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="2.6"/><path d="M6 18 L10 14 L14 16 L18 12" opacity=".7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12 h18" stroke-width="2.2"/><circle cx="12" cy="12" r="3"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 3 v4 M12 17 v4 M3 12 h4 M17 12 h4 M6 6 l2.5 2.5 M18 6 l-2.5 2.5" opacity=".6"/></svg>`
  ],
  mirror: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="6" width="7" height="12" rx="1"/><path d="M13 18 L21 6" stroke-width="2.2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 L15 9 L12 12 L9 9 Z"/><path d="M5 14 L8 16 L6 19 Z M19 14 L16 16 L18 19 Z" opacity=".7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><circle cx="6" cy="12" r="2" opacity=".5"/><circle cx="18" cy="12" r="2" opacity=".5"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12 L12 5 M12 12 L5 12 M12 12 L19 12 M12 12 L8 18 M12 12 L16 18" opacity=".7"/><circle cx="12" cy="12" r="2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3.5" opacity=".6"/></svg>`
  ],
  forge: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4 h8 v5 h-8 Z"/><path d="M12 9 L12 19" stroke-width="2.4"/><path d="M6 18 Q12 14 18 18" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6"/><path d="M12 6 V4 M18 12 h2 M12 18 v2 M6 12 H4" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 V10 M12 14 V20 M4 12 H10 M14 12 H20" stroke-width="2.2"/><circle cx="12" cy="12" r="2"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5 h8 v5 h-8 Z"/><path d="M12 10 L12 16"/><path d="M5 19 Q12 16 19 19" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 18 Q12 8 19 18 M5 14 Q12 6 19 14" opacity=".7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3 h10 v7 H7 Z"/><path d="M12 10 L12 21" stroke-width="2.6"/><path d="M6 17 Q12 13 18 17" opacity=".6"/></svg>`
  ],
  ball: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="15" cy="15" r="3"/><path d="M5 19 Q9 9 15 15" opacity=".7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><circle cx="7" cy="9" r="1.6" opacity=".7"/><circle cx="17" cy="9" r="1.6" opacity=".7"/><circle cx="12" cy="12" r="6" opacity=".35"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="17" r="1.8"/><circle cx="10" cy="14" r="1.8"/><circle cx="15" cy="11" r="1.8"/><circle cx="20" cy="8" r="1.8"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="3"/><path d="M7 17 Q12 14 17 17 M9 20 Q12 18 15 20" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="7" r="1.6"/><circle cx="12" cy="10" r="1.6"/><circle cx="17" cy="7" r="1.6"/><circle cx="9" cy="15" r="1.6"/><circle cx="15" cy="16" r="1.6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6"/><path d="M4 8 Q12 4 20 8 M4 16 Q12 20 20 16" opacity=".6"/></svg>`
  ],
  wealth: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="5" width="8" height="12" rx="1" transform="rotate(20 12 11)"/><path d="M5 18 Q10 10 18 13" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="9" width="10" height="6" rx="2"/><path d="M5 6 Q12 3 19 6 M5 18 Q12 21 19 18" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8 h12 M6 12 h12 M6 16 h12" stroke-width="2"/><circle cx="18" cy="6" r="1.4" opacity=".7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17 Q12 6 20 17" stroke-width="2.2"/><path d="M7 17 Q12 10 17 17" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5 L11 8 L8 11 Z M15 10 L18 13 L15 16 Z M10 15 L13 18 L10 21 Z" opacity=".75"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6" opacity=".5"/><path d="M12 12 L12 6 M12 12 L6 12 M12 12 L18 12" opacity=".6"/><path d="M9 4 L11 7 M15 17 L17 20" opacity=".6"/></svg>`
  ],
  devour: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 L19 6 V11 C19 16 16 19.5 12 21 C8 19.5 5 16 5 11 V6 Z"/><path d="M12 8 V15" opacity=".55"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12 m-1.5 0 a1.5 1.5 0 1 0 3 0"/><path d="M12 4 a8 8 0 0 1 8 8 M12 20 a8 8 0 0 1 -8 -8 M12 8 a4 4 0 0 1 4 4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 C12 3 7 9 7 13 a5 5 0 0 0 10 0 C17 9 12 3 12 3 Z"/><path d="M9.5 14.5 a2.5 2.5 0 0 0 2.5 2.5" opacity=".55"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4 L12 12 L20 4"/><path d="M4 20 L12 12 L20 20"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21 C12 15 15 12 19 12 C19 16 16 19 12 21 Z"/><path d="M12 21 C12 15 9 12 5 12 C5 16 8 19 12 21 Z"/><path d="M12 12 V7" opacity=".55"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 V7 M12 17 V22 M2 12 H7 M17 12 H22 M5 5 L8 8 M16 16 L19 19 M19 5 L16 8 M8 16 L5 19"/><circle cx="12" cy="12" r="3"/></svg>`
  ],
  spin: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6 h4 l-2 10 Z"/><path d="M7 12 Q12 9 17 12 M7 16 Q12 13 17 16" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6"/><path d="M12 8 v4 l3 2" opacity=".7"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16 Q12 4 20 16" stroke-width="2.2"/><path d="M8 16 Q12 10 16 16" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8 h3 l-1.5 8 Z"/><path d="M4 12 H11 M5 16 H10" opacity=".6"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4 h4 l-2 12 Z"/><circle cx="12" cy="12" r="8" opacity=".35"/></svg>`
  ],
  /* ★v193 捶地鼠（打地鼠）：图标重做为「圆圈+醒目大数字 1~6」，对应头顶六个黑洞 */
  mole: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="20" rx="9.6" ry="2.6" fill="currentColor" fill-opacity="0.30"/><circle cx="12" cy="11.2" r="9.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><text x="12" y="16.4" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">1</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="20" rx="9.6" ry="2.6" fill="currentColor" fill-opacity="0.30"/><circle cx="12" cy="11.2" r="9.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><text x="12" y="16.4" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">2</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="20" rx="9.6" ry="2.6" fill="currentColor" fill-opacity="0.30"/><circle cx="12" cy="11.2" r="9.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><text x="12" y="16.4" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">3</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="20" rx="9.6" ry="2.6" fill="currentColor" fill-opacity="0.30"/><circle cx="12" cy="11.2" r="9.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><text x="12" y="16.4" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">4</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="20" rx="9.6" ry="2.6" fill="currentColor" fill-opacity="0.30"/><circle cx="12" cy="11.2" r="9.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><text x="12" y="16.4" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">5</text></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="20" rx="9.6" ry="2.6" fill="currentColor" fill-opacity="0.30"/><circle cx="12" cy="11.2" r="9.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/><text x="12" y="16.4" text-anchor="middle" font-size="14" font-weight="800" font-family="Arial, Helvetica, sans-serif" fill="currentColor" stroke="none">6</text></svg>`
  ],
  dice: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7 L19 7 L16.5 19 L7.5 19 Z" fill="#c9a8ff" stroke="#7a5aa8"/><path d="M4 7 L20 7" stroke="#7a5aa8"/><circle cx="12" cy="13" r="1.5" fill="#3a2a5a" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7 L19 7 L16.5 19 L7.5 19 Z" fill="#7fb4ff" stroke="#3f7ab8"/><path d="M4 7 L20 7" stroke="#3f7ab8"/><circle cx="9" cy="11" r="1.4" fill="#1c2f4a" stroke="none"/><circle cx="15" cy="15" r="1.4" fill="#1c2f4a" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7 L19 7 L16.5 19 L7.5 19 Z" fill="#5fe0c8" stroke="#2a9a86"/><path d="M4 7 L20 7" stroke="#2a9a86"/><circle cx="9" cy="10" r="1.4" fill="#1c3a34" stroke="none"/><circle cx="12" cy="13" r="1.4" fill="#1c3a34" stroke="none"/><circle cx="15" cy="16" r="1.4" fill="#1c3a34" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7 L19 7 L16.5 19 L7.5 19 Z" fill="#ff8ec0" stroke="#c85a90"/><path d="M4 7 L20 7" stroke="#c85a90"/><circle cx="9" cy="10" r="1.3" fill="#4a1c34" stroke="none"/><circle cx="15" cy="10" r="1.3" fill="#4a1c34" stroke="none"/><circle cx="9" cy="16" r="1.3" fill="#4a1c34" stroke="none"/><circle cx="15" cy="16" r="1.3" fill="#4a1c34" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7 L19 7 L16.5 19 L7.5 19 Z" fill="#ffb45a" stroke="#c87a2a"/><path d="M4 7 L20 7" stroke="#c87a2a"/><circle cx="9" cy="10" r="1.3" fill="#4a2c10" stroke="none"/><circle cx="15" cy="10" r="1.3" fill="#4a2c10" stroke="none"/><circle cx="12" cy="13" r="1.3" fill="#4a2c10" stroke="none"/><circle cx="9" cy="16" r="1.3" fill="#4a2c10" stroke="none"/><circle cx="15" cy="16" r="1.3" fill="#4a2c10" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7 L19 7 L16.5 19 L7.5 19 Z" fill="#ffd24a" stroke="#c89a1a"/><path d="M4 7 L20 7" stroke="#c89a1a"/><circle cx="9" cy="10" r="1.3" fill="#4a3a10" stroke="none"/><circle cx="9" cy="13" r="1.3" fill="#4a3a10" stroke="none"/><circle cx="9" cy="16" r="1.3" fill="#4a3a10" stroke="none"/><circle cx="15" cy="10" r="1.3" fill="#4a3a10" stroke="none"/><circle cx="15" cy="13" r="1.3" fill="#4a3a10" stroke="none"/><circle cx="15" cy="16" r="1.3" fill="#4a3a10" stroke="none"/></svg>`
  ],
  hoops: [
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#c85a2a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6.5" fill="#ff8a3d"/><path d="M12 5.5 v13 M5.5 12 h13 M7.5 7.5 q4.5 4.5 9 9 M16.5 7.5 q-4.5 4.5 -9 9" stroke="#5a2c10" stroke-width="1.2"/><circle cx="12" cy="12" r="9.5" stroke="#ffd24a" stroke-dasharray="2.5 2.5" opacity=".8"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#2a7ad8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3 h6 v3 l1.5 3.5 V19 a2 2 0 0 1 -2 2 h-5 a2 2 0 0 1 -2 -2 V9.5 L9 6 Z" fill="#7fc8ff"/><path d="M8 12 h8" stroke="#fff" opacity=".7"/><circle cx="12" cy="15" r="1.6" fill="#ffd24a" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#2a3a6a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="15" r="2.6" fill="#c8d4ff"/><circle cx="17.5" cy="15" r="2.6" fill="#c8d4ff" opacity=".55"/><path d="M8 12.5 Q12 7 16 12.5" stroke="#ff8a3d" stroke-width="1.8"/><circle cx="12" cy="9.5" r="1.5" fill="#ff8a3d" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#c87a2a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14 q-2 -4 2 -6 q5 -2 8 2 q3 3 0 6 q-4 3 -8 1 q-2 -1 -2 -3 Z" fill="#ffb45a"/><path d="M15 10 l3 -3 M16.5 11.5 l3 -1" stroke="#7a4a1a" stroke-width="1.4"/><circle cx="9" cy="13" r="1.3" fill="#7a4a1a" stroke="none"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#c85a2a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="9" r="5" fill="#ff8a3d"/><path d="M14 4 v10 M9 9 h10 M10.5 5.5 q3.5 3.5 7 7 M17.5 5.5 q-3.5 3.5 -7 7" stroke="#5a2c10" stroke-width="1.1"/><path d="M4 19 h8" stroke="#2a3a6a" stroke-width="2"/><path d="M6 19 v-3 M10 19 v-3" stroke="#2a3a6a" stroke-width="1.4"/></svg>`,
    `<svg class="skill-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#c89a1a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="8" r="5" fill="#ffd24a"/><path d="M14 3 v10 M9 8 h10 M10.5 4.5 q3.5 3.5 7 7 M17.5 4.5 q-3.5 3.5 -7 7" stroke="#5a3a10" stroke-width="1.1"/><path d="M5 19 Q12 12 19 19" stroke="#2a3a6a" stroke-width="1.8" fill="none"/><path d="M7 19 h6" stroke="#2a3a6a" stroke-width="2"/></svg>`
  ],
};

/* ★ 把触屏技能按钮的图标同步成当前职业的真实技能图标（未学习的格子稍后隐藏） */
function syncTouchSkillIcons(){
  const p1w = (G && G.player) ? G.player.weaponIdx : 0;
  const p2w = (G && G.player2) ? G.player2.weaponIdx : p1w;
  const jobs = [[1, p1w], [2, p2w]];
  for(const [num, wIdx] of jobs){
    const w = WEAPONS[wIdx] || WEAPONS[0];
    const icons = SKILL_ICONS[w.id] || SKILL_ICONS.sword;
    const prefix = num === 1 ? 'p1' : 'p2';
    for(let i = 0; i < 6; i++){
      const el = document.getElementById(prefix + 'skill' + (i + 1));
      if(!el) continue;
      const tag = w.id + '_' + i;
      if(el.dataset.iconFor === tag) continue;
      el.innerHTML = icons[i] || `<span style="font-size:17px;opacity:.85;pointer-events:none">${i+1}</span>`;
      el.dataset.iconFor = tag;
    }
  }
  if(window.refreshSwordQiCounter) window.refreshSwordQiCounter();
}
window.syncTouchSkillIcons = syncTouchSkillIcons;

/* ★v102 剑士「十连剑气」：普攻按钮上的连击计数角标
   1~10 实时显示；满10化剑期间显示「剑气」；化剑结束回到 1/10。 */
function refreshSwordQiCounter(){
  const need = (typeof SWORD_QI_NEED !== 'undefined') ? SWORD_QI_NEED : 10;
  for(const num of [1, 2]){
    const pl = (num === 1) ? (G && G.player) : (G && G.player2);
    const btn = document.querySelector('.attack-btn[data-player="' + num + '"]');
    if(!btn) continue;
    let badge = btn.querySelector('.sword-qi-count');
    const w = pl && WEAPONS[pl.weaponIdx];
    const cfg = (typeof BASIC_COMBO_CFG !== 'undefined' && w) ? BASIC_COMBO_CFG[w.id] : null;
    if(!w || (w.id !== 'sword' && !cfg)){
      if(badge) badge.remove();
      continue;
    }
    if(!badge){
      badge = document.createElement('span');
      badge.className = 'sword-qi-count';
      btn.appendChild(badge);
    }
    if(w.id === 'sword'){
      if(pl.swordQiT > 0){ badge.textContent = '剑气'; badge.classList.add('full'); }
      else {
        const n = Math.max(1, Math.min(need, pl.swordQiHits || 1));
        badge.textContent = n + '/' + need;
        badge.classList.toggle('full', n >= need);
      }
    } else {
      /* ★v104 其余22职业：显示各自连击次数，终结演出期显示招式名 */
      if(pl.cbT > 0){ badge.textContent = cfg.name; badge.classList.add('full'); }
      else {
        const n = Math.max(1, Math.min(cfg.need, pl.cbHits || 1));
        badge.textContent = n + '/' + cfg.need;
        badge.classList.toggle('full', n >= cfg.need);
      }
    }
  }
}
window.refreshSwordQiCounter = refreshSwordQiCounter;

const skillIconCache = {};
function getSkillIconImage(weaponId, idx){
  const key = weaponId+'_'+idx;
  if(skillIconCache[key]) return skillIconCache[key];
  /* ★v101 炸弹专家：透明底【圆圈内写中文简写】，方槽圆槽都显示"字在圈内" */
  if(weaponId === 'bomber'){
    const labels = ['引爆','燃烧','霰弹','穿甲','集束','核弹'];
    const colors = ['#ff5a3c','#ff6a2a','#ffb04a','#d0d8e8','#b48cff','#ff3c1a'];
    const col = colors[idx] || '#ff9a4a';
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const cx = cv.getContext('2d');
    cx.clearRect(0,0,64,64);
    cx.beginPath(); cx.arc(32,32,30,0,Math.PI*2);
    cx.fillStyle = 'rgba(8,10,15,0.92)'; cx.fill();
    cx.strokeStyle = col; cx.lineWidth = 3; cx.stroke();
    cx.fillStyle = col;
    cx.font = 'bold 22px "Microsoft YaHei", sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(labels[idx] || '?', 32, 34);
    const entry = { img:new Image(), ready:false, failed:false };
    entry.img.onload = ()=>{ entry.ready = true; };
    entry.img.onerror = ()=>{ entry.failed = true; };
    skillIconCache[key] = entry;
    entry.img.src = cv.toDataURL('image/png');
    return entry;
  }
  const arr = SKILL_ICONS[weaponId] || SKILL_ICONS.sword;
  const raw = arr[idx % arr.length];
  /* currentColor 换成白色（canvas 不解析 CSS 变量）
     + 补固有宽高：没有 width/height 的 SVG 在 canvas 里可能被当成 0 尺寸 */
  const svgStr = raw
    .replace(/currentColor/g, '#ffffff')
    .replace('<svg ', '<svg width="64" height="64" ');
  const entry = { img: new Image(), ready: false, failed: false };
  entry.img.onload = ()=>{ entry.ready = true; };
  entry.img.onerror = ()=>{ entry.failed = true; };
  skillIconCache[key] = entry;
  entry.img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  return entry;
}
/* 不能只信 onload：某些环境下 data URI 会先把 complete 置 true 而事件迟迟不派发，
   这里以「解码结果是否可用」为准，顺手把迟到的就绪状态补回去 */
function skillIconReady(entry){
  if(!entry) return false;
  if(entry.ready) return true;
  const im = entry.img;
  if(im && im.complete && im.naturalWidth > 0){ entry.ready = true; return true; }
  return false;
}
function hexToRgba(hex, a){
  const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}
function updateSkillIcons(num, weaponIdx){
  const wid = WEAPONS[weaponIdx].id;
  const icons = SKILL_ICONS[wid]; if(!icons) return;
  const prefix = num===1?'p1':'p2';
  for(let i=0;i<6;i++){
    const el = document.getElementById(prefix+'skill'+(i+1));
    if(el && icons[i]){
      /* 确保SVG使用白色 */
      const svgStr = icons[i].replace(/currentColor/g, '#ffffff');
      el.innerHTML = svgStr;
    }
  }
  refreshSkillLockUI();
}

/* ★ 计算技能当前等级的总伤害（包含技能威力系数） */
function calcSkillDamage(p, skillIdx){
  if(!p || !p.equipment) return 0;
  const w = WEAPONS[p.weaponIdx];
  if(!w || !w.skills[skillIdx]) return 0;
  const sk = w.skills[skillIdx];
  /*
    ★ v46：面板数字改成和「真实伤害」走同一条公式（skillAtkValFor）。
      以前这里自己算了一遍 atk × 武器 × 技能等级 × power，
      既没有装备强化/增幅的乘数、也没有前五式平衡表，
      所以玩家看到的面板数字和实际打出来的完全对不上。
  */
  return Math.round(skillAtkValFor(p, skillIdx) * (sk.power || 1));
}

/* ★ 计算技能下一级伤害（用于对比显示） */
function calcSkillDamageNext(p, skillIdx){
  if(!p || !p.equipment) return 0;
  const w = WEAPONS[p.weaponIdx];
  if(!w || !w.skills[skillIdx]) return 0;
  const sk = w.skills[skillIdx];
  const lv = (p.skillLevels && p.skillLevels[skillIdx]) || 1;
  const nextLv = lv + 1;
  const maxLv = sk.maxLv || 20;
  if(nextLv > maxLv) return 0; // 已满级
  /* 用同一份基数，把「技能等级那一项」换成下一级再算一次 */
  const cur = skillAtkValFor(p, skillIdx);
  const curMul = skillDmgMul(p, skillIdx) || 1;
  const nextMul = 1 + (nextLv - 1) * SKILL_DMG_PER_LV;
  return Math.round(cur / curMul * nextMul * (sk.power || 1));
}

/* ★ 更新技能按钮上的伤害数值和等级显示 */
function updateSkillDamageDisplay(){
  if(!G) return;
  const pairs = [[1, G.player], [2, G.player2]];
  for(const [num, p] of pairs){
    if(!p) continue;
    const prefix = num === 1 ? 'p1' : 'p2';
    const _isSpecial = !!(WEAPONS[p.weaponIdx] && (WEAPONS[p.weaponIdx].id === 'poet' || WEAPONS[p.weaponIdx].id === 'mole' || WEAPONS[p.weaponIdx].id === 'painter'));
    for(let i = 0; i < 6; i++){
      const el = document.getElementById(prefix + 'skill' + (i + 1));
      if(!el) continue;
      /* 移除旧的显示元素 */
      const oldDmg = el.querySelector('.skill-dmg');
      if(oldDmg) oldDmg.remove();
      const oldLv = el.querySelector('.skill-lv');
      if(oldLv) oldLv.remove();
      if(_isSpecial) continue;   /* ★v187/v193 折扇/捶地鼠：图标中心要看大数字，不叠伤害/等级 */
      /* 检查技能是否已解锁 */
      let locked = false;
      if(!p.pvpAllSkills && !G.isPvp){
        locked = !(p.skillsUnlocked && p.skillsUnlocked[i]);
      }
      if(locked) continue;
      /* 获取技能等级 */
      const lv = (p.skillLevels && p.skillLevels[i]) || 1;
      /* 添加等级显示 */
      if(lv > 1){
        const lvEl = document.createElement('span');
        lvEl.className = 'skill-lv';
        lvEl.textContent = 'Lv' + lv;
        el.appendChild(lvEl);
      }
      /* 计算伤害并添加显示 */
      const dmg = calcSkillDamage(p, i);
      if(dmg > 0){
        const dmgEl = document.createElement('span');
        dmgEl.className = 'skill-dmg';
        dmgEl.textContent = dmg >= 10000 ? (dmg/1000).toFixed(1)+'k' : dmg;
        el.appendChild(dmgEl);
      }
    }
  }
}
window.updateSkillDamageDisplay = updateSkillDamageDisplay;

/* ★ 技能栏锁定态：未领悟的招式直接隐藏，学会后再出现（方向/普攻/跳跃不受影响） */
function refreshSkillLockUI(){
  if(!G) return;
  const pairs = [[1, G.player], [2, G.player2]];
  for(const [num, p] of pairs){
    if(!p) continue;
    const prefix = num === 1 ? 'p1' : 'p2';
    const _isSpecial = !!(WEAPONS[p.weaponIdx] && (WEAPONS[p.weaponIdx].id === 'poet' || WEAPONS[p.weaponIdx].id === 'mole' || WEAPONS[p.weaponIdx].id === 'painter'));
    for(let i = 0; i < 6; i++){
      const el = document.getElementById(prefix + 'skill' + (i + 1));
      if(!el) continue;
      let locked = false;
      if(!p.pvpAllSkills && !G.isPvp && !_isSpecial){
        locked = !(p.skillsUnlocked && p.skillsUnlocked[i]);
      }
      /* 隐藏而非灰显：未学习的技能不占视觉，学会后再出现 */
      el.style.visibility = locked ? 'hidden' : 'visible';
      el.style.opacity = locked ? '0' : '';
      el.style.pointerEvents = locked ? 'none' : 'auto';
      el.style.filter = '';
      el.title = '';
      el.classList.toggle('slot-hidden', locked);
    }
  }
  /* 更新伤害数值显示 */
  updateSkillDamageDisplay();
}
window.refreshSkillLockUI = refreshSkillLockUI;

