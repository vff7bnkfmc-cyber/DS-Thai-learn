/* ============================================================
   DS-Thai-learn · js/pet.js
   Pixel-Elefant für das 10er-Popup (Rundenauswertung).

   - elephantSvg({ celebrating, size }) liefert das SVG als String
   - .pet-trunk   → Rüssel, wird per CSS angehoben (Rüssel heben)
   - .pet-ear     → Ohr, wackelt per CSS leicht
   - .pet-svg     → ganzer Elefant (Idle-Bob per CSS)
   - celebrating  → setzt zusätzlich .celebrate, was die
                    Rüssel-Raise-Animation startet
   ============================================================ */

export function elephantSvg({ celebrating = false, size = 72 } = {}) {
  const cls = celebrating ? 'pet-svg celebrate' : 'pet-svg';
  return `
    <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 14 12"
         xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <!-- Ohr (separat für Wiggle-Animation) -->
      <g class="pet-ear">
        <rect x="1" y="3" width="2" height="3" fill="currentColor"/>
      </g>
      <!-- Kopf -->
      <rect x="3" y="2" width="6" height="4" fill="currentColor"/>
      <!-- Auge -->
      <rect x="7" y="4" width="1" height="1" fill="#ffffff"/>
      <!-- Körper -->
      <rect x="4" y="6" width="5" height="3" fill="currentColor"/>
      <!-- Drei Beine -->
      <rect x="4" y="9" width="1" height="3" fill="currentColor"/>
      <rect x="6" y="9" width="1" height="3" fill="currentColor"/>
      <rect x="8" y="9" width="1" height="3" fill="currentColor"/>
      <!-- Rüssel (separat für Raise-Animation) -->
      <g class="pet-trunk">
        <rect x="9" y="4" width="1" height="1" fill="currentColor"/>
        <rect x="9" y="5" width="1" height="1" fill="currentColor"/>
        <rect x="9" y="6" width="1" height="1" fill="currentColor"/>
        <rect x="10" y="7" width="1" height="1" fill="currentColor"/>
      </g>
    </svg>`;
}