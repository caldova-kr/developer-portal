import { contentFrom } from './content';

describe('contentFrom', () => {
  it('takes a part for complete once the next has begun', () => {
    expect(contentFrom({ css: 'a{' }, true)).toMatchObject({
      cssComplete: false,
      htmlComplete: false,
    });
    expect(contentFrom({ css: 'a{}', html: '<p>' }, true)).toMatchObject({
      cssComplete: true,
      html: ['<p>'],
      htmlComplete: false,
    });
    expect(
      contentFrom({ css: '', html: '<p>', jsFunctions: 'function' }, true),
    ).toMatchObject({ htmlComplete: true, jsFunctionsComplete: false });
  });

  it('holds back the expression being written', () => {
    const args = { jsFunctions: '', jsExpressions: ['draw()', 'wi'] };
    expect(contentFrom(args, true).jsExpressions).toEqual(['draw()']);
    expect(contentFrom(args, false)).toMatchObject({
      jsExpressions: ['draw()', 'wi'],
      jsFunctionsComplete: true,
      generating: false,
    });
  });

  it('takes a call without anything in it', () => {
    expect(contentFrom({}, false)).toMatchObject({ generating: false });
  });
});
