import type {
  BlockingPlayerRule,
  BlockingSchemeTemplate,
  PlayCanvasState,
  PlayPlayer,
  PlayRoute,
  PlayTemplate,
  RelativeRouteSpec,
  RouteTemplate,
} from '../types/playbook';
import { clampFieldYard, collectAttachedRouteIds, getBallX, roundYard } from './fieldGeometry';

export const OL_ROLE_KEYS = ['LT', 'LG', 'C', 'RG', 'RT'] as const;
export const EXTRA_BLOCKING_ROLE_KEYS = ['RB', 'H', 'F'] as const;

export const ROUTE_TEMPLATE_CATEGORIES = [
  'WR / Slot',
  'RB / Backfield',
  'Motion',
  'Block',
] as const;

export const BLOCKING_SCHEME_TYPES = ['Pass Protection', 'Run Blocking'] as const;

function swapOlRole(roleKey: string): string {
  switch (roleKey) {
    case 'LT':
      return 'RT';
    case 'RT':
      return 'LT';
    case 'LG':
      return 'RG';
    case 'RG':
      return 'LG';
    default:
      return roleKey;
  }
}

export function createStarterTemplates(): PlayTemplate[] {
  const createdAt = '2026-01-01T00:00:00.000Z';

  const blockingSchemes: BlockingSchemeTemplate[] = [
    {
      schemaVersion: 1,
      kind: 'blocking',
      id: 'starter-block-half-slide-left',
      name: 'Half-Slide Left (Pass Pro)',
      schemeType: 'Pass Protection',
      rules: [
        {
          roleKey: 'LT',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: -1.5, dy: 1.5 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'LG',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: -1.5, dy: 1.5 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'C',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: -1.5, dy: 1.5 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'RG',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: 0, dy: 1.5 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'RT',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: 0.5, dy: 1.5 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'RB',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: 2.5, dy: 2.5 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
      ],
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'blocking',
      id: 'starter-block-full-slide-left',
      name: 'Full-Slide Left (Pass Pro)',
      schemeType: 'Pass Protection',
      rules: OL_ROLE_KEYS.map((roleKey) => ({
        roleKey,
        routes: [
          {
            points: [
              { dx: 0, dy: 0 },
              { dx: -1.5, dy: 1.5 },
            ],
            lineType: 'block',
            segmentStyles: ['solid'],
            ending: 't-cap',
            color: '#0F172A',
            strokeWidth: 3.2,
          },
        ],
      })),
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'blocking',
      id: 'starter-block-inside-zone-right',
      name: 'Inside Zone Right (Run)',
      schemeType: 'Run Blocking',
      rules: OL_ROLE_KEYS.map((roleKey) => ({
        roleKey,
        routes: [
          {
            points: [
              { dx: 0, dy: 0 },
              { dx: 1.5, dy: 2.5 },
            ],
            lineType: 'block',
            segmentStyles: ['solid'],
            ending: 't-cap',
            color: '#0F172A',
            strokeWidth: 3.2,
          },
        ],
      })),
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'blocking',
      id: 'starter-block-outside-zone-right',
      name: 'Outside Zone Right (Run)',
      schemeType: 'Run Blocking',
      rules: OL_ROLE_KEYS.map((roleKey) => ({
        roleKey,
        routes: [
          {
            points: [
              { dx: 0, dy: 0 },
              { dx: 2.5, dy: 1.8 },
            ],
            lineType: 'block',
            segmentStyles: ['solid'],
            ending: 't-cap',
            color: '#0F172A',
            strokeWidth: 3.2,
          },
        ],
      })),
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'blocking',
      id: 'starter-block-down-gap-left',
      name: 'Down / Gap Left (Run)',
      schemeType: 'Run Blocking',
      rules: OL_ROLE_KEYS.map((roleKey) => ({
        roleKey,
        routes: [
          {
            points: [
              { dx: 0, dy: 0 },
              { dx: -2.0, dy: 2.2 },
            ],
            lineType: 'block',
            segmentStyles: ['solid'],
            ending: 't-cap',
            color: '#0F172A',
            strokeWidth: 3.2,
          },
        ],
      })),
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'blocking',
      id: 'starter-block-power-right',
      name: 'Power Right (Pull BSG)',
      schemeType: 'Run Blocking',
      rules: [
        {
          roleKey: 'LT',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: -1.0, dy: 1.5 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'LG',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: 0, dy: -1.5 },
                { dx: 5.5, dy: -1.5 },
                { dx: 6.5, dy: 2.5 },
              ],
              lineType: 'block',
              segmentStyles: ['curved', 'curved', 'solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'C',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: -1.5, dy: 2.2 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'RG',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: -1.5, dy: 2.2 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
        {
          roleKey: 'RT',
          routes: [
            {
              points: [
                { dx: 0, dy: 0 },
                { dx: -1.5, dy: 2.2 },
              ],
              lineType: 'block',
              segmentStyles: ['solid'],
              ending: 't-cap',
              color: '#0F172A',
              strokeWidth: 3.2,
            },
          ],
        },
      ],
      createdAt,
    },
  ];

  // Canonical right-side route coordinates: dx < 0 = inside (toward ball), dx > 0 = outside (toward sideline)
  const routeTemplates: RouteTemplate[] = [
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-slant',
      name: 'Slant',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 3 },
          { dx: -4.5, dy: 7.5 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-hitch',
      name: 'Hitch',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 6 },
          { dx: -1, dy: 5 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-out-5',
      name: 'Out (5 yd)',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 5 },
          { dx: 4, dy: 5 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-out-10',
      name: 'Out (10 yd)',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 10 },
          { dx: 5, dy: 10 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-in-dig-10',
      name: 'In / Dig (10 yd)',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 10 },
          { dx: -7, dy: 10 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-curl-12',
      name: 'Curl (12 yd)',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 12 },
          { dx: -2, dy: 10 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-go-fade',
      name: 'Go / Fade',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 18 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-post',
      name: 'Post',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 12 },
          { dx: -7, dy: 19 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-corner',
      name: 'Corner',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 12 },
          { dx: 6, dy: 18 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-drag-shallow',
      name: 'Drag / Shallow',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 2 },
          { dx: -10, dy: 3.5 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-swing-flat',
      name: 'Swing / Flat',
      category: 'RB / Backfield',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 5, dy: 0.5 },
          { dx: 10, dy: 4 },
        ],
        lineType: 'curved',
        segmentStyles: ['curved', 'curved'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-wheel',
      name: 'Wheel',
      category: 'RB / Backfield',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 6, dy: 1 },
          { dx: 10, dy: 5 },
          { dx: 10, dy: 16 },
        ],
        lineType: 'curved',
        segmentStyles: ['curved', 'curved', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-check-release',
      name: 'Check & Release',
      category: 'RB / Backfield',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 2.5 },
          { dx: 4.5, dy: 6.5 },
        ],
        lineType: 'straight',
        segmentStyles: ['solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-waggle-out',
      name: 'Waggle + Out',
      category: 'Motion',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 3 },
          { dx: 0, dy: 9 },
          { dx: 5, dy: 9 },
        ],
        lineType: 'straight',
        segmentStyles: ['waggle', 'solid', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-waggle-seam',
      name: 'Waggle + Seam',
      category: 'Motion',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 3 },
          { dx: 0, dy: 18 },
        ],
        lineType: 'straight',
        segmentStyles: ['waggle', 'solid'],
        ending: 'arrow',
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-stalk-block',
      name: 'Stalk Block',
      category: 'Block',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 5 },
        ],
        lineType: 'block',
        segmentStyles: ['solid'],
        ending: 't-cap',
        color: '#0F172A',
        strokeWidth: 3.2,
      },
      createdAt,
    },
    {
      schemaVersion: 1,
      kind: 'route',
      id: 'starter-route-crack-block',
      name: 'Crack Block',
      category: 'Block',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: -4.5, dy: 4.5 },
        ],
        lineType: 'block',
        segmentStyles: ['solid'],
        ending: 't-cap',
        color: '#0F172A',
        strokeWidth: 3.2,
      },
      createdAt,
    },
  ];

  return [...blockingSchemes, ...routeTemplates];
}

