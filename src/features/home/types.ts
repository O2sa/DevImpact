export type HomePulseStats = {
  totalDevelopers: number;
  activeCountries: number;
  trackedCountries: number;
  avgFinalScore: number;
  peakFinalScore: number;
  rawAvgFinalScore: number;
  rawMaxFinalScore: number;
};

export type HomeDeveloperEntry = {
  rank: number;
  username: string;
  name: string | null;
  avatarUrl: string;
  country: string | null;
  countryTitle: string | null;
  countryCode: string | null;
  repoScore: number;
  prScore: number;
  contributionScore: number;
  finalScore: number;
  rawRepoScore: number;
  rawPrScore: number;
  rawContributionScore: number;
  rawFinalScore: number;
};

export type HomeCountryLeader = {
  username: string;
  name: string | null;
  avatarUrl: string;
  finalScore: number;
  rawFinalScore: number;
};

export type HomeCountryStat = {
  rank: number;
  country: string;
  title: string;
  countryCode: string | null;
  developerCount: number;
  totalScore: number;
  avgFinalScore: number;
  rawAvgFinalScore: number;
  rawMaxFinalScore: number;
  leader: HomeCountryLeader;
};

export type HomeObservatoryData = {
  pulse: HomePulseStats;
  topDevelopers: HomeDeveloperEntry[];
  topCountries: HomeCountryStat[];
  generatedAt: string;
  isFallback: boolean;
};
