import type { Entity } from './Entity.js';

export abstract class Component {
  entity: Entity | null = null;
  enabled = true;

  onAdd(): void {}
  onRemove(): void {}
  onUpdate(_dt: number): void {}
}