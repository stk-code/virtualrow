import { describe, expect, it } from 'vitest';
import { sceneryTriangles } from '../sceneryMeshPipelines';
import { DEFAULT_GRAPHICS_FEATURES } from '../../../scene/graphicsFeatures';

describe('sceneryTriangles', () => {
  it('culls back faces, but draws both with `mirror-variety` (a mirrored building turns its one-sided panes over)', () => {
    expect(sceneryTriangles(undefined).cullMode).toBe('back');
    expect(sceneryTriangles({ ...DEFAULT_GRAPHICS_FEATURES, 'mirror-variety': false }).cullMode).toBe('back');
    expect(sceneryTriangles({ ...DEFAULT_GRAPHICS_FEATURES, 'mirror-variety': true }).cullMode).toBe('none');
  });
});
