export interface RobotsRules {
  disallow: string[];
  allow: string[];
  crawlDelaySeconds: number | null;
}

/** Rules of robots.txt that apply to `agent` (its own group, or `*`). */
export function parseRobots(text: string, agent: string): RobotsRules {
  const groups: { agents: string[]; rules: RobotsRules }[] = [];
  let current: { agents: string[]; rules: RobotsRules } | null = null;
  let collectingAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const separator = line.indexOf(':');
    if (separator < 0) continue;
    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (field === 'user-agent') {
      if (!current || !collectingAgents) {
        current = { agents: [], rules: { disallow: [], allow: [], crawlDelaySeconds: null } };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      collectingAgents = true;
      continue;
    }
    collectingAgents = false;
    if (!current) continue;
    if (field === 'disallow' && value) current.rules.disallow.push(value);
    else if (field === 'allow' && value) current.rules.allow.push(value);
    else if (field === 'crawl-delay' && Number.isFinite(Number(value))) current.rules.crawlDelaySeconds = Number(value);
  }
  const name = agent.toLowerCase();
  const own = groups.find((group) => group.agents.some((value) => value !== '*' && name.includes(value)));
  return (own ?? groups.find((group) => group.agents.includes('*')))?.rules ?? {
    disallow: [],
    allow: [],
    crawlDelaySeconds: null,
  };
}

const matches = (path: string, rule: string) => {
  const anchored = rule.endsWith('$');
  const body = (anchored ? rule.slice(0, -1) : rule)
    .split('*')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`).test(path);
};

/** Longest matching rule wins; Allow wins ties (RFC 9309). */
export function isAllowed(rules: RobotsRules, pathAndQuery: string): boolean {
  const longest = (list: string[]) =>
    Math.max(-1, ...list.filter((rule) => matches(pathAndQuery, rule)).map((rule) => rule.length));
  return longest(rules.allow) >= longest(rules.disallow);
}
