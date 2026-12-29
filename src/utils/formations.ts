import type {
  Direction,
  FormationTemplate,
  Personnel,
  PlayDocument,
  PlaybookConfig,
  RouteStructure,
} from '../types/playbook';
import {
  createDefaultFormationDetails,
  createNewPlay,
  instantiateFormationPlayers,
} from './defaults';
import { collectAttachedRouteIds, getBallX, roundYard } from './fieldGeometry';
import { splitFormationComponents } from './playbookBuilder';

function normalizeTags(tags?: readonly string[]): string[] {
  if (!tags || tags.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

/**
 * Resolves base formation tags for a saved FormationTemplate.
 * Falls back to splitting the formation name (ignoring directional suffixes)
 * when `formationTags` is empty.
 */
export function resolveFormationTemplateTags(
  formation: Pick<FormationTemplate, 'name' | 'formationTags'>,
): string[] {
  const explicit = normalizeTags(formation.formationTags);
  if (explicit.length > 0) return explicit;
  return splitFormationComponents(formation.name);
}

/**
 * Applies a saved FormationTemplate onto a PlayDocument:
 * - Repositions all 12 offensive players relative to the current ball spot
 * - Shifts attached routes cleanly with each moved player
 * - Auto-tags formationId, formationName, formationTags, personnel, routeStructure,
 *   direction, strengthCall, and formation alignment notes.
 */
export function applyFormationTemplateToPlay(
  play: PlayDocument,
  formation: FormationTemplate,
): PlayDocument {
  const prevOffense = play.canvas.offense;
  const nextOffense = instantiateFormationPlayers(
    formation.players,
    play.canvas.ballPlacement,
    prevOffense,
  );

  const deltaByRouteId = new Map<string, { dx: number; dy: number }>();
  for (const nextP of nextOffense) {
    const oldP = prevOffense.find((p) => p.id === nextP.id);
    if (!oldP) continue;
    const dx = roundYard(nextP.x - oldP.x);
    const dy = roundYard(nextP.y - oldP.y);
    if (dx === 0 && dy === 0) continue;
    const attached = collectAttachedRouteIds(play.canvas.routes, nextP.id);
    for (const rId of attached) {
      deltaByRouteId.set(rId, { dx, dy });
    }
  }

  const nextRoutes = play.canvas.routes.map((route) => {
    const delta = deltaByRouteId.get(route.id);
    if (!delta) return route;
    return {
      ...route,
      points: route.points.map((pt) => ({
        x: roundYard(pt.x + delta.dx),
        y: roundYard(pt.y + delta.dy),
      })),
    };
  });

  const resolvedTags = resolveFormationTemplateTags(formation);
  const existingDetails = play.metadata.formationDetails ?? createDefaultFormationDetails();

  return {
    ...play,
    metadata: {
      ...play.metadata,
      formationId: formation.id,
      formationName: formation.name,
      formationTags: resolvedTags,
      personnel: formation.personnel ?? play.metadata.personnel,
      routeStructure: formation.routeStructure ?? play.metadata.routeStructure,
      direction: formation.direction ?? play.metadata.direction,
      formationDetails: {
        ...existingDetails,
        ...(formation.strength !== undefined ? { strengthCall: formation.strength } : {}),
        ...(formation.alignmentRules !== undefined
          ? { alignmentRules: formation.alignmentRules }
          : {}),
        ...(formation.hashAdjustments !== undefined
          ? { hashAdjustments: formation.hashAdjustments }
          : {}),
        ...(formation.stressPoints !== undefined
          ? { stressPoints: formation.stressPoints }
          : {}),
      },
    },
    canvas: {
      ...play.canvas,
      offense: nextOffense,
      routes: nextRoutes,
    },
  };
}

/**
 * Creates a brand-new concept play pre-loaded and auto-tagged from a saved FormationTemplate.
 */
export function createPlayFromFormation(
  formation: FormationTemplate,
  editorDefaults?: Partial<PlaybookConfig['editorDefaults']>,
): PlayDocument {
  const fresh = createNewPlay(editorDefaults);
  return applyFormationTemplateToPlay(fresh, formation);
}

/**
 * Creates an editable PlayDocument representing a saved FormationTemplate
 * so it can be edited cleanly in Formation Builder mode.
 */
export function createEditablePlayFromFormationTemplate(
  formation: FormationTemplate,
  editorDefaults?: Partial<PlaybookConfig['editorDefaults']>,
): PlayDocument {
  const fresh = createNewPlay(editorDefaults);
  const loaded = applyFormationTemplateToPlay(
    {
      ...fresh,
      metadata: {
        ...fresh.metadata,
        playCategory: 'Formation',
        name: formation.name,
        family: '',
        protectionCall: formation.strength ?? '',
      },
    },
    formation,
  );
  return {
    ...loaded,
    id: `formation-edit-${formation.id}`,
  };
}

export interface ExtractFormationOptions {
  id?: string;
  name: string;
  formationTags?: string[];
  personnel?: Personnel;
  routeStructure?: RouteStructure;
  strength?: string;
  direction?: Direction;
  alignmentRules?: string;
  hashAdjustments?: string;
  stressPoints?: string;
  createdAt?: string;
}

/**
 * Extracts a reusable FormationTemplate (relative 12-man offsets + full formation tags)
 * from a PlayDocument on the canvas.
 */
export function extractFormationTemplateFromPlay(
  play: PlayDocument,
  opts: ExtractFormationOptions,
): FormationTemplate {
  const name = opts.name.trim() || play.metadata.formationName.trim() || 'Untitled Formation';
  const ballX = getBallX(play.canvas.ballPlacement);
  const now = new Date().toISOString();

  const resolvedTags = normalizeTags(opts.formationTags);
  const finalTags =
    resolvedTags.length > 0 ? resolvedTags : splitFormationComponents(name);

  const strength =
    opts.strength !== undefined
      ? opts.strength.trim()
      : (play.metadata.formationDetails?.strengthCall?.trim() ?? '');
  const alignmentRules =
    opts.alignmentRules !== undefined
      ? opts.alignmentRules.trim()
      : (play.metadata.formationDetails?.alignmentRules?.trim() ?? '');
  const hashAdjustments =
    opts.hashAdjustments !== undefined
      ? opts.hashAdjustments.trim()
      : (play.metadata.formationDetails?.hashAdjustments?.trim() ?? '');
  const stressPoints =
    opts.stressPoints !== undefined
      ? opts.stressPoints.trim()
      : (play.metadata.formationDetails?.stressPoints?.trim() ?? '');

  return {
    schemaVersion: 1,
    id: opts.id ?? crypto.randomUUID(),
    name,
    ...(finalTags.length > 0 ? { formationTags: finalTags } : {}),
    personnel: opts.personnel ?? play.metadata.personnel,
    routeStructure: opts.routeStructure ?? play.metadata.routeStructure,
    ...(strength ? { strength } : {}),
    direction: opts.direction ?? play.metadata.direction,
    ...(alignmentRules ? { alignmentRules } : {}),
    ...(hashAdjustments ? { hashAdjustments } : {}),
    ...(stressPoints ? { stressPoints } : {}),
    players: play.canvas.offense.map((p) => ({
      roleKey: p.roleKey,
      label: p.label,
      dxFromBall: roundYard(p.x - ballX),
      y: p.y,
      shape: p.shape,
      fill: p.fill,
      stroke: p.stroke,
      textColor: p.textColor,
    })),
    createdAt: opts.createdAt ?? now,
    updatedAt: now,
  };
}

/**
 * Converts a legacy Formation-category PlayDocument into a first-class FormationTemplate.
 */
export function convertFormationPlayToTemplate(play: PlayDocument): FormationTemplate {
  const m = play.metadata;
  const name = m.name.trim() || m.formationName.trim() || 'Imported Formation';
  const tags =
    normalizeTags(m.formationTags).length > 0
      ? normalizeTags(m.formationTags)
      : splitFormationComponents(name);
  const strength =
    m.formationDetails?.strengthCall?.trim() || m.protectionCall?.trim() || undefined;

  return extractFormationTemplateFromPlay(play, {
    name,
    formationTags: tags,
    personnel: m.personnel,
    routeStructure: m.routeStructure,
    strength,
    direction: m.direction,
    alignmentRules: m.formationDetails?.alignmentRules,
    hashAdjustments: m.formationDetails?.hashAdjustments,
    stressPoints: m.formationDetails?.stressPoints,
    createdAt: play.createdAt,
  });
}
