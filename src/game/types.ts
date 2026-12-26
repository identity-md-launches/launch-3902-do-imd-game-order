export type ThemeId = "heather" | "frost" | "ember";
export type EnemyKind = "murk" | "thornback" | "mothling";
export type WeaponId = "staff" | "blade" | "sling" | "maul";
export type ItemId = "blade" | "sling" | "maul" | "charm" | "boots" | "oil" | "pie";
export type Look = "farmer" | "smith" | "child" | "elder" | "sailor";
export type Goods = "glowcap" | "feather" | "cog" | "berry" | "shell";
export interface Spot { x: number; z: number }
export interface Guard { type: EnemyKind; count: number }
interface ErrandBase { title: string; ask: string; thanks: string; bonus: number; reward?: ItemId }
export type Errand = ErrandBase & (
  | { type: "gather"; item: Goods; spots: Spot[] }
  | { type: "deliver"; to: string; seconds: number }
  | { type: "hunt"; camp: string }
  | { type: "race"; gates: Spot[]; seconds: number });
export interface Person extends Spot { id: string; name: string; look: Look; greeting: string; errand?: Errand }
export interface BeaconData extends Spot { id: string; name: string; guards: Guard[]; bonus: number }
export interface CampData extends Spot { id: string; name: string; guards: Guard[] }
export interface Level {
  id: string; name: string; summary: string; difficulty: number; seed: number; theme: ThemeId;
  size: number; hills: number; daylight: number; hearts: number;
  spawn: Spot; hearth: Spot & { name: string; warden: string; health: number };
  beacons: BeaconData[]; camps: CampData[]; people: Person[]; chests: (Spot & { item: ItemId })[]; coins: unknown[];
}
export interface LevelRow { id: string; name: string; summary: string; theme: ThemeId; difficulty: number }
