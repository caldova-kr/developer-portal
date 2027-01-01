import { contentFrom } from './content';

const whole = {
  css: 'a{}',
  html: '<p>',
  jsFunctions: 'function draw() {}',
  jsExpressions: ['draw()'],
};

describe('contentFrom', () => {
  it('shows what is there while the model writes, but runs nothing yet', () => {
    expect(contentFrom({ css: 'a{' }, 'writing').cssComplete).toBe(false);
    // In whatever order the parts come, none of the code is known to be complete.
    const content = contentFrom(whole, 'writing');
    expect(content).toMatchObject({
      generating: true,
      cssComplete: true,
      html: ['<p>'],
      htmlComplete: false,
    });
    expect(content.jsFunctions).toBeUndefined();
    expect(content.jsExpressions).toBeUndefined();
  });

  it('runs all of it once the call is complete', () => {
    expect(contentFrom(whole, 'complete')).toMatchObject({
      generating: false,
      htmlComplete: true,
      jsFunctions: whole.jsFunctions,
      jsExpressions: ['draw()'],
    });
  });

  it('never runs what the user stopped', () => {
    const content = contentFrom(
      { ...whole, jsFunctions: 'function draw() {' },
      'stopped',
    );
    expect(content).toMatchObject({
      generating: false,
      html: ['<p>'],
      htmlComplete: false,
    });
    expect(content.jsFunctions).toBeUndefined();
    expect(content.jsExpressions).toBeUndefined();
  });

  it('takes a call without anything in it', () => {
    expect(contentFrom({}, 'complete').generating).toBe(false);
  });
});
