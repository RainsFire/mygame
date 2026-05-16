import { describe, it, expect } from 'vitest';

describe('T-01 项目初始化', () => {
  it('Vitest 正常运行', () => {
    expect(1 + 1).toBe(2);
  });

  it('TypeScript 模块解析', () => {
    const arr: number[] = [1, 2, 3];
    expect(arr.length).toBe(3);
  });
});
