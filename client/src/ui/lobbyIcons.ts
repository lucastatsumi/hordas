import type { HeroClass } from "../../../shared/src/protocol";

const shield = '<path d="M12 2 21 6v5c0 5-3.5 8.5-9 11-5.5-2.5-9-6-9-11V6z"/><path d="M12 6v11m-4-7h8"/>';
const sword = '<path d="m7 14 10-10 4-1-1 4-10 10m-5-5 7 7m-4-3-5 5"/>';
const dagger = '<path d="m9 13 12-10-3 9-5 5m-6-6 7 7m-4-3-6 6"/>';
const bow = '<path d="M5 4c15 0 15 15 15 15L5 4Zm0 15L20 4m-5 0h5v5"/>';
const orb = '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-38 12 12)"/>';
const blades = '<path d="m5 20 7-15 2 8-9 7Zm0 0 14-9 1 4-15 5Zm0 0 2-12-4 3 2 9Z"/>';
const arrows = '<path d="M5 20 19 6m-6 0h6v6M5 20l3-15M5 8l3-3 2 4M5 20l15-3m-4-2 4 2-3 3"/>';
const meteor = '<path d="m13 9 7-6m-2 9 4-4M9 10V4m5 15a5 5 0 1 1-7-7 5 5 0 0 1 7 7Z"/>';
const kit: Record<HeroClass, [string, string, string, string]> = {
  guerreiro: [
    sword,
    '<path d="M3 8h10M2 13h7m-4 5h6m3-13 7 7-7 7m7-7H12"/>',
    '<path d="M21 11a9 9 0 1 1-3-6m-1-3 2 4-5 1m-6 6a4 4 0 1 0 5-5"/>',
    '<path d="m2 19 5-4 3 3 6-4 6 5M5 11l3-3m4 4V4m4 7 3-3M2 22h20"/>',
  ],
  mago: [
    orb,
    '<path d="M13 2c2 7 9 8 8 14a9 9 0 0 1-18 0c0-4 3-6 5-8 0 4 2 5 2 5 3-4 3-7 3-11Z"/>',
    '<path d="M12 2v20M3 7l18 10M3 17 21 7M8 4l4 3 4-3M8 20l4-3 4 3"/>',
    meteor,
  ],
  ladino: [
    dagger,
    '<path d="M2 14h4m-2 5h9m0 0a7 7 0 1 0-7-7m4 3 3-4 4 2"/>',
    blades,
    '<path d="m5 4 3 4-3 4-2-4 2-4Zm8 4 3 5-3 5-2-5 2-5Zm7 5 2 4-2 4-2-4 2-4Z"/>',
  ],
  arqueiro: [
    bow,
    '<path d="M3 19 20 4m-7 0h7v7M3 10h6m6 10h6"/>',
    arrows,
    '<path d="M5 3v13m-3-4 3 4 3-4m4-6v15m-3-4 3 4 3-4m4-15v13m-3-4 3 4 3-4"/>',
  ],
};

export const lobbyIcon = (path: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
export const classIcon = (cls: HeroClass) => lobbyIcon({ guerreiro: shield, mago: orb, ladino: dagger, arqueiro: bow }[cls]);
export const abilityIcon = (cls: HeroClass, index: number) => lobbyIcon(kit[cls][index]!);
export const crest = lobbyIcon('<path d="M4 4h16v9c0 4-3 7-8 9-5-2-8-5-8-9V4Z"/><path d="M8 15c-1-3 3-4 3-8 2 1 4 4 3 6l2-2c2 3 0 6-4 7-2 0-3-1-4-3Z"/>');
export const arrow = lobbyIcon('<path d="M3 12h17m-6-6 6 6-6 6"/>');