function buildRouteFromSpec(
  spec: RelativeRouteSpec,
  player: PlayPlayer,
  sideSign: 1 | -1,
  colorOverride?: string,
): PlayRoute {
  const points = spec.points.map((pt) =>
    clampFieldYard(roundYard(player.x + pt.dx * sideSign), roundYard(player.y + pt.dy)),
  );
  const segCount = Math.max(0, points.length - 1);
  const normalizedStyles =
    spec.segmentStyles && spec.segmentStyles.length === segCount
      ? [...spec.segmentStyles]
      : undefined;

  return {
    id: crypto.randomUUID(),
    playerId: player.id,
    lineType: spec.lineType,
    waggleStyle: spec.waggleStyle,
    segmentStyles: normalizedStyles,
    ending: spec.ending,
    color: colorOverride ?? spec.color ?? '#DC2626',
    strokeWidth: spec.strokeWidth ?? (spec.lineType === 'block' ? 3.2 : 3),
    points,
  };
}

export function instantiateRouteTemplateForPlayer(
  template: RouteTemplate,
  player: PlayPlayer,
  ballX: number,
  options?: { flipHorizontal?: boolean; colorOverride?: string },
): PlayRoute {
  let sideSign: 1 | -1 = template.autoMirrorBySide && player.x < ballX - 0.1 ? -1 : 1;
  if (options?.flipHorizontal) {
    sideSign = sideSign === 1 ? -1 : 1;
  }
  return buildRouteFromSpec(template.route, player, sideSign, options?.colorOverride);
}

