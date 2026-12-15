import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const config = JSON.parse(await fs.readFile(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set. Skipping live GitHub fetch; render.mjs will use clearly labelled sample data.');
  process.exit(0);
}

const query = /* GraphQL */ `
  query ProfileCards($login: String!, $from: DateTime!, $to: DateTime!, $after: String) {
    user(login: $login) {
      login
      name
      avatarUrl
      followers { totalCount }
      repositories(
        first: 100
        after: $after
        ownerAffiliations: OWNER
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          url
          description
          stargazerCount
          primaryLanguage { name color }
          languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays { date contributionCount color }
          }
        }
      }
    }
  }
`;

async function graphql(variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'tejastro123-square-profile'
    },
    body: JSON.stringify({ query, variables })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.errors?.length) {
    const detail = payload.errors?.map(error => error.message).join('; ') || `${response.status} ${response.statusText}`;
    throw new Error(`GitHub GraphQL request failed: ${detail}`);
  }
  if (!payload.data?.user) {
    throw new Error(`GitHub user '${variables.login}' was not returned by the GraphQL API.`);
  }
  return payload.data.user;
}

function streakStats(days) {
  let best = 0;
  let bestStart = null;
  let bestEnd = null;
  let run = 0;
  let runStart = null;

  for (const day of days) {
    if (day.count > 0) {
      if (run === 0) runStart = day.date;
      run += 1;
      if (run > best) {
        best = run;
        bestStart = runStart;
        bestEnd = day.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  let current = 0;
  let cursor = days.length - 1;
  if (cursor >= 0 && days[cursor].count === 0) cursor -= 1;
  while (cursor >= 0 && days[cursor].count > 0) {
    current += 1;
    cursor -= 1;
  }

  return { current, longest: best, longestStart: bestStart, longestEnd: bestEnd };
}

function levelFor(count, max) {
  if (count <= 0) return 0;
  const ratio = count / Math.max(1, max);
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.75) return 3;
  return 4;
}

const to = new Date();
const from = new Date(to.getTime() - 365 * 24 * 60 * 60 * 1000);
const fromISO = from.toISOString();
const toISO = to.toISOString();

const repositories = [];
let after = null;
let user = null;
let hasNextPage = true;

while (hasNextPage) {
  user = await graphql({ login: config.githubUsername, from: fromISO, to: toISO, after });
  repositories.push(...(user.repositories.nodes ?? []));
  hasNextPage = Boolean(user.repositories.pageInfo.hasNextPage);
  after = user.repositories.pageInfo.endCursor;
}

const contributionCalendar = user.contributionsCollection.contributionCalendar;
const rawDays = contributionCalendar.weeks.flatMap(week => week.contributionDays)
  .map(day => ({ date: day.date, count: day.contributionCount }));
const maxDay = Math.max(0, ...rawDays.map(day => day.count));
const days = rawDays.map(day => ({ ...day, level: levelFor(day.count, maxDay) }));
const streak = streakStats(days);

const languageTotals = new Map();
for (const repo of repositories) {
  for (const edge of repo.languages?.edges ?? []) {
    const current = languageTotals.get(edge.node.name) ?? { name: edge.node.name, size: 0, color: edge.node.color ?? null };
    current.size += edge.size;
    if (!current.color && edge.node.color) current.color = edge.node.color;
    languageTotals.set(edge.node.name, current);
  }
}
const languageTotal = [...languageTotals.values()].reduce((sum, item) => sum + item.size, 0);
const languages = [...languageTotals.values()]
  .sort((a, b) => b.size - a.size)
  .map(item => ({ ...item, percent: languageTotal ? (item.size / languageTotal) * 100 : 0 }));

const stars = repositories.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);
const stats = {
  commits: user.contributionsCollection.totalCommitContributions,
  pullRequests: user.contributionsCollection.totalPullRequestContributions,
  issues: user.contributionsCollection.totalIssueContributions,
  stars,
  repos: user.repositories.totalCount,
  followers: user.followers.totalCount
};

const projects = config.projects.map(project => {
  const repo = repositories.find(item => item.name.toLowerCase() === project.name.toLowerCase());
  return {
    name: project.name,
    language: repo?.primaryLanguage?.name ?? null,
    languageColor: repo?.primaryLanguage?.color ?? null,
    stars: repo?.stargazerCount ?? null,
    description: repo?.description ?? project.description,
    url: repo?.url ?? project.url
  };
});

const output = {
  source: 'github-graphql',
  sample: false,
  fetchedAt: new Date().toISOString(),
  period: { from: fromISO.slice(0, 10), to: toISO.slice(0, 10) },
  profile: {
    login: user.login,
    name: user.name ?? config.fullName,
    avatarUrl: user.avatarUrl,
    followers: stats.followers,
    repos: stats.repos
  },
  stats,
  contributions: {
    total: contributionCalendar.totalContributions,
    currentStreak: streak.current,
    longestStreak: streak.longest,
    longestStreakStart: streak.longestStart,
    longestStreakEnd: streak.longestEnd,
    days
  },
  languages,
  projects
};

const outputPath = path.join(here, 'data', 'github.json');
await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log(`Saved live GitHub data for @${user.login} to ${path.relative(root, outputPath)} (${days.length} contribution days, ${repositories.length} owned repositories).`);
