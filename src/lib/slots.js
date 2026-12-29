// Which season of saves each mode is on. Starting everyone over means moving to the next slot: the old saves stay in the
// database exactly as they were, and nothing here ever reads or writes them again.
export const VAULT_SLOT='season3',VAULT_LOCAL='courtside-vault-s3:';
export const FRANCHISE_SLOT='franchise2',FRANCHISE_LOCAL='courtside-franchise-2';
export const ROAD_SLOT='season2',ROAD_LOCAL='courtside-road-s2:';
export const FANTASY_LOCAL='courtside-fantasy-2';
// Copies of finished seasons that were left on this device. The cloud has its own.
export const OLD_LOCAL=['courtside-mynba-v2','courtside-franchise'];
