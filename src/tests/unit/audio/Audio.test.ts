import { describe, it, expect } from 'vitest';
import { AudioChannel, AudioManager } from '../../../engine/audio/Audio.js';
import { AudioState } from '../../../engine/audio/types.js';

describe('AudioChannel', () => {
  it('创建 — 基本属性', () => {
    const ch = new AudioChannel('bgm');
    expect(ch.id).toBe('bgm');
    expect(ch.state).toBe(AudioState.STOPPED);
    expect(ch.volume).toBe(1);
    expect(ch.loop).toBe(false);
  });

  it('play — 播放', () => {
    const ch = new AudioChannel('sfx');
    ch.play();
    expect(ch.state).toBe(AudioState.PLAYING);
    expect(ch.position).toBe(0);
  });

  it('pause — 暂停', () => {
    const ch = new AudioChannel('sfx');
    ch.play();
    ch.pause();
    expect(ch.state).toBe(AudioState.PAUSED);
  });

  it('stop — 停止并重置位置', () => {
    const ch = new AudioChannel('sfx');
    ch.play();
    ch._simulatePosition(2.5);
    ch.stop();
    expect(ch.state).toBe(AudioState.STOPPED);
    expect(ch.position).toBe(0);
  });

  it('resume — 恢复播放', () => {
    const ch = new AudioChannel('bgm');
    ch.play();
    ch.pause();
    ch.resume();
    expect(ch.state).toBe(AudioState.PLAYING);
  });

  it('setVolume — 音量设置', () => {
    const ch = new AudioChannel('bgm');
    ch.setVolume(0.5);
    expect(ch.volume).toBe(0.5);
  });

  it('setVolume — 钳制到 [0, 1]', () => {
    const ch = new AudioChannel('bgm');
    ch.setVolume(-1);
    expect(ch.volume).toBe(0);
    ch.setVolume(2);
    expect(ch.volume).toBe(1);
  });

  it('setLoop — 循环设置', () => {
    const ch = new AudioChannel('bgm');
    ch.setLoop(true);
    expect(ch.loop).toBe(true);
  });

  it('fadeTo — 淡入淡出', () => {
    const ch = new AudioChannel('bgm');
    ch.play();
    ch.setVolume(1);
    ch.fadeTo(0, 1); // fade out over 1 second
    expect(ch.fadeTarget).toBe(0);
    expect(ch.fadeSpeed).toBe(1);
  });

  it('update — 淡入淡出更新', () => {
    const ch = new AudioChannel('bgm');
    ch.play();
    ch.setVolume(1);
    ch.fadeTo(0, 2);
    ch.update(0.5);
    expect(ch.volume).toBeCloseTo(0.75, 2);
    ch.update(0.5);
    expect(ch.volume).toBeCloseTo(0.5, 2);
  });

  it('update — 淡入完成自动停止', () => {
    const ch = new AudioChannel('bgm');
    ch.play();
    ch.setVolume(1);
    ch.fadeTo(0, 1);
    ch.update(1.5); // over the fade duration
    expect(ch.volume).toBe(0);
    expect(ch.fadeTarget).toBeNull();
  });

  it('getState — 返回状态快照', () => {
    const ch = new AudioChannel('sfx');
    ch.play();
    ch.setVolume(0.8);
    ch.setLoop(true);
    const state = ch.getState();
    expect(state.id).toBe('sfx');
    expect(state.state).toBe(AudioState.PLAYING);
    expect(state.volume).toBe(0.8);
    expect(state.loop).toBe(true);
  });
});

describe('AudioManager', () => {
  it('createChannel — 创建通道', () => {
    const mgr = new AudioManager();
    const ch = mgr.createChannel('bgm');
    expect(ch.id).toBe('bgm');
    expect(mgr.channelCount).toBe(1);
  });

  it('getChannel — 查询通道', () => {
    const mgr = new AudioManager();
    mgr.createChannel('sfx');
    const ch = mgr.getChannel('sfx');
    expect(ch).toBeDefined();
    expect(mgr.getChannel('nonexistent')).toBeNull();
  });

  it('removeChannel — 移除通道', () => {
    const mgr = new AudioManager();
    mgr.createChannel('bgm');
    mgr.removeChannel('bgm');
    expect(mgr.channelCount).toBe(0);
  });

  it('setMasterVolume — 主音量', () => {
    const mgr = new AudioManager();
    mgr.setMasterVolume(0.5);
    expect(mgr.masterVolume).toBe(0.5);
  });

  it('setMasterVolume — 钳制到 [0, 1]', () => {
    const mgr = new AudioManager();
    mgr.setMasterVolume(-1);
    expect(mgr.masterVolume).toBe(0);
    mgr.setMasterVolume(3);
    expect(mgr.masterVolume).toBe(1);
  });

  it('update — 更新所有通道', () => {
    const mgr = new AudioManager();
    const ch = mgr.createChannel('bgm');
    ch.play();
    ch.setVolume(1);
    ch.fadeTo(0, 1);
    mgr.update(0.5);
    expect(ch.volume).toBeCloseTo(0.5, 2);
  });

  it('stopAll — 停止所有通道', () => {
    const mgr = new AudioManager();
    const ch1 = mgr.createChannel('bgm');
    const ch2 = mgr.createChannel('sfx');
    ch1.play();
    ch2.play();
    mgr.stopAll();
    expect(ch1.state).toBe(AudioState.STOPPED);
    expect(ch2.state).toBe(AudioState.STOPPED);
  });

  it('pauseAll / resumeAll', () => {
    const mgr = new AudioManager();
    const ch = mgr.createChannel('bgm');
    ch.play();
    mgr.pauseAll();
    expect(ch.state).toBe(AudioState.PAUSED);
    mgr.resumeAll();
    expect(ch.state).toBe(AudioState.PLAYING);
  });

  it('clear — 清空所有通道', () => {
    const mgr = new AudioManager();
    mgr.createChannel('bgm');
    mgr.createChannel('sfx');
    mgr.clear();
    expect(mgr.channelCount).toBe(0);
  });
});

export {};
