// Setzt die Spielwelt zusammen.

import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { Bauer } from './bauer';
import { Himmel } from './himmel';
import { ladeGebaeude } from './gebaeude';
import { baueInnen } from './innen';
import { baueUmgebung } from './umgebung';
import { Leben } from './leben';

export interface Welt {
  himmel: Himmel;
  leben: Leben;
  /** Blendet das Innere aus, wenn man weit weg ist (spart Zeichenaufrufe). */
  sichtbarkeit: (kamera: THREE.Vector3) => void;
}

export async function baueWelt(szene: THREE.Scene, physik: RAPIER.World, laden: (a: number) => void): Promise<Welt> {
  const bauer = new Bauer(szene, physik);
  const himmel = new Himmel(szene, bauer);
  await ladeGebaeude(szene, physik, himmel, laden);
  const schilder = baueInnen(bauer, szene);
  baueUmgebung(bauer, szene, physik, himmel);
  const zonen = bauer.fertig();
  const leben = new Leben(szene);
  himmel.setze();
  const innen = zonen.get('innen');
  return {
    himmel, leben,
    sichtbarkeit: (k) => {
      const d = Math.hypot(Math.max(0, Math.abs(k.x) - 24), Math.max(0, -k.z, k.z - 84));
      const an = d < 32;
      if (innen) innen.visible = an;
      schilder.visible = an;
    },
  };
}
