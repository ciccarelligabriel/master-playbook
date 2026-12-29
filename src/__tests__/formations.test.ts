import { describe, expect, it } from 'vitest';
import type { FormationTemplate, PlayDocument } from '../types/playbook';
import { createDefaultConfig, createNewPlay } from '../utils/defaults';
import {
  applyFormationTemplateToPlay,
  convertFormationPlayToTemplate,
  createEditablePlayFromFormationTemplate,
  createPlayFromFormation,
  extractFormationTemplateFromPlay,
  resolveFormationTemplateTags,
} from '../utils/formations';
import { collectAvailableFormations } from '../utils/playbookBuilder';

function makeFormationTemplate(overrides?: Partial<FormationTemplate>): FormationTemplate {
  const base = createNewPlay();
  const extracted = extractFormationTemplateFromPlay(base, {
    id: 'fm-kb-1',
    name: 'King-Bunch Right',
    formationTags: ['King', 'Bunch'],
    personnel: '11P',
    routeStructure: '3x1',
    strength: 'Right / Rip',
    direction: 'Right',
    alignmentRules: 'Bunch tight at 1 yard.',
  });
  return { ...extracted, ...overrides };
}

describe('formations helpers', () => {
  it('resolves base formation tags from explicit tags or splits hyphenated names', () => {
    expect(
      resolveFormationTemplateTags({
        name: 'King-Bunch Right',
        formationTags: ['King', 'Bunch'],
      }),
    ).toEqual(['King', 'Bunch']);

    expect(
      resolveFormationTemplateTags({
        name: 'King-Open Left',
      }),
    ).toEqual(['King', 'Open']);
  });

  it('applies a saved formation template onto a play, shifting attached routes and auto-tagging metadata', () => {
    const play = createNewPlay();
    const w = play.canvas.offense.find((p) => p.roleKey === 'W')!;
    play.canvas.routes.push({
      id: 'route-w',
      playerId: w.id,
      points: [
        { x: w.x, y: w.y },
        { x: w.x, y: w.y + 10 },
      ],
      lineType: 'straight',
      ending: 'arrow',
      color: '#DC2626',
      strokeWidth: 3,
    });

    const formation = makeFormationTemplate({
      players: makeFormationTemplate().players.map((p) =>
        p.roleKey === 'W' ? { ...p, dxFromBall: p.dxFromBall + 3 } : p,
      ),
    });

    const applied = applyFormationTemplateToPlay(play, formation);
    expect(applied.metadata.formationId).toBe('fm-kb-1');
    expect(applied.metadata.formationName).toBe('King-Bunch Right');
    expect(applied.metadata.formationTags).toEqual(['King', 'Bunch']);
    expect(applied.metadata.personnel).toBe('11P');
    expect(applied.metadata.routeStructure).toBe('3x1');
    expect(applied.metadata.direction).toBe('Right');
    expect(applied.metadata.formationDetails?.strengthCall).toBe('Right / Rip');
    expect(applied.metadata.formationDetails?.alignmentRules).toBe(
      'Bunch tight at 1 yard.',
    );

    const movedW = applied.canvas.offense.find((p) => p.roleKey === 'W')!;
    expect(movedW.x - w.x).toBeCloseTo(3, 2);
    expect(applied.canvas.routes[0].points[0].x - w.x).toBeCloseTo(3, 2);
    expect(applied.canvas.routes[0].points[1].x - w.x).toBeCloseTo(3, 2);
  });

  it('creates a new concept play and an editable formation play from a saved formation', () => {
    const formation = makeFormationTemplate();

    const newPlay = createPlayFromFormation(formation);
    expect(newPlay.metadata.playCategory).toBe('Pass');
    expect(newPlay.metadata.formationId).toBe(formation.id);
    expect(newPlay.metadata.formationTags).toEqual(['King', 'Bunch']);
    expect(newPlay.metadata.personnel).toBe('11P');
    expect(newPlay.metadata.formationDetails?.strengthCall).toBe('Right / Rip');

    const editable = createEditablePlayFromFormationTemplate(formation);
    expect(editable.metadata.playCategory).toBe('Formation');
    expect(editable.metadata.name).toBe('King-Bunch Right');
    expect(editable.metadata.formationId).toBe(formation.id);
  });

  it('converts legacy Formation-category plays into reusable FormationTemplate records', () => {
    const legacy: PlayDocument = createNewPlay();
    legacy.metadata.playCategory = 'Formation';
    legacy.metadata.name = 'King-Open Left';
    legacy.metadata.formationTags = [];
    legacy.metadata.personnel = '20P';
    legacy.metadata.routeStructure = '2x2';
    legacy.metadata.direction = 'Left';
    legacy.metadata.protectionCall = 'Liz';

    const converted = convertFormationPlayToTemplate(legacy);
    expect(converted.name).toBe('King-Open Left');
    expect(converted.formationTags).toEqual(['King', 'Open']);
    expect(converted.personnel).toBe('20P');
    expect(converted.routeStructure).toBe('2x2');
    expect(converted.direction).toBe('Left');
    expect(converted.strength).toBe('Liz');
    expect(converted.players).toHaveLength(legacy.canvas.offense.length);
  });

  it('includes saved formations in Playbook base formation discovery even with zero plays', () => {
    const config = createDefaultConfig();
    const formation = makeFormationTemplate();
    const options = collectAvailableFormations([], config, [formation]);
    expect(options.map((o) => o.label).sort()).toEqual(['Bunch', 'King']);
    expect(options.every((o) => o.diagramCount === 1)).toBe(true);
  });
});
