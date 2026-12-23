import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch (cards will use clearly labelled sample data).');
  process.exit(0);
}

const configPath = new URL('./config.json', import.meta.url);
const config = JSON.parse(await readFile(configPath, 'utf8'));
const login = config.githubUsername;

const query = `query($login:String!) {
  user(login:$login) {
    login
    name
    avatarUrl
    url
    followers { totalCount }
    repositories(ownerAffiliations:OWNER, first:100, privacy:PUBLIC, orderBy:{field:UPDATED_AT, direction:DESC}) {
      totalCount
      nodes {
        name
        url
        description
        stargazerCount
        forkCount
        primaryLanguage { name color }
        languages(first:10, orderBy:SIZE) {
          edges { size node { name color } }
        }
        defaultBranchRef {
          name
          target {
            ... on Commit {
              history(first:20) {
                totalCount
                nodes { oid messageHeadline committedDate }
              }
            }
          }
        }
      }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays { date contributionCount color }
        }
      }
    }
    pullRequests(first:100, states:[OPEN, CLOSED, MERGED], orderBy:{field:UPDATED_AT, direction:DESC}) { totalCount }
    issues(first:100, states:[OPEN, CLOSED], orderBy:{field:UPDATED_AT, direction:DESC}) { totalCount }
  }
}`;

async function graphql(q, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'haruki-profile-cards'
    },
    body: JSON.stringify({ query: q, variables })
  });
  const body = await response.json();
  if (!response.ok || body.errors) {
    throw new Error(body.errors?.map(e => e.message).join('; ') || `GitHub API ${response.status}`);
  }
  return body.data;
}

try {
  const data = await graphql(query, { login });
  const user = data.user;
  if (!user) throw new Error(`GitHub user "${login}" not found.`);
  const repos = user.repositories.nodes;
  const commits = repos.flatMap(repo => repo.defaultBranchRef?.target?.history?.nodes ?? []);
  const commitCount = repos.reduce((sum, repo) => sum + (repo.defaultBranchRef?.target?.history?.totalCount ?? 0), 0);

  const languages = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const item = languages.get(edge.node.name) ?? { name: edge.node.name, color: edge.node.color, size: 0 };
      item.size += edge.size;
      languages.set(edge.node.name, item);
    }
  }
  const languageTotal = [...languages.values()].reduce((sum, item) => sum + item.size, 0);
  const languageList = [...languages.values()]
    .sort((a, b) => b.size - a.size)
    .map(item => ({ ...item, percent: languageTotal ? +((item.size / languageTotal) * 100).toFixed(2) : 0 }));

  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
  let longest = 0;
  let current = 0;
  let run = 0;
  let runStart = null;
  let longestStart = null;
  let longestEnd = null;
  for (const day of days) {
    if (day.contributionCount > 0) {
      if (!run) runStart = day.date;
      run++;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      run = 0;
    }
  }
  for (const day of [...days].reverse()) {
    if (day.contributionCount > 0) current++;
    else break;
  }

  const result = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    followers: user.followers.totalCount,
    totalRepos: user.repositories.totalCount,
    stats: {
      commits: commitCount,
      pullRequests: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      stars: repos.reduce((n, r) => n + r.stargazerCount, 0),
      repos: user.repositories.totalCount
    },
    repositories: repos.map(r => ({
      name: r.name,
      url: r.url,
      description: r.description,
      stars: r.stargazerCount,
      language: r.primaryLanguage?.name ?? 'Other',
      languageColor: r.primaryLanguage?.color ?? '#94A3B8',
      languages: r.languages?.edges ?? []
    })),
    languages: languageList,
    contributions: {
      total: user.contributionsCollection.contributionCalendar.totalContributions,
      days
    },
    streak: {
      total: user.contributionsCollection.contributionCalendar.totalContributions,
      current,
      longest,
      longestStart,
      longestEnd
    },
    commits: commits.sort((a, b) => b.committedDate.localeCompare(a.committedDate)).slice(0, 30)
  };

  const outPath = fileURLToPath(new URL('./data/github.json', import.meta.url));
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(result, null, 2) + '\n');
  console.log(`Saved live GitHub data for ${login} to profile/data/github.json`);
} catch (error) {
  console.error(`GitHub fetch failed: ${error.message}`);
  process.exitCode = 1;
}
