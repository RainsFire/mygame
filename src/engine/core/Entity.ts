import { Component } from './Component.js';
import { Transform } from './Transform.js';

let nextId = 1;

export class Entity {
  readonly id: number;
  readonly name: string;
  readonly transform: Transform;
  readonly components: Component[] = [];

  active = true;
  tag = '';

  constructor(name: string = 'entity') {
    this.id = nextId++;
    this.name = name;
    this.transform = new Transform();
  }

  addComponent<T extends Component>(component: T): T {
    component.entity = this;
    this.components.push(component);
    component.onAdd();
    return component;
  }

  removeComponent(component: Component): void {
    const idx = this.components.indexOf(component);
    if (idx !== -1) {
      component.onRemove();
      component.entity = null;
      this.components.splice(idx, 1);
    }
  }

  getComponent<T extends Component>(type: new (...args: any[]) => T): T | undefined {
    return this.components.find(c => c instanceof type) as T | undefined;
  }

  update(dt: number): void {
    if (!this.active) return;
    for (const c of this.components) {
      if (c.enabled) c.onUpdate(dt);
    }
  }

  destroy(): void {
    for (const c of [...this.components]) {
      c.onRemove();
      c.entity = null;
    }
    this.components.length = 0;
    this.active = false;
  }
}