export function applyRouteTemplateToCanvas(
  canvas: PlayCanvasState,
  template: RouteTemplate,
  playerId: string,
  options?: {
    flipHorizontal?: boolean;
    colorOverride?: string;
    replaceExisting?: boolean;
  },
): { canvas: PlayCanvasState; createdRouteId: string | null } {
  const player = canvas.offense.find((p) => p.id === playerId);
  if (!player) {
    return { canvas, createdRouteId: null };
  }

  const ballX = getBallX(canvas.ballPlacement);
  const newRoute = instantiateRouteTemplateForPlayer(template, player, ballX, {
    flipHorizontal: options?.flipHorizontal,
    colorOverride: options?.colorOverride,
  });

  const replaceExisting = options?.replaceExisting ?? true;
  const removedIds = replaceExisting
    ? collectAttachedRouteIds(canvas.routes, playerId)
    : new Set<string>();

  const nextRoutes = canvas.routes.filter((r) => !removedIds.has(r.id));
  nextRoutes.push(newRoute);

  return {
    canvas: {
      ...canvas,
      routes: nextRoutes,
    },
    createdRouteId: newRoute.id,
  };
}

export function applyBlockingSchemeToCanvas(
  canvas: PlayCanvasState,
  template: BlockingSchemeTemplate,
  options?: {
    flipHorizontal?: boolean;
    colorOverride?: string;
    replaceExisting?: boolean;
  },
): PlayCanvasState {
  const flip = Boolean(options?.flipHorizontal);
  const sideSign: 1 | -1 = flip ? -1 : 1;
  const replaceExisting = options?.replaceExisting ?? true;

  const affectedPlayerIds = new Set<string>();
  const createdRoutes: PlayRoute[] = [];

  for (const rule of template.rules) {
    const targetRole = flip ? swapOlRole(rule.roleKey) : rule.roleKey;
    const player = canvas.offense.find((p) => p.roleKey === targetRole);
    if (!player) continue;
    affectedPlayerIds.add(player.id);
    for (const spec of rule.routes) {
      createdRoutes.push(
        buildRouteFromSpec(spec, player, sideSign, options?.colorOverride),
      );
    }
  }

  if (affectedPlayerIds.size === 0) {
    return canvas;
  }

  const removedIds = new Set<string>();
  if (replaceExisting) {
    for (const playerId of affectedPlayerIds) {
      for (const rId of collectAttachedRouteIds(canvas.routes, playerId)) {
        removedIds.add(rId);
      }
    }
  }

  return {
    ...canvas,
    routes: [...canvas.routes.filter((r) => !removedIds.has(r.id)), ...createdRoutes],
  };
}

export function extractRouteTemplateFromCanvas(
  route: PlayRoute,
  player: PlayPlayer,
  ballX: number,
  meta: {
    id?: string;
    name: string;
    category: string;
    autoMirrorBySide: boolean;
    createdAt?: string;
  },
): RouteTemplate {
  const sideSign: 1 | -1 = meta.autoMirrorBySide && player.x < ballX - 0.1 ? -1 : 1;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    kind: 'route',
    id: meta.id ?? crypto.randomUUID(),
    name: meta.name.trim(),
    category: meta.category.trim() || 'WR / Slot',
    autoMirrorBySide: meta.autoMirrorBySide,
    route: {
      points: route.points.map((pt) => ({
        dx: roundYard((pt.x - player.x) * sideSign),
        dy: roundYard(pt.y - player.y),
      })),
      lineType: route.lineType,
      waggleStyle: route.waggleStyle,
      segmentStyles: route.segmentStyles ? [...route.segmentStyles] : undefined,
      ending: route.ending,
      color: route.color,
      strokeWidth: route.strokeWidth,
    },
    createdAt: meta.createdAt ?? now,
    updatedAt: now,
  };
}

export function extractBlockingSchemeFromCanvas(
  canvas: PlayCanvasState,
  meta: {
    id?: string;
    name: string;
    schemeType: string;
    includeBackfieldAndWing?: boolean;
    createdAt?: string;
  },
): BlockingSchemeTemplate {
  const allowedRoles = new Set<string>(
    meta.includeBackfieldAndWing
      ? [...OL_ROLE_KEYS, ...EXTRA_BLOCKING_ROLE_KEYS]
      : [...OL_ROLE_KEYS],
  );

  const rules: BlockingPlayerRule[] = [];
  for (const player of canvas.offense) {
    if (!allowedRoles.has(player.roleKey)) continue;
    const playerRoutes = canvas.routes.filter((r) => r.playerId === player.id);
    if (playerRoutes.length === 0) continue;

    rules.push({
      roleKey: player.roleKey,
      routes: playerRoutes.map((route) => ({
        points: route.points.map((pt) => ({
          dx: roundYard(pt.x - player.x),
          dy: roundYard(pt.y - player.y),
        })),
        lineType: route.lineType,
        waggleStyle: route.waggleStyle,
        segmentStyles: route.segmentStyles ? [...route.segmentStyles] : undefined,
        ending: route.ending,
        color: route.color,
        strokeWidth: route.strokeWidth,
      })),
    });
  }

  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    kind: 'blocking',
    id: meta.id ?? crypto.randomUUID(),
    name: meta.name.trim(),
    schemeType: meta.schemeType.trim() || 'Pass Protection',
    rules,
    createdAt: meta.createdAt ?? now,
    updatedAt: now,
  };
}
