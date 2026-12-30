import { renderInTestApp } from '@backstage/frontend-test-utils';
import { fireEvent, screen } from '@testing-library/react';
import { PortalDiagrams } from './PortalDiagrams';
import { VIEWS } from './views';

it('explains only what is drawn, and keeps every box inside its diagram', () => {
  for (const view of VIEWS) {
    const drawn = [...view.zones, ...view.nodes, ...view.edges].map(e => e.id);
    expect(view.steps.flatMap(s => s.on).filter(id => !drawn.includes(id)))
      // A zone and a node may share an id; a step about something not drawn would dim the whole diagram
      .toEqual([]);
    for (const box of view.nodes) {
      expect(
        view.zones.some(
          z =>
            box.x >= z.x &&
            box.x + box.w <= z.x + z.w &&
            box.y >= z.y + 28 &&
            box.y + (box.h ?? 64) <= z.y + z.h,
        )
          ? ''
          : `${view.id}: ${box.id}`,
      ).toBe('');
    }
  }
});

it('moves between tabs with the arrow keys and marks the chosen step', async () => {
  renderInTestApp(<PortalDiagrams>live</PortalDiagrams>);
  const tabs = await screen.findAllByRole('tab');
  fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
  expect(tabs[1]).toHaveFocus();
  expect(tabs[1]).toHaveAttribute('aria-selected', 'true');

  const step = screen.getByRole('button', { name: /WAF check/ });
  fireEvent.click(step);
  expect(step).toHaveAttribute('aria-pressed', 'true');

  fireEvent.keyDown(tabs[1], { key: 'End' });
  expect(screen.getByRole('tabpanel')).toHaveTextContent('live');
});
