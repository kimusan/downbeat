import { test, expect } from 'vitest';
import { icon, type IconName } from './icons';

const names: IconName[] = ['file-plus','folder','save','save-all','export','print','zoom-in','zoom-out','search','moon','sun','list-tree','panel','close','chevron-down','bold','italic','heading','link','table','code','list','check','info','kebab','plus','minimize','maximize','restore','logo','pencil','split','eye','home'];

test('every icon name renders a closed, sized svg using currentColor', () => {
  for (const n of names) {
    const svg = icon(n);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('viewBox="0 0 16 16"');
    expect(svg).toContain('currentColor');
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toMatch(/<path|<text|<circle/);
  }
});
