export const sources = [
  {
    sourceKey: 'github',
    type: 'github',
    query: 'stars:>=30',
    limit: 10,
  },
  {
    sourceKey: 'github-rising',
    type: 'github-rising',
    minStarsWeek: 40,
    limit: 10,
  },
]
