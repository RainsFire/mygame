import { Entity } from './Entity.js';

export class Scene {
  readonly name: string;
  private entities: Entity[] = [];
  private entityMap = new Map<number, Entity>();

  get entityCount() { return this.entities.length; }

  constructor(name: string = 'scene') {
    this.name = name;
  }

  createEntity(name: string = 'entity'): Entity {
    const entity = new Entity(name);
    this.entities.push(entity);
    this.entityMap.set(entity.id, entity);
    return entity;
  }

  removeEntity(id: number): void {
    const idx = this.entities.findIndex(e => e.id === id);
    if (idx === -1) return;
    const entity = this.entities[idx];
    entity.destroy();
    this.entities.splice(idx, 1);
    this.entityMap.delete(id);
  }

  findEntity(name: string): Entity | undefined {
    return this.entities.find(e => e.name === name);
  }

  findEntitiesByTag(tag: string): Entity[] {
    return this.entities.filter(e => e.tag === tag);
  }

  getEntityById(id: number): Entity | undefined {
    return this.entityMap.get(id);
  }

  update(dt: number): void {
    for (const entity of this.entities) {
      entity.update(dt);
    }
  }

  clear(): void {
    for (const entity of this.entities) entity.destroy();
    this.entities.length = 0;
    this.entityMap.clear();
  }

  onEnter(): void {}
  onExit(): void {}

  enter(): void {
    this.onEnter();
  }

  exit(): void {
    this.onExit();
    this.clear();
  }
}