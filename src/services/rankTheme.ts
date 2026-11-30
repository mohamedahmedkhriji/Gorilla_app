import { getLocalMediaUrl } from './workoutMedia';

const rankingUrl = (fileName: string) => getLocalMediaUrl(`Ranking/${fileName}`);

const bronzeBadge = rankingUrl('Bronze.png');
const silverBadge = rankingUrl('Silver.png');
const goldBadge = rankingUrl('Gold.png');
const platinumBadge = rankingUrl('Platinum.png');
const diamondBadge = rankingUrl('Diamond.png');

export const rankTopScoreIcon = rankingUrl('TOP SCARE ALL TIME.png');

const normalizeRankName = (value: unknown) => String(value || '').trim().toLowerCase();

export const getRankBadgeImage = (rankName: unknown) => {
  const normalized = normalizeRankName(rankName);
  if (normalized.includes('elite')) return diamondBadge;
  if (normalized.includes('diamond')) return diamondBadge;
  if (normalized.includes('platinum')) return platinumBadge;
  if (normalized.includes('gold')) return goldBadge;
  if (normalized.includes('silver')) return silverBadge;
  return bronzeBadge;
};
