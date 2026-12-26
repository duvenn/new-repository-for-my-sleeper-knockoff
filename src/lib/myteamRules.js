import { calculateNBAOverall } from './playerRatings.js';

export const POSITIONS = ['PG','SG','SF','PF','C'];

export function ratingOf(player) {
  const stats = player?.stats || {};
  if (stats.statsAvailable === true) return calculateNBAOverall(stats, player?.position);
  const value = Number(player?.overall ?? stats.overall ?? player?.rating);
  return Math.max(55, Math.min(96, Math.round(Number.isFinite(value) && value >= 55 ? value : 65)));
}

export function rarityOf(rating) {
  const value = Number(rating) || 0;
  return value >= 90 ? 'DIAMOND' : value >= 85 ? 'GOLD' : value >= 80 ? 'SILVER' : 'BRONZE';
}

export function fitsPosition(player, slot) {
  const position = String(player?.position || '').toUpperCase();
  const eligible = {
    PG: ['PG','G'], SG: ['SG','G','PG'], SF: ['SF','F','SG'],
    PF: ['PF','F','C'], C: ['C','PF'],
  }[slot] || [slot];
  return eligible.includes(position);
}

export function packTierForRoll(roll, guaranteedGold = false) {
  const value = Math.max(0, Math.min(0.999999, Number(roll) || 0));
  if (guaranteedGold) return value < 0.25 ? 'DIAMOND' : 'GOLD';
  if (value < 0.06) return 'DIAMOND';
  if (value < 0.22) return 'GOLD';
  if (value < 0.55) return 'SILVER';
  return 'BRONZE';
}

export function assignCardToLineup(lineup, cardId, slot) {
  const next = { ...(lineup || {}) };
  for (const key of Object.keys(next)) {
    if (next[key] === cardId) next[key] = null;
  }
  next[slot] = cardId;
  return next;
}

export function canSellCard(cardId, lineup) {
  return !Object.values(lineup || {}).includes(cardId);
}

export function sellCardValue(rating) {
  return Math.max(60, Math.round(ratingOf({ overall: rating }) * 4));
}
