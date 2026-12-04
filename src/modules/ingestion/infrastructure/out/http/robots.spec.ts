import { isAllowed, parseRobots } from './robots.js';
import { decodeEntities, textOf } from './html.js';

describe('robots.txt', () => {
  const text = [
    'User-agent: Googlebot',
    'Disallow: /',
    '',
    'User-agent: *',
    'Crawl-delay: 3',
    'Disallow: /admin/',
    'Disallow: /*.pdf$',
    'Allow: /admin/public',
  ].join('\n');

  it('applies the * group when there is no group for oXtunity', () => {
    const rules = parseRobots(text, 'oXtunity-bot/1.0');
    expect(rules.crawlDelaySeconds).toBe(3);
    expect(isAllowed(rules, '/scholarships?page=2')).toBe(true);
    expect(isAllowed(rules, '/admin/users')).toBe(false);
    expect(isAllowed(rules, '/admin/public/list')).toBe(true);
    expect(isAllowed(rules, '/files/becas.pdf')).toBe(false);
    expect(isAllowed(rules, '/files/becas.pdf?x=1')).toBe(true);
  });

  it('applies its own group when the site names oXtunity', () => {
    const rules = parseRobots('User-agent: oxtunity-bot\nDisallow: /\n\nUser-agent: *\nDisallow:', 'oXtunity-bot/1.0');
    expect(isAllowed(rules, '/anything')).toBe(false);
  });
});

describe('html helpers', () => {
  it('decodes entities and strips tags', () => {
    expect(decodeEntities('Ciencia &amp; Tecnolog&#237;a &#x2013; UE')).toBe('Ciencia & Tecnología – UE');
    expect(textOf('<p>Uno<br />dos   <b>tres</b></p>')).toBe('Uno dos tres');
  });
});
