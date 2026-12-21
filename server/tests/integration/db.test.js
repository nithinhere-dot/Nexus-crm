import mongoose from 'mongoose';
import { test, expect } from 'vitest';

test('connects to the in-memory database', () => {
  expect(mongoose.connection.readyState).toBe(1); // 1 = connected
});